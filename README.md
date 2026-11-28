# Hearthside Hollow

Walk the path. Answer the lands. A guide offers help the whole way. But be careful who you listen, as not all intentions are pure.

Built for the Kiroween Hackathon 2026 with Kiro (spec, steering files and a hook). See [KIRO_NOTES.md](KIRO_NOTES.md).

The game is a static front-end site. It has no backend, no cookies and no storage.

## How to play

1. Read the short opening between you and your sibling. Single players can play. The sibling is called away.
2. At the gate, the Keeper asks you to pick a number from 1 to 5. 
3. The Keeper asks whether you can handle the path alone or need help.
   - **Help:** you get a hint on every riddle.
   - **Alone:** you get taunts and no hints. The Keeper asks "Are you sure?" first.
4. Each turn, type the answer to a riddle within 60 seconds. Case, extra spaces and a leading "a", "an" or "the" do not matter.
5. Reach step 13 to leave through the portal.

Every riddle can be solved from its own text. If you answer every riddle correctly, you reach the Exit ending whether or not you ever listen to the guide.

### Controls

- **Sound toggle:** top-left of every screen. Sound is off until you turn it on.
- **Assist mode:** top-right of the first screen. It turns the riddle timer off.
- **Keyboard:** Tab reaches every control and Enter submits an answer.

## Game rules

All rules live in a pure module, `src/rules/`, with no DOM, timers or audio. All tunables are in `src/rules/constants.ts`.

| Rule | Behaviour |
|---|---|
| Path | 13 steps. You start on step 1. Reaching or passing step 13 is the Exit ending. |
| Stake | The number you pick (1 to 5) is the count of hard riddles in your queue. You are never told this. |
| Step value | 3 for a hard riddle, 1 for every other riddle. It is never shown as a number. |
| True answer | Move forward by the step value. Drift falls by up to 2. A hard riddle also brings "You have been favoured." |
| Decoy answer | Move back by the step value. Drift, Gate Light and fog do not change. |
| Wrong answer or timeout | Drift rises by 1. The step does not change. |
| Drift | 0 to 3. The portal's Gate Light level always equals Drift. At 3 you are pulled in at once. |
| Drift side | The first off-path episode drifts the token up (toward the back of the forest). Each later episode uses the opposite side. |
| Fog | Set by Drift. It never decreases as Drift rises. |
| Haze | A thin permanent addition to the fog, added when you follow a bad hint. It never clears. |
| Hints | About 40% are bad. A bad hint steers toward the decoy and contradicts the riddle text. Good and bad hints look identical. |
| Help offer | On the Alone path, after a wrong answer, the guide asks once "Do you want me to help you?". Accepting switches you to the Guide path. |
| Gate rule | A decoy that would take you to step 0 or below returns you to step 1 with a warning on the first riddle. On any later riddle it triggers the Swap ending. |
| Answer message | A one-line message floats near the bottom for 2500 ms after each answer that does not end the game. |

### Endings

Each playthrough has exactly one ending. After it, only starting a new playthrough works.

| Ending | Trigger |
|---|---|
| Exit | Reach step 13. A 2000 ms linear fade to white, then the basement. The sibling asks "Done yet?" and nothing answers. |
| Swap | A decoy that would take you past the start gate on a later riddle. The gate-closing video plays, then the basement. The guide answers "Almost done" in your voice, shown as glitchy text. |
| Pulled | Drift reaches 3. A hands video plays, then the basement. Only rustling answers "Done yet?". |

The same seed and the same actions always give the same result.

## Tech stack

- TypeScript 5.6 (strict) and Vite 5.4.
- Vitest 2.1, fast-check 3.23 (property tests) and jsdom for tests.
- Rendering is DOM `<video>` and `<img>` layers with CSS transforms and filters.
- Sound is synthesized with the Web Audio API. One ambient file loops under the cues.

## Getting started

Requires Node 22.22 or newer (jsdom 31, used by the render tests, does not load on Node 20). CI uses Node 24.

```bash
npm install
npm run dev        # start the dev server
npm test           # run all tests once
npm run build      # type-check, then build to dist/
npm run preview    # serve the production build
npm run check:build  # check dist/ against the shipping rules
```

To replay a property-test run, set the seed printed in the test output:

```bash
FC_SEED=12345 npm test
```

On PowerShell: `$env:FC_SEED=12345; npm test`.

### Stone mapper (dev only)

Open the dev server with `?stonemap` in the URL, then click the stage once per stone in order. The console logs a `STONE_POSITIONS` array to paste into `src/render/layout.ts`. The production build leaves this out.

## Project structure

```
src/
  main.ts            Entry point and wiring
  rules/             Pure game rules (reducer, riddle queue, answer normalising, effects, seeded RNG)
  data/              Riddles and all on-screen text (opening, guide, answer, scroll, ending lines)
  render/            Stage, asset manifest with fallbacks, stone layout, video sequencer
  audio/             Web Audio engine and optional audio file manifest
  ui/                Views for the Keeper box, riddles, stake, path choice, dialogue and endings
  demo/              Hidden demo shortcut
  dev/               Dev-only stone mapper
  styles/            CSS
tests/
  rules/             Property and example tests for the rules
  render/            Game flow and UI tests
scripts/check-build.mjs   Post-build checks on dist/
public/              Shipped art, video, audio and fonts
fonts/               Original font files (not shipped as-is)
biggerfiles/         Original large source assets (never shipped)
docs/PLAYTEST.md     Manual playtest script
.kiro/               Spec, steering files and hook used to build the game
```

