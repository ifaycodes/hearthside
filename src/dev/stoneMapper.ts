/**
 * Dev-only stone mapper. Loaded by stage.ts only when `import.meta.env.DEV` is
 * true and the URL has `?stonemap`, so the production build drops it.
 *
 * Draws numbered markers on the current Stone_Positions. Click the stage to
 * set stones in order (0 = Start_Gate ... 13 = Exit_Gate); each click moves the
 * next marker. Values are logged and shown in a text box as a ready-to-paste
 * STONE_POSITIONS array. Press Backspace to step back, Escape to restart.
 */

import { STONE_POSITIONS } from '../render/layout';

const round = (v: number): number => Math.round(v * 10000) / 10000;

export function attachStoneMapper(stageRoot: HTMLElement): void {
  const pts = STONE_POSITIONS.map((p) => ({ x: p.x, y: p.y, scale: p.scale }));
  let next = 0;

  const overlay = document.createElement('div');
  overlay.dataset.devStoneMapper = '';
  overlay.style.cssText = 'position:absolute;inset:0;z-index:50;cursor:crosshair;';
  stageRoot.appendChild(overlay);

  const out = document.createElement('textarea');
  out.readOnly = true;
  out.rows = 16;
  out.cols = 48;
  out.style.cssText = 'position:fixed;right:8px;bottom:8px;z-index:9999;font:12px monospace;';
  document.body.appendChild(out);

  const render = (): void => {
    overlay.replaceChildren();
    pts.forEach((p, i) => {
      const m = document.createElement('div');
      m.textContent = String(i);
      m.style.cssText = `position:absolute;left:${p.x * 100}%;top:${p.y * 100}%;transform:translate(-50%,-50%);` +
        `min-width:18px;height:18px;border-radius:9px;font:11px monospace;text-align:center;line-height:18px;` +
        `background:${i === next ? '#dac290' : '#99bfb1'};color:#090f12;pointer-events:none;`;
      overlay.appendChild(m);
    });
    out.value =
      `export const STONE_POSITIONS: readonly StonePosition[] = [\n` +
      pts.map((p, i) => `  { x: ${p.x}, y: ${p.y}${p.scale === undefined ? '' : `, scale: ${p.scale}`} }, // ${i}`).join('\n') +
      `\n];\n`;
  };

  overlay.addEventListener('click', (e) => {
    const r = overlay.getBoundingClientRect();
    const i = Math.min(next, pts.length - 1);
    pts[i] = { ...pts[i], x: round((e.clientX - r.left) / r.width), y: round((e.clientY - r.top) / r.height) };
    next = Math.min(next + 1, pts.length);
    console.log(out.value);
    render();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Backspace') next = Math.max(0, next - 1);
    else if (e.key === 'Escape') next = 0;
    else return;
    render();
  });
  render();
}
