// Audio_Engine: Web Audio synthesis first. An author file named in AUDIO_MANIFEST
// replaces a cue and falls back to synthesis on error (Req 21.3-21.5).
// Nothing is created before enable() runs inside the opt-in click (Req 2.2, 2.3).
// Every public method swallows failures so audio never blocks the visual flow
// (Req 7.7, 11.9).

// Local timings so the engine does not depend on the rules constants module.
import { AUDIO_MANIFEST, AMBIENT_VOLUME, AMBIENT_FILE } from './audioManifest';
import type { FileCueName } from './audioManifest';

const CLICK_MS = 40;

/** Minimal AudioContext surface the engine uses. A mock can implement it. */
export interface AudioContextLike {
  readonly currentTime: number;
  readonly sampleRate: number;
  readonly state: string;
  readonly destination: unknown;
  resume(): Promise<void>;
  close?(): Promise<void>;
  createBuffer(channels: number, length: number, sampleRate: number): any;
  createBufferSource(): any;
  createBiquadFilter(): any;
  createOscillator(): any;
  createGain(): any;
}

export type AudioContextCtor = new () => AudioContextLike;

export interface TimerApi {
  setInterval(fn: () => void, ms: number): unknown;
  clearInterval(id: unknown): void;
}

export interface AudioEngineOptions {
  /** Injectable AudioContext constructor. Defaults to window.AudioContext. */
  contextCtor?: AudioContextCtor;
  /** Injectable timers for the heartbeat scheduler. Defaults to globals. */
  timers?: TimerApi;
  /** Author file per cue. Defaults to AUDIO_MANIFEST. */
  manifest?: Readonly<Partial<Record<FileCueName, string>>>;
  /** Injectable HTMLAudioElement factory. Defaults to new Audio(src). */
  audioFactory?: (src: string) => AudioElementLike;
}

/** The HTMLAudioElement surface used for author files. */
export interface AudioElementLike {
  volume: number;
  play(): Promise<void> | void;
  addEventListener(type: string, fn: () => void, opts?: unknown): void;
}

export interface CueOptions {
  /** New step (1 to 13) for fireCrackle loudness. */
  step?: number;
}

/** fireCrackle gain: 0.04 + 0.46 * (step / 13) ^ 1.5 (Req 21.2). */
export function fireCrackleGain(step: number): number {
  const r = Math.min(1, Math.max(0, (Number.isFinite(step) ? step : 0) / 13));
  return 0.04 + 0.46 * Math.pow(r, 1.5);
}

export type CueName =
  | 'riddleTrue'
  | 'riddleDecoy'
  | 'riddleWrong'
  | 'gateWarning'
  | 'doneYet'
  | 'almostDone'
  | 'rustling'
  | 'crow'
  | 'fireCrackle';

export interface EnableResult {
  ok: boolean;
  reason?: string;
}

const LOOKAHEAD_S = 0.3;
const SCHEDULER_MS = 100;

function defaultCtor(): AudioContextCtor | undefined {
  const g = globalThis as any;
  return g.AudioContext ?? g.webkitAudioContext;
}

export class AudioEngine {
  private ctx: AudioContextLike | null = null;
  private enabled = false;
  private readonly ctorOpt?: AudioContextCtor;
  private readonly timers: TimerApi;
  private readonly manifest: Readonly<Partial<Record<FileCueName, string>>>;
  private readonly audioFactory?: (src: string) => AudioElementLike;
  private master: any = null;

  private heartbeatTimer: unknown = null;
  private bpm = 60;
  private nextBeatAt = 0;
  
  private ambient: HTMLAudioElement | null = null;

  /** Loops the night ambience. Does nothing if sound is off or it is already playing. */
  startAmbient(): void {
    this.safe(() => {
      if (!this.enabled || this.ambient) return;
      const base = import.meta.env?.BASE_URL ?? '/';
      const a = new Audio(`${base}${AMBIENT_FILE}`);
      a.loop = true;
      a.volume = AMBIENT_VOLUME;
      this.ambient = a;
      void a.play().catch(() => {
        this.ambient = null;
      });
    });
  }

  stopAmbient(): void {
    this.safe(() => {
      this.ambient?.pause();
      this.ambient = null;
    });
  }