### Riddles

Riddles are in `src/data/riddles.ts`. The bank has 30 riddles, 8 hard and 22 normal. Each has:

- `id` and `text`
- `difficulty` (`'hard'` or `'normal'`)
- `trueAnswer` and `decoyAnswer`, each with a canonical form and accepted variants
- `goodHint` and `badHint`, at most 200 characters each
- `decoyProof`, a note for authors on why the decoy is checkably wrong from the riddle text

The two answer sets must share no variant after normalising. The queue is built from exactly your Stake of hard riddles plus all normal riddles, shuffled with a seeded generator.

## Art and assets

The scene is a 16:9 stage, letterboxed and centred. Layers from back to front are the backdrop, the hooded token, the portal overlay and the fog. Riddles appear on a small scroll over a blurred stage. All text the player reads or types is a DOM overlay outside the stage, so blur never touches it.

Asset files go in `public/`. Names are case-sensitive.

| Role | File |
|---|---|
| Backdrop | `backdrop_img.webp` |
| Gate opening video | `gate_opening.mp4` |
| Gate closing video (Swap ending) | `Gate_closing_swinging.mp4` |
| Hands video (Pulled ending) | `hands_reaching_forpath.mp4` |
| Basement | `basement.webp` |
| Closed gate | `closed_gate_frontview.webp` |
| Scroll | `open_scroll.webp` |
| Token | `hooded_player.webp` |
| Fog | `fog_overlay.webp` |
| Keeper frame (optional) | `keeper_frame.webp` |
| Ambient audio | `audio/night_ambience.mp3` |
| Fonts | `fonts/UnfinishedScreamRegular.woff`, `fonts/UnfinishedScreamAlternative.woff` |

`src/render/assetManifest.ts` lists every file with a fallback. A missing or undecodable file logs one console warning and the game uses a CSS, SVG or skip fallback. No step waits more than 3 seconds on an asset. Each real file replaces one fallback.

### Sound

Sound cues are synthesized: crow (wrong answer or timeout), fire crackle (true answer), rustling (Pulled ending), a heartbeat while Ghost Influence is above 0, and tones for the decoy, gate warning and ending lines. Optional files `audio/crow.mp3`, `audio/fire_crackle.mp3` and `audio/rustling.mp3` can replace them if declared in `src/audio/audioManifest.ts`. No sound has an on-screen caption.

### Palette

| Name | Hex | Name | Hex |
|---|---|---|---|
| night | `#090f12` | stone | `#a5a391` |
| night-2 | `#10181a` | portal | `#99bfb1` |
| deep | `#162123` | lantern | `#dac290` |
| slate | `#1f292a` | cloak | `#765132` |
| slate-2 | `#273739` | bone | `#e9e4cf` |
| stone-dark | `#394443` | mist | `#485a5a` |
| sky | `#3c535e` | moss | `#344036` |

### Fonts

Unfinished Scream by Wings Art Studio, loaded from same-origin WOFF files with `font-display: swap`. The regular face is used for UI text. The alternative face is used only for the title. The opening chat bubbles use bold Georgia.

## Accessibility and safety

- No more than 2 flashes in any one-second window, and no saturated red in any flashing or fading effect.
- Blur never exceeds 1.5 px, and is halved below 768 px wide.
- Riddle text, hint text and the timer stay readable at every Drift and Haze level. Body text keeps a contrast ratio of at least 4.5:1.
- Riddle and body text are 25 px, hints 18 px and the timer 22 px.
- Touch targets are at least 44 by 44 CSS pixels.
- Assist mode turns the timer off.
- Sound is off until the player turns it on.

## Tests

Tests run with Vitest. The rules are covered by fast-check property tests in `tests/rules/`, each tagged with a `// Feature: horror-game, Property N` comment, plus example tests for the riddle bank, answer normalising and screen flow. `tests/render/` covers game flow, help offers, the opening chat and the stake-to-help sequence.

A Kiro hook (`.kiro/hooks/run-tests-on-save.json`) runs `npm test` when a file under `src/` or `tests/` is edited.

For feel, layout and video playback, follow the manual script in [docs/PLAYTEST.md](docs/PLAYTEST.md). It covers desktop (1280 px) and phone (390 px) widths and the browser matrix.

## Build and deploy

`npm run build` type-checks and writes the site to `dist/`. The base path is relative by default. Set `VITE_BASE` to serve from a sub-path.

`npm run check:build` fails if `dist/`:

- uses storage APIs (localStorage, sessionStorage, indexedDB, cookies) or network APIs in the game's own code
- is missing a file the asset manifest declares, without a fallback
- contains the `biggerfiles/` folder or the reference image
- has an image over 1 MB, a video over 5 MB, or a font over 150 KB
- has an audio file that `src/audio/audioManifest.ts` does not declare

`.github/workflows/deploy.yml` deploys to GitHub Pages on every push to `main`. It runs `npm ci`, `npm test`, the build with `VITE_BASE` set to the repository name, and `npm run check:build`.

## Asset credits and disclosure

File source, tool, license and date are in [ASSET_CREDITS.md](ASSET_CREDITS.md).
