import './styles/base.css';
import './styles/scenes.css';
import './styles/overlays.css';
import { createApp, randomSeed } from './ui/app';
import type { ActionInput, App } from './ui/app';
import { installDemoShortcut } from './demo/shortcut';
import { checkSupport, showUnsupported } from './ui/support';
import { showFirstScreen } from './ui/scenes/first';
import { showOpening } from './ui/scenes/opening';
import { createSettings, mountSoundToggle } from './ui/scenes/settings';
import type { SettingsStore } from './ui/scenes/settings';
import { showStakeView } from './ui/stakeView';
import type { StakeView } from './ui/stakeView';
import { showPathChoiceView } from './ui/pathChoiceView';
import type { PathChoiceView } from './ui/pathChoiceView';
import { createRiddleView } from './ui/riddleView';
import type { RiddleView, ScrollShown } from './ui/riddleView';
import { showStartRiddleButton } from './ui/startRiddleButton';
import type { StartRiddleButton } from './ui/startRiddleButton';
import { createEndingView } from './ui/endingView';
import { createKeeperBox } from './ui/keeperBox';
import { showClosedGateImage } from './ui/closedGateImage';
import type { ClosedGateImage } from './ui/closedGateImage';
import { createCues } from './ui/cues';
import type { CuesView } from './ui/cues';
import { createStage } from './render/stage';
import type { Stage } from './render/stage';
import { MOVE_MS_PER_STONE } from './render/layout';
import { createVideoSequencer } from './render/videoSequencer';
import type { VideoSequencer } from './render/videoSequencer';
import { createAudioEngine } from './audio/engine';
import type { AudioEngine, CueName } from './audio/engine';
import {
  ALONE_TAUNT_LINES,
  DONT_WORRY_LINE,
  FAVOURED_LINE,
  GATE_WARNING_LINE,
  HELP_ACCEPTED_LINES,
  HELP_DECLINED_LINES,
} from './data/guideLines';
import { heartbeatBpm } from './rules';
import type { AnswerClass, EndingKind, GameEvent, GameState } from './rules';
import { ANSWER_MESSAGE_MS, ANSWER_MESSAGES } from './data/answerLines';

/** Requested stage blur while a Scroll is open (Blur_Limit clamps it). */
const SCROLL_BLUR_PX = 1.5;
/** Extra wait after the Token lands before an ending sequence starts. */
const ENDING_SETTLE_MS = 400;
/** Extra wait after the Token lands before the next riddle Scroll opens. */
const REOPEN_SETTLE_MS = 500;
/** Least time to watch a move that changes no step (Drift offset). */
const MIN_MOVE_WATCH_MS = 700;

/** Wrong_Answer and timeout both resolve as 'wrong', so both get the crow. */
const ANSWER_CUES: Record<AnswerClass, CueName> = {
  true: 'fireCrackle',
  decoy: 'riddleDecoy',
  wrong: 'crow',
};

/** Picks a line by index so the same event reads the same way on every run of a given state. */
function pick(lines: readonly string[], n: number): string {
  return lines.length === 0 ? '' : lines[Math.abs(n) % lines.length];
}

function div<K extends keyof HTMLElementTagNameMap>(tag: K, className: string): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  el.className = className;
  return el;
}

/** Everything built for one playthrough (Stake pick to ending). */
interface Game {
  destroy(): void;
}

interface Shell {
  root: HTMLElement;
  settings: SettingsStore;
  app: App;
  audio: AudioEngine;
  cues: CuesView;
  /** Plays again: back to the first screen. */
  onPlayAgain: () => void;
}

