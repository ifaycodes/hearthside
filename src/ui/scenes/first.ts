import '../../styles/first.css';
import type { SettingsStore } from './settings';

export interface FirstScreenOptions {
  settings: SettingsStore;
  /** Called when the Player activates the start control. */
  onStart: () => void;
}

/** Builds an Assist_Mode switch bound to the store. State is always shown in text. */
export function createAssistModeToggle(store: SettingsStore): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'secondary assist-toggle';
  btn.setAttribute('role', 'switch');
  const render = (): void => {
    const on = store.get().assistMode;
    btn.setAttribute('aria-checked', String(on));
    btn.textContent = `Assist mode: ${on ? 'On' : 'Off'}`;
    btn.title = 'Assist mode turns the answer timer off';
  };
  btn.addEventListener('click', () => store.setAssistMode(!store.get().assistMode));
  store.subscribe(render);
  render();
  return btn;
}

/**
 * Renders the first screen into `root`. No sound plays here. Sound starts only
 * after the Player activates the opt-in control. There is no name field.
 */
export function showFirstScreen(root: HTMLElement, opts: FirstScreenOptions): void {
  const { settings } = opts;
  root.textContent = '';
  const title = document.createElement('h1');
  title.className = 'game-title';
  title.textContent = 'Hearthside Hollow';

  const panel = document.createElement('section');
  panel.className = 'first-screen';
  panel.setAttribute('aria-label', 'Start');

  const intro = document.createElement('p');
  intro.textContent = 'A path, some riddles and a gate.';

  const startBtn = document.createElement('button');
  startBtn.type = 'button';
  startBtn.className = 'start-button chunky-button';
  startBtn.textContent = 'Start';
  startBtn.addEventListener('click', () => {
    opts.onStart();
  });

  // Secondary controls sit in the corners: Sound at the top left,
  // Assist at the top right.
  const assistBtn = createAssistModeToggle(settings);
  const corner = document.createElement('div');
  corner.className = 'first-sound';
  corner.append(assistBtn);

  panel.append(title, intro, startBtn);
  root.append(corner, panel);
}