  constructor(options: AudioEngineOptions = {}) {
    this.ctorOpt = options.contextCtor;
    this.manifest = options.manifest ?? AUDIO_MANIFEST;
    this.audioFactory = options.audioFactory;
    this.timers = options.timers ?? {
      setInterval: (fn, ms) => setInterval(fn, ms),
      clearInterval: (id) => clearInterval(id as any),
    };
  }

  /** True once enable() has succeeded. */
  isEnabled(): boolean {
    return this.enabled;
  }

  /**
   * Create or resume the context. Call synchronously from the opt-in click
   * handler. Never throws. On failure the engine stays off (Req 2.3, 2.4).
   */
  enable(): EnableResult {
    try {
      if (!this.ctx) {
        const Ctor = this.ctorOpt ?? defaultCtor();
        if (!Ctor) return this.fail('AudioContext unsupported');
        this.ctx = new Ctor();
      }
      const ctx = this.ctx;
      // resume() must be called inside the gesture; do not await it first.
      const p = ctx.resume();
      if (p && typeof p.catch === 'function') {
        p.catch(() => this.disable());
      }
      if (ctx.state === 'closed') return this.fail('context closed');
      const master = ctx.createGain();
      master.gain.value = 0.8;
      master.connect(ctx.destination);
      this.master = master;
      this.enabled = true;
      return { ok: true };
    } catch (e) {
      return this.fail(e instanceof Error ? e.message : 'audio failed');
    }
  }

  /** Stop all sound and return to the off state. */
  disable(): void {
    this.stopHeartbeat();
    this.safe(() => this.stopAmbient());
    this.enabled = false;
  }