function buildGame(shell: Shell): Game {
  const { root, settings, app, audio, cues } = shell;
  root.textContent = '';

  const el = div('div', 'game-stage');
  // The stage sits behind the UI. The host has no background so the closed-gate image shows until the stage mounts.
  const sceneHost = div('div', 'scene-host');
  sceneHost.style.cssText =
    'position:fixed;inset:0;z-index:1;display:flex;align-items:center;justify-content:center;pointer-events:none;';
  const ui = div('div', 'game-ui');
  const main = div('div', 'game-main');
  const stakeHost = div('div', 'stake-host');
  // One Keeper_Box shared by the Stake and help screens and by every line during play.
  const keeper = createKeeperBox(ui);
  main.append(stakeHost);
  ui.append(main);
  el.append(sceneHost, ui);
  
  const answerMsg = div('p', 'answer-message');
  answerMsg.setAttribute('role', 'status');
  answerMsg.hidden = true;
  ui.append(answerMsg);
  let answerMsgTimer: ReturnType<typeof setTimeout> | null = null;

  function showAnswerMessage(text: string): void {
    if (answerMsgTimer !== null) clearTimeout(answerMsgTimer);
    answerMsg.textContent = text;
    answerMsg.hidden = false;
    answerMsgTimer = setTimeout(() => {
      answerMsg.hidden = true;
      answerMsgTimer = null;
    }, ANSWER_MESSAGE_MS);
  }
  root.append(el);

  const pathChoice: PathChoiceView = showPathChoiceView(main, { app, keeperBox: keeper });
  const ending = createEndingView(main, {
    dispatch: (action: ActionInput) => {
      // Play again returns to the first screen; the new playthrough starts there.
      if (action.type === 'newGame') shell.onPlayAgain();
      return app.dispatch(action);
    },
    // The ending view plays "Done yet?", "Almost done" and the rustling cue itself
    // (through cues.play), so sync() must not play them again.
    playCue: (name: CueName) => cues.play(name),
  });

  let stakeView: StakeView | null = null;
  let riddle: RiddleView | null = null;
  let stage: Stage | null = null;
  let sequencer: VideoSequencer | null = null;
  let gateBackground: ClosedGateImage | null = null;
  let opening = false;
  let shownEnding: EndingKind | null = null;
  let endingTimer: ReturnType<typeof setTimeout> | null = null;
  let reopenTimer: ReturnType<typeof setTimeout> | null = null;
  let startButton: StartRiddleButton | null = null;
  let scrollShown: ScrollShown = 'none';
  let beatBpm = 0;
  let disposed = false;

  function ensureStage(): Stage {
    if (stage) return stage;
    const made = createStage();
    made.mount(sceneHost);
    // Token starts on step 1 (the rules' start step); render() moves it from state afterwards.
    stage = made;
    return made;
  }

  /** Draws Token, Drift offset, Fog, Haze and Portal_Overlay from state. */
  function renderStage(state: GameState): void {
    if (!stage) return;
    stage.render({
      step: state.step,
      drift: state.drift,
      side: state.driftSide,
      ghostInfluence: state.ghostInfluence,
    });
    // Blur only while the intro or riddle Scroll is up. The path and the move are clear.
    const scrollOpen =
      state.phase === 'playing' && state.ending === null && !opening && scrollShown !== 'none';
    stage.setBlur(scrollOpen ? SCROLL_BLUR_PX : 0);
  }

  /** Gate_Opening_Video over the closed gate, crossfade to the stage, then the intro Scroll. */
  function beginGateOpening(): void {
    if (opening || riddle) return;
    opening = true;
    // The riddle view holds the timer until the riddle Scroll opens.
    app.holdTimer(true);
    gateBackground = showClosedGateImage(document.body);
    ensureStage();
    renderStage(app.getState());
    const seq = createVideoSequencer();
    sequencer = seq;
    void (async () => {
      try {
        await seq.play('Gate_Opening_Video');
        if (disposed) return;
        await seq.crossfadeToStage();
      } catch {
        // A failed video never blocks the path.
      }
      if (disposed) return;
      gateBackground?.destroy();
      gateBackground = null;
      opening = false;
      mountRiddle();
    })();
  }

  function mountRiddle(): void {
    if (riddle || disposed) return;
    riddle = createRiddleView(app, main, {
      settings,
      onScrollChange: (shown) => {
        scrollShown = shown;
        renderStage(app.getState());
      },
      // Continue removes the blur. The bouncing button is shown once.
      onIntroDone: () => {
        if (disposed || startButton) return;
        startButton = showStartRiddleButton(ui, () => {
          startButton?.destroy();
          startButton = null;
          riddle?.open();
        });
      },
    });
    // A loaded demo state past the first turn skips the intro and the button.
    if (app.getState().turn > 0) riddle.open();
    renderStage(app.getState());
  }

  /** Opens the next riddle Scroll once the Token has finished moving. */
  function reopenAfterMove(events: GameEvent[]): void {
    if (reopenTimer !== null) clearTimeout(reopenTimer);
    let moveMs = MIN_MOVE_WATCH_MS;
    for (const e of events) {
      if (e.type === 'answerResolved') {
        moveMs = Math.max(MIN_MOVE_WATCH_MS, Math.abs(e.to - e.from) * MOVE_MS_PER_STONE);
      }
    }
    reopenTimer = setTimeout(() => {
      reopenTimer = null;
      if (disposed || app.getState().ending !== null) return;
      riddle?.open();
    }, moveMs + REOPEN_SETTLE_MS);
  }

  /** Ambient audio, only after the opt-in gesture; stops at an ending. */
  function syncAmbient(state: GameState): void {
    try {
      if (audio.isEnabled() && state.ending === null) audio.startAmbient();
      else audio.stopAmbient();
    } catch {
      // Audio never blocks the visual flow.
    }
  }

  function syncHeartbeat(state: GameState): void {
    try {
      if (!audio.isEnabled() || state.ending !== null || state.ghostInfluence <= 0) {
        if (beatBpm !== 0) audio.stopHeartbeat();
        beatBpm = 0;
        return;
      }
      const bpm = Math.round(heartbeatBpm(state.ghostInfluence));
      if (bpm !== beatBpm) {
        beatBpm = bpm;
        audio.startHeartbeat(bpm);
      }
    } catch {
      // Audio never blocks the visual flow.
    }
  }

  /**
   * The Keeper_Box line for one batch of events, or null for none. The Guide
   * only speaks here: nothing in this function changes a riddle, the path,
   * the timer or the board.
   */
  function lineFor(state: GameState, events: GameEvent[]): string | null {
    let favoured = false;
    let warned = false;
    let ghostRose = false;
    for (const e of events) {
      if (e.type === 'answerResolved' && e.classification === 'true' && e.hard) favoured = true;
      if (e.type === 'gateWarningGiven') warned = true;
      if (e.type === 'ghostInfluenceChanged' && e.to > e.from) ghostRose = true;
      if (e.type === 'helpOfferResolved') {
        return e.accepted
          ? pick(HELP_ACCEPTED_LINES, state.helpOffersMade - 1)
          : pick(HELP_DECLINED_LINES, state.helpOffersMade - 1);
      }
    }
    if (warned) return GATE_WARNING_LINE;
    if (ghostRose) return DONT_WORRY_LINE;
    if (favoured) return FAVOURED_LINE;
    if (state.path === 'alone' && !state.helpOfferPending && events.some((e) => e.type === 'answerResolved')) {
      return pick(ALONE_TAUNT_LINES, state.turn - 1);
    }
    return null;
  }

  /** Waits for the Token to land, then starts the ending sequence. */
  function showEndingAfterMove(kind: EndingKind, events: GameEvent[]): void {
    let delay = 0;
    for (const e of events) {
      if (e.type === 'answerResolved') {
        delay = Math.abs(e.to - e.from) * MOVE_MS_PER_STONE + ENDING_SETTLE_MS;
      }
    }
    const start = (): void => {
      endingTimer = null;
      if (disposed) return;
      stage?.setBlur(0);
      void ending.show(kind);
    };
    if (delay <= 0) start();
    else endingTimer = setTimeout(start, delay);
  }

  function sync(state: GameState, events: GameEvent[]): void {
    if (disposed) return;

    // Stake question while the phase is stakePick.
    if (state.phase === 'stakePick' && !stakeView) {
      stakeView = showStakeView(stakeHost, { app, keeperBox: keeper });
    } else if (state.phase !== 'stakePick' && stakeView) {
      stakeView.destroy();
      stakeView = null;
    }

    // The path is chosen: gate video first, then the intro Scroll. A loaded demo state skips the video.
    if (state.phase === 'playing' && !riddle && !opening) {
      if (events.some((e) => e.type === 'pathChosen')) beginGateOpening();
      else {
        ensureStage();
        mountRiddle();
      }
    } else if (state.phase === 'ended') {
      ensureStage();
    }

    renderStage(state);

    // Cues by event.
    for (const e of events) {

      if (e.type === 'answerResolved') {
        cues.play(ANSWER_CUES[e.classification], e.classification === 'true' ? { step: e.to } : undefined);
        // No message on the answer that ends the game; the ending takes over.
        if (state.ending === null) showAnswerMessage(ANSWER_MESSAGES[e.classification]);
      }

    }

    // Keeper_Box line for this batch. Help offers are spoken by the path-choice view.
    // While a Help_Offer is pending the Keeper_Box holds the offer and its Yes and No controls, so it stays open.
    if (
      !state.helpOfferPending &&
      events.some((e) => e.type === 'answerResolved' || e.type === 'helpOfferResolved')
    ) {
      keeper.clear();
      const line = lineFor(state, events);
      if (line !== null && state.ending === null) keeper.say(line);
    }

    // The riddle Scroll closes after every answer; the next one opens after the move.
    // An answer that ends the game starts its ending instead.
    if (state.ending === null && events.some((e) => e.type === 'answerResolved')) {
      reopenAfterMove(events);
    }

    // Ending screen follows the state, so a loaded demo state shows it too.
    if (state.ending !== null) {
      if (reopenTimer !== null) clearTimeout(reopenTimer);
      reopenTimer = null;
      if (shownEnding !== state.ending) {
        shownEnding = state.ending;
        keeper.clear();
        showEndingAfterMove(state.ending, events);
      }
    } else if (shownEnding !== null) {
      shownEnding = null;
      ending.hide();
    }

    syncAmbient(state);
    syncHeartbeat(state);
  }

  const unsubApp = app.subscribe(sync);

  sync(app.getState(), []);

  return {
    destroy() {
      disposed = true;
      unsubApp();
      if (endingTimer !== null) clearTimeout(endingTimer);
      if (reopenTimer !== null) clearTimeout(reopenTimer);
      if (answerMsgTimer !== null) clearTimeout(answerMsgTimer);
      startButton?.destroy();
      try {
        audio.stopHeartbeat();
      } catch {
        // ignore
      }
      stakeView?.destroy();
      pathChoice.destroy();
      riddle?.destroy();
      ending.destroy();
      gateBackground?.destroy();
      sequencer?.destroy();
      stage?.destroy();
      keeper.destroy();
      el.remove();
    },
  };
}

function run(root: HTMLElement): void {
  // Settings read prefers-reduced-motion before the first screen is built (Req 13.6).
  const settings = createSettings();
  const app = createApp();
  // Creates nothing until enable() runs inside the opt-in click (Req 2.2, 2.3).
  const audio = createAudioEngine();
  mountSoundToggle(settings, audio);

  const cues = createCues(audio);
  let game: Game | null = null;

  const closeGame = (): void => {
    game?.destroy();
    game = null;
  };

  const openGame = (): void => {
    if (game) return;
    game = buildGame({ root, settings, app, audio, cues, onPlayAgain: showFirst });
  };

  function showFirst(): void {
    closeGame();
    showFirstScreen(root, {
      settings,
      onStart: () => {
        app.reset(randomSeed(), settings.get().assistMode);
        showOpening(root, { onDone: openGame });
      },
    });
  }

  // Hidden Demo_Shortcut. Skips straight to the path when still on an early screen.
  installDemoShortcut(app, { prepare: openGame });

  showFirst();
}

const root = document.getElementById('app');

if (root) {
  const support = checkSupport();
  if (!support.supported) {
    // Do not start gameplay (Req 1.10).
    showUnsupported(root, support.missing);
  } else {
    run(root);
  }
}
