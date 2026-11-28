// @vitest-environment jsdom
// Regression (task 16.1): after "Pick a number" and Enter, the closed-gate screen
// stalled. main.ts subscribes the path-choice view before its own sync(), so the
// help question was spoken first and then the Stake view's destroy() cleared the
// shared Keeper_Box, hiding the question and its buttons.
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/ui/app';
import { createKeeperBox } from '../../src/ui/keeperBox';
import { showPathChoiceView } from '../../src/ui/pathChoiceView';
import { showStakeView } from '../../src/ui/stakeView';
import type { StakeView } from '../../src/ui/stakeView';
import { HELP_QUESTION_LINES } from '../../src/data/guideLines';

describe('Stake submit leads to the help question', () => {
  it('keeps the shared Keeper_Box open with the help question and buttons', () => {
    document.body.innerHTML = '<div id="ui"></div><div id="host"></div>';
    const ui = document.getElementById('ui') as HTMLElement;
    const host = document.getElementById('host') as HTMLElement;
    const app = createApp(1);
    app.reset(1, false);
    const keeper = createKeeperBox(ui);

    // Same order as buildGame: path-choice subscribes first, then sync() manages the Stake view.
    showPathChoiceView(ui, { app, keeperBox: keeper });
    let stake: StakeView | null = null;
    app.subscribe((state) => {
      if (state.phase === 'stakePick' && !stake) {
        stake = showStakeView(host, { app, keeperBox: keeper, greetingPauseMs: 0 });
      } else if (state.phase !== 'stakePick' && stake) {
        stake.destroy();
        stake = null;
      }
    });
    // Mount the Stake view for the initial state.
    stake = showStakeView(host, { app, keeperBox: keeper, greetingPauseMs: 0 });

    const input = ui.querySelector<HTMLInputElement>('.stake-input') as HTMLInputElement;
    input.value = '3';
    ui.querySelector('form')?.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));

    expect(app.getState().phase).toBe('pathChoice');
    expect(keeper.element.hidden).toBe(false);
    expect(keeper.text()).toBe(HELP_QUESTION_LINES[0]);
    expect(keeper.element.querySelectorAll('.path-choice button').length).toBe(2);
  });
});