  /** 40 ms band-passed noise burst (Req 7.3). */
  playClick(): void {
    this.safe(() => {
      const ctx = this.live();
      if (!ctx) return;
      const t = ctx.currentTime;
      const dur = CLICK_MS / 1000;
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1800;
      bp.Q.value = 1.5;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.9, t);
      g.gain.linearRampToValueAtTime(0, t + dur);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.master);
      src.start(t);
      src.stop(t + dur);
    });
  }

  /**
   * Start the heartbeat scheduler at `bpm` (use heartbeatBpm(intensity) from
   * rules/effects, Req 12.6). Calling again just updates the tempo.
   */
  startHeartbeat(bpm: number): void {
    this.safe(() => {
      const ctx = this.live();
      if (!ctx) return;
      this.setHeartbeatBpm(bpm);
      if (this.heartbeatTimer !== null) return;
      this.nextBeatAt = ctx.currentTime + 0.05;
      this.heartbeatTimer = this.timers.setInterval(
        () => this.safe(() => this.scheduleBeats()),
        SCHEDULER_MS,
      );
      this.scheduleBeats();
    });
  }

  /** Change tempo; takes effect from the next scheduled beat. */
  setHeartbeatBpm(bpm: number): void {
    if (Number.isFinite(bpm) && bpm > 0) this.bpm = bpm;
  }

  stopHeartbeat(): void {
    this.safe(() => {
      if (this.heartbeatTimer !== null) {
        this.timers.clearInterval(this.heartbeatTimer);
        this.heartbeatTimer = null;
      }
    });
  }

  isHeartbeatRunning(): boolean {
    return this.heartbeatTimer !== null;
  }

  /** Short oscillator motifs for the story and puzzle cues. */
  playCue(name: CueName, options: CueOptions = {}): void {
    this.safe(() => {
      const ctx = this.live();
      if (!ctx) return;
      if (this.playFile(name, options)) return;
      this.playSynth(name, options);
    });
  }

  /**
   * Play the author file named in the manifest, if any. Returns true when a
   * file was started. On load or play error the synthesized cue plays instead
   * (Req 21.4, 21.5). Uses an HTMLAudioElement, never fetch.
   */
  private playFile(name: CueName, options: CueOptions): boolean {
    if (name !== 'crow' && name !== 'fireCrackle' && name !== 'rustling') return false;
    const src = this.manifest[name];
    if (!src) return false;
    try {
      const make =
        this.audioFactory ??
        (typeof Audio === 'function' ? (s: string) => new Audio(s) as AudioElementLike : null);
      if (!make) return false;
      const el = make(src);
      el.volume = this.cueGain(name, options);
      let fellBack = false;
      const fallback = (): void => {
        if (fellBack) return;
        fellBack = true;
        this.safe(() => {
          if (this.live()) this.playSynth(name, options);
        });
      };
      el.addEventListener('error', fallback);
      const p = el.play();
      if (p && typeof (p as Promise<void>).catch === 'function') {
        (p as Promise<void>).catch(fallback);
      }
      return true;
    } catch {
      return false;
    }
  }

  private cueGain(name: FileCueName, options: CueOptions): number {
    if (name === 'fireCrackle') return Math.min(1, fireCrackleGain(options.step ?? 1));
    return name === 'crow' ? 0.35 : 0.25;
  }

  private playSynth(name: CueName, options: CueOptions): void {
    {
      const ctx = this.ctx!;
      const t = ctx.currentTime + 0.01;
      switch (name) {
        case 'crow':
          this.crow(t);
          break;
        case 'fireCrackle':
          this.fireCrackle(t, fireCrackleGain(options.step ?? 1));
          break;
        case 'rustling':
          this.rustling(t);
          break;
        case 'riddleTrue': // rising major arpeggio
          this.tone(523.25, t, 0.14, 'triangle', 0.25);
          this.tone(659.25, t + 0.12, 0.14, 'triangle', 0.25);
          this.tone(783.99, t + 0.24, 0.3, 'triangle', 0.25);
          break;
        case 'riddleDecoy': // two flat notes, a step back
          this.tone(392, t, 0.2, 'triangle', 0.2);
          this.tone(329.63, t + 0.2, 0.35, 'triangle', 0.2);
          break;
        case 'riddleWrong': // low falling dissonant pair
          this.tone(196, t, 0.3, 'sawtooth', 0.18, 140);
          this.tone(207.65, t, 0.3, 'sawtooth', 0.18, 146);
          break;
        case 'gateWarning': // low, flat, quiet pulse
          this.tone(110, t, 0.5, 'sine', 0.22);
          this.tone(82.41, t + 0.5, 0.8, 'sine', 0.22);
          break;
        case 'doneYet': // two soft, questioning notes
          this.tone(440, t, 0.25, 'sine', 0.22);
          this.tone(587.33, t + 0.3, 0.45, 'sine', 0.22);
          break;
        case 'almostDone': // slow, detuned descent
          this.tone(311.13, t, 0.5, 'sine', 0.22, 293.66);
          this.tone(329.63, t + 0.05, 0.5, 'sine', 0.16, 277.18);
          this.tone(130.81, t + 0.5, 0.9, 'sine', 0.22);
          break;
      }
    }
  }

  /** Two sawtooth caws 250 ms apart (Req 21.1). */
  private crow(t: number): void {
    this.caw(t);
    this.caw(t + 0.25);
  }

  /** One 180 ms caw: 620 to 340 Hz, 30 Hz vibrato, band-pass 1200 Hz Q4. */
  private caw(start: number): void {
    const ctx = this.ctx!;
    const dur = 0.18;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(620, start);
    o.frequency.exponentialRampToValueAtTime(340, start + dur);
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 30;
    const depth = ctx.createGain();
    depth.gain.value = 18;
    lfo.connect(depth);
    depth.connect(o.frequency);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1200;
    bp.Q.value = 4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(0.5, start + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    o.start(start);
    lfo.start(start);
    o.stop(start + dur + 0.02);
    lfo.stop(start + dur + 0.02);
  }

  private noiseBuffer(dur: number): any {
    const ctx = this.ctx!;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  /**
   * 1.2 s of high-passed, band-passed noise plus Poisson pops at 25 to 60 per
   * second, each a 5 to 25 ms decaying click. `gain` scales the whole cue
   * (Req 21.2).
   */
  private fireCrackle(start: number, gain: number): void {
    const ctx = this.ctx!;
    const dur = 1.2;
    const bed = ctx.createBufferSource();
    bed.buffer = this.noiseBuffer(dur);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 800;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 3000;
    bp.Q.value = 0.5;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain * 0.4, start);
    g.gain.linearRampToValueAtTime(0, start + dur);
    bed.connect(hp);
    hp.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    bed.start(start);
    bed.stop(start + dur);

    const rate = 25 + Math.random() * 35;
    let at = start + this.expGap(rate);
    while (at < start + dur - 0.03) {
      const popDur = 0.005 + Math.random() * 0.02;
      const pop = ctx.createBufferSource();
      pop.buffer = this.noiseBuffer(popDur);
      const pg = ctx.createGain();
      const level = gain * (0.5 + Math.random() * 0.5);
      pg.gain.setValueAtTime(level, at);
      pg.gain.exponentialRampToValueAtTime(0.0001, at + popDur);
      pop.connect(pg);
      pg.connect(this.master);
      pop.start(at);
      pop.stop(at + popDur);
      at += this.expGap(rate);
    }
  }

  /** Exponential inter-arrival time for a Poisson process at `rate` per second. */
  private expGap(rate: number): number {
    return -Math.log(1 - Math.random()) / rate;
  }

  /**
   * 2.5 s of noise. The band-pass centre sweeps 900 to 2200 to 1100 Hz (Q 0.8),
   * a 3 Hz flutter modulates the level, and a swell reaches 0.25 at the middle
   * (Req 21.3).
   */
  private rustling(start: number): void {
    const ctx = this.ctx!;
    const dur = 2.5;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(dur);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.8;
    bp.frequency.setValueAtTime(900, start);
    bp.frequency.linearRampToValueAtTime(2200, start + dur / 2);
    bp.frequency.linearRampToValueAtTime(1100, start + dur);
    const swell = ctx.createGain();
    swell.gain.setValueAtTime(0, start);
    swell.gain.linearRampToValueAtTime(0.25, start + dur / 2);
    swell.gain.linearRampToValueAtTime(0, start + dur);
    const flutter = ctx.createGain();
    flutter.gain.value = 0.7;
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 3;
    const depth = ctx.createGain();
    depth.gain.value = 0.3;
    lfo.connect(depth);
    depth.connect(flutter.gain);
    src.connect(bp);
    bp.connect(swell);
    swell.connect(flutter);
    flutter.connect(this.master);
    src.start(start);
    lfo.start(start);
    src.stop(start + dur);
    lfo.stop(start + dur);
  }

  /** Release everything, including the context. */
  dispose(): void {
    this.disable();
    this.safe(() => {
      const c = this.ctx;
      this.ctx = null;
      this.master = null;
      void c?.close?.()?.catch?.(() => undefined);
    });
  }

  // --- internals ---

  private scheduleBeats(): void {
    const ctx = this.live();
    if (!ctx) return;
    const horizon = ctx.currentTime + LOOKAHEAD_S;
    // Guard against a long stall so we do not burst many beats at once.
    if (this.nextBeatAt < ctx.currentTime) this.nextBeatAt = ctx.currentTime;
    while (this.nextBeatAt < horizon) {
      const t = this.nextBeatAt;
      this.thump(t, 0.5);
      this.thump(t + 0.16, 0.35);
      this.nextBeatAt += 60 / this.bpm;
    }
  }

  private thump(t: number, level: number): void {
    this.tone(60, t, 0.12, 'sine', level, 40);
  }

  private tone(
    freq: number,
    start: number,
    dur: number,
    type: string,
    peak: number,
    endFreq?: number,
  ): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, start);
    if (endFreq !== undefined) {
      o.frequency.linearRampToValueAtTime(endFreq, start + dur);
    }
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(peak, start + Math.min(0.02, dur / 4));
    g.gain.linearRampToValueAtTime(0, start + dur);
    o.connect(g);
    g.connect(this.master);
    o.start(start);
    o.stop(start + dur + 0.02);
  }

  /** The context, only when opted in and usable. */
  private live(): AudioContextLike | null {
    return this.enabled && this.ctx && this.master ? this.ctx : null;
  }

  private fail(reason: string): EnableResult {
    this.enabled = false;
    return { ok: false, reason };
  }

  private safe(fn: () => void): void {
    try {
      fn();
    } catch {
      // Audio failures must never block the visual flow.
    }
  }
}

/** Factory for the shell. Pass { contextCtor } in tests. */
export function createAudioEngine(options?: AudioEngineOptions): AudioEngine {
  return new AudioEngine(options);
}
