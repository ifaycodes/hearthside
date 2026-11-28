// The bouncing button shown once, after the intro Scroll, in the middle of the
// screen. Clicking it opens the first riddle Scroll. Holds no game rules.
// The bounce is slow and the same under every setting.
import { START_RIDDLE_LABEL } from '../data/scrollLines';

export interface StartRiddleButton {
  readonly element: HTMLButtonElement;
  destroy(): void;
}

export function showStartRiddleButton(parent: HTMLElement, onPress: () => void): StartRiddleButton {
  const doc = parent.ownerDocument;
  const holder = doc.createElement('div');
  holder.className = 'start-riddle-holder';
  const btn = doc.createElement('button');
  btn.type = 'button';
  btn.className = 'start-riddle';
  btn.textContent = START_RIDDLE_LABEL;
  let pressed = false;
  btn.addEventListener('click', () => {
    if (pressed) return;
    pressed = true;
    onPress();
  });
  holder.append(btn);
  parent.append(holder);
  btn.focus({ preventScroll: true });
  return {
    element: btn,
    destroy() {
      holder.remove();
    },
  };
}
