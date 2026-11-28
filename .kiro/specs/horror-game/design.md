# Design Document: Hearthside Hollow

## Overview

Hearthside Hollow is a front-end-only horror game. The Player crosses a 13-step stone path in a side view, answering one typed Riddle per step. A pure `Game_Rules` module decides every outcome from `(state, action)`. A DOM-and-CSS renderer shows the author's static backdrop image, the hooded Token, the Fog and the Scroll. A Web Audio engine synthesizes the sound cues and loops one author-supplied ambient file. The Guide is the only antagonist and speaks every voice, including the Keeper.

Design decisions:

| Decision | Choice | Rationale |
|---|---|---|
| Renderer | DOM `<video>` and `<img>` layers with CSS transforms, filters and transitions. No PixiJS or WebGL. | The scene is one backdrop image, one image sprite, two overlays and three one-shot videos. The browser plays video natively, including autoplay for muted inline video. Blur and fog fades are CSS filters and transitions. |
| Stage geometry | One 16:9 stage, letterboxed and centred, sized `min(100vw, 100vh * 16 / 9)`. Every layer is positioned in stage percentages. | Normalized Stone_Positions stay aligned with the backdrop image at any window size. |
| Text | All text the Player reads or types is DOM, outside the stage, so stage blur never touches it. | Contrast, keyboard access, Requirement 15. |
| Drift_Side | `up` is toward the back of the forest and `down` is toward the foreground. The first Off_Path_Episode uses `up`, and each later episode uses the opposite of the previous one. | The path runs left to right on screen, so off-path movement is vertical. |
| Blur_Limit | One tunable, `BLUR_LIMIT_PX = 1.5`. Every blur in the Game passes through `clampBlur`, so no blur exceeds it. | Requirements 1.2, 1.6, 5.5, 13.3, 13.4, 13.6 and 14.8 cap blur at the Blur_Limit. |
| Gate_Light | A Portal_Overlay scrim over the portal area of the Backdrop_Image. The Game uses no separate portal image. | The glowing portal exists only in the Backdrop_Image. |
| Sound | One Sound_Toggle at the top-left of every screen. Cues are synthesized. The ambient bed is an author file. Sounds have no on-screen caption. | Sound is opt-in and starts inside a click. A single control keeps the state visible on every screen. |
| Asset names | The manifest uses the file names that exist in `public/`. | The host is case-sensitive, so each name must match the file in `public/` exactly (see the asset table). |

## Architecture

```mermaid
flowchart TB
    subgraph Shell["src/main.ts and src/ui/app.ts"]
        App["App: dispatch(action), Answer_Timer, subscribe"]
    end
    subgraph Rules["src/rules (pure)"]
        Reducer["reducer.ts: step(state, action)"]
        Queue["riddleQueue.ts"]
        Norm["normalize.ts"]
        Fx["effects.ts: fog, haze, token offset, portal overlay, blur clamp, contrast"]
        Rng["rng.ts"]
        Demo["demo.ts"]
    end
    subgraph Data["src/data"]
        Riddles["riddles.ts"]
        Lines["guideLines.ts, scrollLines.ts, openingLines.ts, endingLines.ts, answerLines.ts"]
    end
    subgraph Render["src/render (DOM and CSS)"]
        Stage["stage.ts: backdrop image, token, fog, portal overlay"]
        Layout["layout.ts: Stone_Positions, offsets, portal region"]
        Seq["videoSequencer.ts: gate open, gate reversed, hands, fades"]
        Manifest["assetManifest.ts: files and fallbacks"]
    end
    subgraph UI["src/ui (DOM overlays)"]
        Scroll["riddleView.ts: Scroll, hint etch, timer, answer input"]
        Keeper["keeperBox.ts"]
        Screens["scenes/*, stakeView, pathChoiceView, dialogueView, endingView, startRiddleButton"]
        Settings["scenes/settings.ts: Assist_Mode, Sound_Toggle"]
    end
    subgraph Audio["src/audio"]
        Engine["engine.ts: synthesized cues, heartbeat, ambient file, file override"]
        AudioManifest["audioManifest.ts"]
    end
    App --> Reducer
    Reducer --> Queue
    Reducer --> Norm
    Reducer --> Rng
    Queue --> Riddles
    App --> Stage
    App --> Seq
    App --> Scroll
    App --> Keeper
    App --> Engine
    Stage --> Layout
    Stage --> Manifest
    Keeper --> Lines
    Screens --> Lines
    Settings --> Engine
    Engine --> AudioManifest
```

Data flow for one turn: the shell reads the Player's text from the DOM and elapsed time from its own clock, then calls `step(state, action)`. `Game_Rules` returns the new state and a list of events. The shell moves the Token, updates Fog and Gate_Light, shows the Answer_Message, opens the next Scroll, and plays cues from the events. No game logic lives in `src/render`, `src/ui` or `src/audio`.

## Components and Interfaces

### Game_Rules

```ts
function step(state: GameState, action: Action): StepResult;
function newGame(seed: number, assistMode?: boolean): GameState;
function currentRiddle(state: GameState): Riddle | undefined;
function stepValue(state: GameState): 1 | 3;   // 3 when the current queue index is a Hard_Riddle
```

Pure: no DOM, timers, audio or clock reads. Time arrives as `action.at` and `action.elapsedMs`. Random values come from `rngState` in the state.

Turn algorithm for `submitAnswer` or `timeout`:

1. Reject every action after an ending except `newGame`.
2. Classify the normalized text as `true`, `decoy` or `wrong`. A timeout is `wrong`, and is rejected when `assistMode` is on.
3. If a bad `pendingHint` targets the classification, raise `ghostInfluence` by 1 up to the cap. This applies to a Decoy_Answer as well, so a Decoy_Answer that follows a Bad_Hint raises the Haze and brings the line "Don't worry about that."
4. `true`: `step += stepValue`, `drift -= min(drift, 2)`. `decoy`: `step -= stepValue`. `wrong`: `drift = min(drift + 1, 3)`.
5. Drift side. When Drift rises from 0 to 1, set `driftSide = nextDriftSide` and flip `nextDriftSide` between `up` and `down`. When Drift becomes 0, set `driftSide = null`. `nextDriftSide` starts as `up`, so the first Off_Path_Episode goes up toward the back of the forest and later episodes alternate down, up, down.
6. If `drift === 3`, end with `pulled`. This takes priority over every later check.
7. Gate rule. If the class is `decoy` and `step <= 0`: when `turn === 0`, set `step = 1` and `gateWarningGiven = true`; otherwise end with `swap`.
8. If `step >= 13`, end with `exit`.
9. Increment `turn`. On the Alone_Path after a wrong answer with fewer than `MAX_HELP_OFFERS` (1) offers made, count a Help_Offer and set `helpOfferPending`. Serve the next Riddle and draw the next hint on the Guide_Path.

### Renderer (`src/render`, DOM and CSS)

Stage layers, back to front:

| z | Layer | Source |
|---|---|---|
| 0 | Backdrop | `Backdrop_Image` (`backdrop_img.webp`), static `<img>`, full frame |
| 1 | Token | `hooded_player.webp` at the Stone_Position of the current step plus the drift offset |
| 2 | Portal_Overlay | Dark radial scrim over the portal area of the Backdrop_Image (same stage percentages as the Stone_Positions) |
| 3 | Fog | `fog_overlay.webp`, full frame, opacity from Drift and Ghost_Influence |

Outside the stage, back to front: the ending Basement_Image (z 19), the video layer (z 20, Gate_Opening_Video, Gate_Reversed_Video and Hands_Video, one at a time), the white and black fade layer (z 25), the screen column with the Scroll and the ending lines (z 30 to 35), the Keeper_Box (z 40), the Sound_Toggle (z 60). The Answer_Message (z 38) floats near the bottom.

The Renderer reads state and events and never decides outcomes.

#### Stone_Positions

Normalized `(x, y)` in stage coordinates. `y` is where the Token's feet land. They are a single tunable table in `src/render/layout.ts`, measured on the Backdrop_Image. The Token is 0.15 of the stage height tall, anchored at its feet, and is cropped to its alpha bounding box. A move passes through each intermediate stone, 300 ms per stone, with an ease-in-out and a small upward arc of 0.01 of the stage height. A dev-only stone mapper (`src/dev/stoneMapper.ts`, opened with `?stonemap` on the dev server) lets the author click each stone in order and copy the values into `layout.ts`. It is not part of the production bundle.

#### Token off-path offset and Drift_Side

`tokenOffset(drift, side)` returns the vertical offset in stage-height fractions added to the Stone_Position `y`. `x` is unchanged. A negative offset moves the Token up the screen.

| Drift | 0 | 1 | 2 | 3 |
|---|---|---|---|---|
| `up` (toward the back of the forest) | 0 | -0.04 | -0.08 | -0.12 |
| `down` (toward the foreground) | 0 | +0.05 | +0.10 | +0.14 |

The first Off_Path_Episode of a playthrough uses `up`. Each later episode uses the opposite side of the previous one. The side stays fixed while Drift is above 0. Offset changes animate over 500 ms. A True_Answer animates the move and the offset change together, so the Token returns toward the path in proportion to the new Drift. At Drift 0 the Token sits on its stone.

#### Fog and Haze

```
fogByDrift   = [0.04, 0.22, 0.42, 0.62]
haze         = min(HAZE_CAP, HAZE_PER_INFLUENCE * min(ghostInfluence, GHOST_INFLUENCE_CAP))
fogOpacity   = min(FOG_MAX, fogByDrift[drift] + haze)
HAZE_PER_INFLUENCE = 0.025, HAZE_CAP = 0.15, FOG_MAX = 0.85, GHOST_INFLUENCE_CAP = 6
```

The fog layer's opacity transitions over 1200 ms ease-in-out. Both curves ignore Drift_Side. The Fog image carries its own alpha, so the visible peak is lower than the CSS value.

#### Gate_Light and Portal_Overlay

The glowing portal is part of the Backdrop_Image. The Renderer dims it with the Portal_Overlay, a dark radial scrim placed over the portal area. The region and the per-level opacity are tunables in `src/render/layout.ts` and `src/rules/constants.ts`.

| Tunable | Value |
|---|---|
| `PORTAL_REGION` | centre `x 0.905, y 0.62`, radius 0.09 of the stage width |
| `PORTAL_OVERLAY_COLOR` | `#090f12` |
| `PORTAL_OVERLAY_OPACITY` by Drift 0 to 3 | `[0, 0.30, 0.55, 0.80]` |

The level always equals Drift. Opacity transitions over 600 ms. In the Backdrop_Image fallback scene, the portal is a CSS radial gradient (`#99bfb1` to transparent) at the same region, so the overlay works unchanged.

#### Ghost_Influence feedback

When Ghost_Influence rises, the Haze rises with it and the Keeper_Box shows "Don't worry about that." The Game shows no other effect for the rise. The Haze never decreases during a playthrough.

#### Blur and the Blur_Limit

`BLUR_LIMIT_PX` is 1.5. `clampBlur(px)` returns `min(max(px, 0), BLUR_LIMIT_PX)`, and every blur in the Game is written to CSS through it. Below 768 px wide the value is also halved.

| Where | Requested blur | Transition |
|---|---|---|
| Stage (backdrop, Token, Fog) while the intro or riddle Scroll is open | 1.5 px | 250 ms |
| Opening, Basement_Image | 1.5 px | none |
| Closed_Gate_Image, with the Keeper_Box over it | 1.5 px | none |
| Basement_Image in the three endings | 1.5 px | none |

The stage has no blur while the Token moves, while a Keeper or Guide line shows on the path, or while an ending plays. Changing `BLUR_LIMIT_PX` to a lower value lowers every row that exceeds it.

#### Video and ending sequencing

| Moment | Sequence |
|---|---|
| Path chosen | The closed-gate image stays. `Gate_Opening_Video` plays full frame, muted. The stage is prepared underneath with the Token on step 1. On `ended`, crossfade 500 ms to the blurred stage, then open the intro Scroll. Continue removes the blur and shows the start button once. Its click opens the first riddle Scroll (blurred). After each answer the Scroll closes, the blur is off while the Token moves, and the next riddle Scroll opens by itself `max(700 ms, stones moved x 300 ms) + 500 ms` after the answer (not after an ending). |
| Decoy on the First_Riddle | No video. The Keeper_Box shows "Don't come back here." and the Token moves to step 1. |
| Decoy past the First_Riddle that reaches step 0 or below (Swap_Ending) | After the Token has landed plus 400 ms, `Gate_Reversed_Video` plays over the stage with the line "You can't leave now. You will make a great guide" floating over it. On `ended` or failure, the line clears and the screen fades through black over 600 ms to the Basement_Image. The Sibling says "Done yet?", then the Guide answers "Almost done" as glitchy text labelled "Player:". |
| Exit_Ending | After the Token has landed plus 400 ms, fade a white layer from 0 to 1 over 2000 ms, linear, no flash. Swap to the Basement_Image, fade the white out over 800 ms, then the Sibling says "Done yet?". |
| Pulled_Ending | After the Token has landed plus 400 ms, `Hands_Video` (`hands_reaching_forpath.mp4`) plays full frame over the stage, muted. When it ends, its last frame stays and the ending lines show over it: the Sibling says "Done yet?", then the line "(rustling)" appears and the Audio_Engine plays the `rustling` cue only. The Guide says nothing. If the Hands_Video errors or stalls, the screen fades through black over 600 ms to the Basement_Image and the same lines show over it. |

Ending lines carry a role label: "Sibling:" for the Sibling and "Player:" for the Guide's reply in the Player's voice. The "(rustling)" line has no label. A play-again control follows the last line.

The ending Basement_Image sits above the game stage and below the video layer, so the game view never shows behind an ending.

Glitchy text for "Almost done" is the line with a teal and amber `text-shadow` split and a stepped letter jitter every 1200 ms. Under `prefers-reduced-motion: reduce` the jitter stops and the split stays.

If a video does not finish within its duration plus 1500 ms, or reports an error, the sequencer skips to the next step of its row. A video that cannot autoplay shows its still fallback. The Hands_Video has no still, so a failed Hands_Video skips straight to the fade to black.

### DOM overlays

**Scroll** (`riddleView.ts`). Reuses `.scroll-paper`: width `min(96vw, 880px)` for the riddle and `min(92vw, 620px)` for the intro, centred, aspect ratio 16:9 as a minimum with height growing to fit its content, background `open_scroll.webp` at `100% 100%` with no tan box (the fallback box shows only if the image fails). Padding keeps all content inside the paper between the rolls. Contents, top to bottom:

1. Riddle text, 25 px (`--fs-riddle`), line height 1.5, ink on the scroll.
2. Hint row, 18 px (`--fs-hint`), shown on the Guide_Path only.
3. A labelled text input (min height 44px) and a Submit button (at least 44 by 44 CSS px). Enter submits.
4. Answer_Timer pill, 22 px (`--fs-timer`), `role="timer"`, text `m:ss`, solid `#10181a` background with bone-coloured text. Not rendered in Assist_Mode.

The intro Scroll shows the "stay on the path" text from `scrollLines.ts`, the caution line on the Guide_Path, "There is only one true answer." on both paths (the word "true" in `#8b1a1a`, 5.3:1 on the paper), "Your first riddle", and a Continue button. Continue only removes the blur. `main.ts` then shows the start button (`startRiddleButton.ts`, "Answer the riddle to walk the path", 80 to 110 px tall, a 2.4 s bounce of 8 px). Its click calls `riddleView.open()`. The riddle view holds the Answer_Timer (`app.holdTimer(true)`) whenever the riddle Scroll is closed, so the 60 s start when the riddle Scroll opens; after each answer the view closes the Scroll and `main.ts` calls `open()` once the Token move ends.

**Hint etch-in.** The hint text sits in a wrapper that starts at `clip-path: inset(0 100% 0 0)` and `opacity: 0.6`. It reveals left to right over 1600 ms using `steps(24)`, so the markings appear to be cut in, then stays static at full opacity. The reveal starts 600 ms after the Scroll opens. The timer is held until the reveal ends. The renderer takes only the hint text; it takes no good-or-bad argument, so both kinds share one code path, one class list and one animation. Under `prefers-reduced-motion: reduce` the reveal takes 1 ms.

**Keeper_Box** (`keeperBox.ts`). One element with two placements. Each line is at most 200 characters, may contain line breaks (`white-space: pre-line`) and stays until replaced or cleared.

| Placement | Used for | Look |
|---|---|---|
| Centred on the mini Scroll | Keeper greeting, "Pick a number. Test your luck (1 to 5)" with its input and Enter button, the help question, the "Are you sure?" confirmation | Centred on screen, width `min(92vw, 720px)`, background `open_scroll.webp` at `100% 100%`, controls inside the paper, text `#10181a` on the paper. A tan fallback box shows only if the image fails. |
| Top centre, plain | Taunts, "You have been favoured.", "Don't come back here.", "Don't worry about that.", and the Help_Offer with its No and Yes controls | Top centre, width `min(90vw, 560px)`, no texture and no border, 35 px light text (`--bone`) with a dark text shadow so it reads over the stage and Fog. |

The Keeper_Box holds the Help_Offer question and its controls. `main.ts` clears the Keeper_Box on each resolved answer only while `helpOfferPending` is false. While `helpOfferPending` is true the Keeper_Box is not cleared, and the question and both controls stay visible and operable. The riddle input stays disabled while the offer is pending and unlocks when the Player accepts or declines it. The Help_Offer line is built from the offer count: the Alone_Path intro line from `ALONE_AFTER_WRONG_LINES` followed by the question from `HELP_OFFER_LINES`.

Controls are ordered No first, then Yes for the Help_Offer ("No", "Yes") and for the confirmation ("No, go back", "Yes, alone"). The help question lists "Yes, help me" first and "No, I will go alone" second.

**Answer_Message** (`main.ts`, `answerLines.ts`). After every answer that does not end the game, a one-line status text floats at the bottom of the screen (bottom 14%, light text with a dark text shadow, no pointer events) for `ANSWER_MESSAGE_MS` (2500 ms). A new message replaces one still showing.

| Classification | Text |
|---|---|
| `true` | Take a step forward. |
| `wrong` (including timeout) | You are veering off the path. Find your way back. |
| `decoy` | Be careful which voice you listen to. Only one answer is true. |

### Settings and Sound_Toggle

`createSettings()` holds `assistMode` and `soundOptedIn` in memory only. `mountSoundToggle(store, audio)` mounts one button at the top-left of the page, once, and it stays on every screen. Its text is "Sound: On" or "Sound: Off". Turning it on calls `audio.enable()` inside the click handler, stores the result and starts the Ambient_Sound. Turning it off calls `audio.disable()`, which silences every sound. If `enable()` fails, the button shows "Sound unavailable" and the Game continues without sound.

The first screen shows the title, one intro line, a Start button and Assist_Mode at the top-right. It has no sound button of its own. The Opening, closed-gate screens and the path read the same settings.

### Audio_Engine

Sound is opt-in and starts only after the Player's click on the Sound_Toggle. No cue has an on-screen caption.

| Cue | Trigger | Source |
|---|---|---|
| Ambient_Sound | From the moment sound is turned on until an ending begins. Resumes on the next playthrough. | `audio/night_ambience.mp3` (`AMBIENT_FILE`), looped through an `HTMLAudioElement` at `AMBIENT_VOLUME` 0.25 |
| `crow` | Wrong_Answer or timeout | Two caws 250 ms apart. Each is a 180 ms sawtooth sweeping 620 to 340 Hz with 30 Hz vibrato, through a band-pass at 1200 Hz (Q 4), with a fast attack and an exponential decay. |
| `fireCrackle` | True_Answer | 1.2 s of band-passed noise (800 Hz high-pass) plus Poisson-timed pops, 25 to 60 per second, each a 5 to 25 ms decaying click. Gain is `0.04 + 0.46 * (step / 13) ^ 1.5`, computed from the new step. |
| `rustling` | The "(rustling)" line in the Pulled_Ending. It is the only sound that answers the Sibling. | 2.5 s of noise through a band-pass whose centre sweeps 900 to 2200 to 1100 Hz (Q 0.8), with a 3 Hz amplitude flutter and a slow swell and fade. Peak gain 0.25. |
| `riddleDecoy`, `gateWarning`, `doneYet`, `almostDone` | Decoy_Answer, Gate_Warning, the Sibling's "Done yet?", the Guide's "Almost done" | Tone and noise helpers. |
| Heartbeat | While sound is on, Ghost_Influence is above 0 and no ending has begun | Tempo from `heartbeatBpm(ghostInfluence)` |

`AUDIO_MANIFEST` in `src/audio/audioManifest.ts` may name an author file for `crow`, `fireCrackle` or `rustling`. A named file plays instead of the synthesized cue, through an `HTMLAudioElement` (no `fetch`) at the same gain. If the file errors, the engine plays the synthesized cue. If the ambient file errors or cannot play, the Game continues without the ambient bed.

### Asset manifest

`src/render/assetManifest.ts` is the one list of files. Each entry has `file`, `kind` and a `fallback`. A missing or undecodable file logs one console warning and uses its fallback. No gameplay step waits on an asset for more than 3 seconds.

| Logical name | File in `public/` | Fallback |
|---|---|---|
| Backdrop_Image | `backdrop_img.webp` | CSS gradient scene: sky `#3c535e` to `#162123`, dark side bands `#090f12`, a wooden gate block at the left, 13 stone shapes at the Stone_Positions in `#a5a391`, and a CSS radial portal glow at the right |
| Gate_Opening_Video | `gate_opening.mp4` | Skip the video and crossfade straight to the stage |
| Gate_Reversed_Video | `Gate_closing_swinging.mp4` | Skip the video and fade through black to the ending |
| Hands_Video | `hands_reaching_forpath.mp4` | Skip the video and fade through black to the Basement_Image |
| Basement_Image | `basement.webp` | Palette gradient with a lamp-glow circle (`#dac290` at 0.25) |
| Closed_Gate_Image | `closed_gate_frontview.webp` | Palette gradient with a gate silhouette |
| Scroll texture | `open_scroll.webp` | Solid `#dac290` panel with a 2px `#394443` border |
| Token | `hooded_player.webp` | Inline SVG hooded silhouette in `#765132` |
| Fog | `fog_overlay.webp` | Radial gradient `#485a5a` to transparent |
| Keeper frame (optional) | `keeper_frame.webp` | The Keeper_Box keeps its own border |

The audio files are listed in `src/audio/audioManifest.ts`: the ambient file `audio/night_ambience.mp3` and the optional cue overrides `audio/crow.mp3`, `audio/fire_crackle.mp3` and `audio/rustling.mp3` (not yet supplied). The manifest has no portal image. The Gate_Light is the Portal_Overlay over the Backdrop_Image.

Notes:

- The reference image `Path_through_dark_forest_with_3c163970_2K.png` contains a Token figure, so it is never shown as a backdrop. It is a layout and palette reference only and does not ship in `public/`.
- Every image with transparency (Token, Scroll, Fog, Keeper frame) must have a real alpha channel, with no checkerboard pixels baked in. Any file that is re-exported must be checked by sampling transparent regions for opaque grey and white squares.

### Asset preparation

The author supplies optimized files in `public/`. Original full-size source files stay outside `public/` (for example in `biggerfiles/`). Targets:

| Asset | Target |
|---|---|
| Full-screen images (Basement_Image, Closed_Gate_Image, Scroll texture, Fog) | Longest side about 1920 px, WebP |
| Token | About 512 px on the longest side, cropped to its alpha bounding box, WebP with alpha kept |
| Reference image | Not published. Keep it outside `public/`. |
| Original source files | Kept outside `public/`. |
| Images in `dist/` | At most 1 MB each. |
| Videos in `dist/` | At most 5 MB each. |
| Audio in `dist/` | Only files declared in `audioManifest.ts`. |

`scripts/check-build.mjs` fails when `dist/` contains a `biggerfiles/` folder, the reference image, an image over 1 MB, a video over 5 MB or an audio file that `audioManifest.ts` does not declare.

### Palette

Sampled from the reference image (median-cut over a downscaled copy, plus point samples at the lantern, portal and stones).

| Name | Hex | Use |
|---|---|---|
| night | `#090f12` | Letterbox, scrims, text shadows |
| night-2 | `#10181a` | Ink on light panels, timer pill |
| deep | `#162123` | Panels, gradient floor |
| slate | `#1f292a` | Ink on the Scroll |
| slate-2 | `#273739` | Borders, panels |
| stone-dark | `#394443` | Scroll fallback rim |
| mist | `#485a5a` | Fog fallback |
| sky | `#3c535e` | Sky gradient |
| moss | `#344036` | Ground fallback |
| stone | `#a5a391` | Stone shapes |
| portal | `#99bfb1` | Glow, glitchy-text split, focus ring |
| lantern | `#dac290` | Scroll fallback paper, glitchy-text split |
| cloak | `#765132` | Token fallback |
| bone | `#e9e4cf` | Light text on dark |

Contrast pairs that must pass 4.5:1: `#10181a` on `#dac290` (10.36), `#1f292a` on `#dac290` (8.59), `#e9e4cf` on `#273739` (9.73), `#e9e4cf` on `#10181a`. Riddle text, hint text and the timer always sit on one of these solid or paper surfaces, so Fog at its maximum never reaches them. Plain Keeper and Answer_Message text is light with a dark text shadow over the stage.

### Font sizes and fonts

| Element | Size |
|---|---|
| Riddle text | 25px (`--fs-riddle`) |
| Hint text | 18px (`--fs-hint`) |
| Body text, buttons, labels | 25px (`--fs-body`) |
| Plain Keeper line on the path | 35px |
| Answer_Timer | 22px (`--fs-timer`) |

Fonts: Unfinished Scream, shipped as two small WOFF files in `public/fonts/` and loaded with `@font-face` and `font-display: swap` (same-origin files, no third-party request). Regular (`--font`) is used for all UI text. Alternative (`--font-title`) is used only for the "Hearthside Hollow" title on the first page. The Opening chat bubbles keep the Georgia stack at bold weight (`--font-chat`). `Georgia, 'Times New Roman', serif` is the fallback for every stack. Body text has 0.15em letter spacing (`--ls-ui`). Each font file is at most 150 KB in `dist/`.

## Screen flow

```mermaid
stateDiagram-v2
    [*] --> First: load
    First --> Opening: Start (Assist_Mode set)
    Opening --> Play: last line or Skip
    Play --> ClosedGate: Play control
    ClosedGate --> StakePick: Keeper greeting and question shown
    StakePick --> StakePick: value outside 1 to 5
    StakePick --> HelpQuestion: Stake recorded
    HelpQuestion --> GateOpening: help chosen (Guide_Path)
    HelpQuestion --> ConfirmAlone: alone chosen
    ConfirmAlone --> GateOpening: confirmed (Alone_Path)
    ConfirmAlone --> HelpQuestion: declined
    GateOpening --> IntroScroll: Gate_Opening_Video ended
    IntroScroll --> StartButton: Continue
    StartButton --> Turn: button pressed
    Turn --> Turn: answer resolved, no ending
    Turn --> HelpOffer: Alone_Path wrong, no offer made yet (Keeper_Box stays open)
    HelpOffer --> Turn: accepted (Guide_Path) or declined (riddle input unlocks)
    Turn --> ExitEnding: step 13 or more
    Turn --> PulledEnding: Drift 3
    Turn --> SwapEnding: Gate rule after First_Riddle
    ExitEnding --> First: play again
    SwapEnding --> First: play again
    PulledEnding --> First: play again
```

The Sound_Toggle is mounted once in the top-left corner and stays on every screen. An Assist_Mode change applies to the current and later screens. The Opening shows the Basement_Image alone for about 1.5 s, then fades in a chat: Sibling bubbles on the left, Player bubbles on the right, narration centred, Skip at the top right.

## Data Models

```ts
interface GameState {
  phase: 'stakePick' | 'pathChoice' | 'confirmAlone' | 'playing' | 'ended';
  rngState: number;
  stake: number | null;                     // 1..5
  path: 'guide' | 'alone' | null;
  step: number;                             // 0..13
  drift: 0 | 1 | 2 | 3;                     // Gate_Light level equals drift
  driftSide: 'up' | 'down' | null;          // null when drift is 0; up is toward the back of the forest
  nextDriftSide: 'up' | 'down';             // starts 'up'
  ghostInfluence: number;                   // monotonic
  helpOffersMade: number;                   // 0..MAX_HELP_OFFERS (1), counted when made
  helpOfferPending: boolean;
  gateWarningGiven: boolean;
  riddleQueue: RiddleQueueState;
  currentRiddleIndex: number;
  turn: number;                             // riddles resolved; First_Riddle when 0
  pendingHint: { kind: 'good' | 'bad'; targetAnswer: 'true' | 'decoy' } | null;
  assistMode: boolean;
  ending: 'exit' | 'swap' | 'pulled' | null;
}

type GameEvent =
  | { type: 'stakePicked'; stake: number }
  | { type: 'pathChosen'; path: 'guide' | 'alone' }
  | { type: 'helpOffered'; count: number }
  | { type: 'helpOfferResolved'; accepted: boolean }
  | { type: 'answerResolved'; classification: 'true' | 'decoy' | 'wrong'; hard: boolean; from: number; to: number }
  | { type: 'driftChanged'; from: number; to: number }
  | { type: 'ghostInfluenceChanged'; from: number; to: number }
  | { type: 'gateWarningGiven' }
  | { type: 'riddleAdvanced'; riddleId: string; hint: PendingHint | null }
  | { type: 'endingReached'; kind: 'exit' | 'swap' | 'pulled' };
```

`Riddle`, `RiddleQueueState`, `Action` and `RejectReason` are defined in `src/rules/types.ts`.

### Tunables

| Tunable | Value |
|---|---|
| `STEP_COUNT`, `START_STEP` | 13, 1 |
| `STAKE_MIN`, `STAKE_MAX` | 1, 5 |
| `HARD_RIDDLE_STEP_VALUE`, `NORMAL_STEP_VALUE` | 3, 1 |
| `ANSWER_TIMER_S` | 60 |
| `BAD_HINT_SHARE` | 0.4 |
| `MAX_HELP_OFFERS` | 1 |
| `GHOST_INFLUENCE_STEP`, `GHOST_INFLUENCE_CAP` | 1, 6 |
| `FULL_EFFECTS_MIN_WIDTH` | 768 |
| `BLUR_LIMIT_PX` | 1.5 |
| `AMBIENT_VOLUME` | 0.25 |
| `ANSWER_MESSAGE_MS` | 2500 |
| `PORTAL_REGION`, `PORTAL_OVERLAY_OPACITY` | Tables above |
| Stone_Positions, token offsets, fog, haze | Tables above |
| `HINT_ETCH_MS`, `HINT_ETCH_DELAY_MS` | 1600, 600 |
| `EXIT_FADE_MS`, `PULLED_BLACK_FADE_MS` | 2000, 600 |
| Reopen delay after an answer | `max(700 ms, stones moved x 300 ms) + 500 ms` |
| Ending delay after the Token lands | 400 ms |

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

Properties 1 to 21 correspond one-to-one to Requirement 17.1 to 17.21. Property 22 covers the Riddle_Queue guarantee the reducer relies on.

### Property 1: Game_Rules is pure

For any source file in `src/rules/`, the file contains no reference to `document`, `window`, `setTimeout`, `setInterval`, `Date.now`, `performance.now`, `Math.random` or `AudioContext`.

**Validates: Requirements 17.1**

### Property 2: Step range and the Exit_Ending

For any seed, Stake, path and sequence of actions, the step is within 0 to 13 after every action, and the first state with step 13 or more has `ending === 'exit'`.

**Validates: Requirements 17.2, 8.7**

### Property 3: Drift range and the Pulled_Ending

For any seed, Stake, path and sequence of actions, Drift is within 0 to 3 after every action, and the first state with Drift 3 has `ending === 'pulled'`.

**Validates: Requirements 17.3, 9.9**

### Property 4: True_Answer effect

For any playing state, a True_Answer moves the step forward by 3 when the current Riddle is a Hard_Riddle and by 1 otherwise, reduces Drift by `min(drift, 2)`, and lowers the Gate_Light dimming by the same number of levels.

**Validates: Requirements 17.4, 8.1, 8.2, 9.5**

### Property 5: Decoy_Answer effect

For any playing state, a Decoy_Answer moves the step back by the Step_Value of that Riddle and leaves Drift, Gate_Light, Drift-based Fog and Help_Offers unchanged. The only other fields that change are `gateWarningGiven` when the Gate rule applies, `ghostInfluence` (and so the Haze) when the Decoy_Answer follows a Bad_Hint, and the turn bookkeeping (`turn`, riddle cursor, `pendingHint`, `rngState`).

**Validates: Requirements 17.5, 8.4**

### Property 6: Wrong_Answer and timeout effect

For any playing state, a Wrong_Answer or a timeout raises Drift by exactly 1 (Gate_Light dimming by exactly 1 level) and leaves the step unchanged.

**Validates: Requirements 17.6, 9.1, 8.5**

### Property 7: Gate_Light equals Drift

For any sequence of actions, the Gate_Light level equals Drift after every action. It rises only after a Wrong_Answer or timeout, falls only after a True_Answer, and is unchanged after a Decoy_Answer.

**Validates: Requirements 17.7, 9.8**

### Property 8: Stake and Step_Value

For any Stake from 1 to 5 and any seed, the Riddle_Queue contains exactly Stake Hard_Riddles, each worth 3 steps, and every other Riddle is worth 1 step.

**Validates: Requirements 17.8, 3.5, 8.1**

### Property 9: The Gate rule

For any sequence of actions, a Decoy_Answer that would reach step 0 or below on the First_Riddle returns the Player to step 1 and records the Gate_Warning, and a Decoy_Answer that would reach step 0 or below on any later Riddle ends the playthrough with the Swap_Ending.

**Validates: Requirements 17.9, 10.1, 10.4**

### Property 10: One ending

For any sequence of actions, at most one ending occurs, and every action after it other than `newGame` is rejected and leaves the state unchanged.

**Validates: Requirements 17.10, 13.1, 13.2**

### Property 11: Ghost_Influence

For any sequence of actions, Ghost_Influence never decreases, and it increases only when the answer follows a bad hint.

**Validates: Requirements 17.11, 11.6, 11.7**

### Property 12: Help_Offers

For any sequence of actions, the number of Help_Offers is at most `MAX_HELP_OFFERS` (1).

**Validates: Requirements 17.12, 12.3**

### Property 13: The Guide does not modify Riddles

For any sequence of actions on either path, the bank entry of every served Riddle is unchanged, and the Riddle order depends only on the seed and the Stake.

**Validates: Requirements 17.13, 5.7**

### Property 14: Normalization

For any string, `normalize` is idempotent, and strings that differ only by letter case, outer spaces, repeated inner spaces or a leading "a", "an" or "the" normalize to the same string.

**Validates: Requirements 17.14, 6.1**

### Property 15: Assist_Mode and timeout

For any state with Assist_Mode on, a timeout is rejected and never recorded. For any state with Assist_Mode off, a timeout is classified as a Wrong_Answer.

**Validates: Requirements 17.15, 7.2, 7.3**

### Property 16: The always-True player wins

For any seed and any Stake from 1 to 5, a player who submits the True_Answer to every Riddle reaches the Exit_Ending, with or without accepting hints.

**Validates: Requirements 17.16, 16.1**

### Property 17: Determinism

For any equal state, action and seed, `step` returns equal results.

**Validates: Requirements 17.17**

### Property 18: Distinct answers

For any Riddle in the bank, the True_Answer and the Decoy_Answer differ after Normalization, and no accepted variant of one equals an accepted variant of the other.

**Validates: Requirements 17.18, 5.10**

### Property 19: Drift_Side alternation

For any sequence of actions, the Drift_Side of the first Off_Path_Episode is `up`, the side is unchanged while Drift is above 0, and each later episode uses the opposite side of the previous one.

**Validates: Requirements 17.19, 9.3, 9.4**

### Property 20: Fog and Haze monotonicity

For any two Drift values `a <= b` and any Ghost_Influence, `fogOpacity(a, g) <= fogOpacity(b, g)`. For any sequence of actions, Haze never decreases and changes only when Ghost_Influence changes.

**Validates: Requirements 17.20, 14.3, 14.4**

### Property 21: Fog and Haze ignore Drift_Side

For any state, replacing its `driftSide` with the other side leaves the computed Fog and Haze values equal.

**Validates: Requirements 17.21**

### Property 22: The Riddle_Queue never runs out

For any seed, Stake and sequence of actions, `currentRiddle` returns a Riddle after every action that leaves the playthrough running.

**Validates: Requirements 5.4, 5.6**

## Error Handling

| Condition | Handling |
|---|---|
| Stake outside 1 to 5 or an empty answer | The reducer rejects the action. The shell keeps the question open and shows an inline message. |
| Asset file missing or undecodable | Use the manifest fallback and log one console warning. |
| Video cannot autoplay, errors, or stalls | The sequencer skips to the next step of the row after duration plus 1500 ms. The stage shows the fallback scene. |
| Audio cannot start | The Sound_Toggle shows "Sound unavailable" and the Game continues without sound. |
| A cue or ambient file errors | A cue file falls back to the synthesized cue. A failed ambient file leaves the Game without the ambient bed. |
| Browser lacks baseline features | `checkSupport()` shows the unsupported screen before any game code runs. |
| Rendering error mid-game | Render calls are wrapped in `try/catch`. `Game_Rules` state is never touched by the renderer, so it stays consistent. |

## Testing Strategy

Property-based testing applies to `src/rules/`, which holds pure functions with clear inputs and outputs. It does not apply to video playback, CSS layout, blur, audio synthesis or the asset manifest, which are rendering and I/O. Those use example tests and manual review.

**Property tests.** Use `fast-check`, already installed, with the global configuration in `tests/rules/setup.ts` (at least 100 runs). Each of Properties 1 to 22 is one test. Each test carries a tag comment:

```ts
// Feature: horror-game, Property 9: The Gate rule
```

**Example tests.**

- Stone table: 14 entries, `x` strictly increasing, all values in 0 to 1.
- `tokenOffset` table values, `fogOpacity` table values and `portalOverlayOpacity` table values.
- `clampBlur`: every blur value in the blur table is at most `BLUR_LIMIT_PX`, and a request above it is clamped.
- Pulled_Ending sequence: Hands_Video, then "Done yet?", then "(rustling)" with only the `rustling` cue. A failed Hands_Video skips to the black fade and the Basement_Image.
- Swap_Ending sequence: the video line, Gate_Reversed_Video, black fade, Basement_Image, "Done yet?", then "Almost done" labelled "Player:".
- A Decoy_Answer that follows a Bad_Hint raises Ghost_Influence and shows "Don't worry about that."
- Help_Offer regression through `main.ts` (jsdom): on the Alone_Path a Wrong_Answer shows the Help_Offer with operable No and Yes controls and a disabled input; declining enables the input and accepts the next answer, and no second offer follows; accepting switches to the Guide_Path and enables the input.
- Answer_Message: each classification shows its text for 2500 ms, and an answer that ends the game shows none.
- Hint renderer: the DOM produced for a good and a bad hint with the same text is identical.
- Palette contrast pairs through `contrastRatio`, all at least 4.5.
- Asset manifest fallback with stub loaders: missing file yields the fallback and one warning.
- Screen flow transitions, including decline-confirm and Help_Offer accept and decline.
- Sound_Toggle: turning it on calls `enable()` inside the click and starts the ambient file; turning it off silences the engine.
- Demo_Shortcut targets produce states that pass the invariants of Properties 2, 3 and 10.

**Build check.** `scripts/check-build.mjs` fails on audio files not named in `audioManifest.ts`, on storage APIs, on network APIs in game code, and on art or video files named in `assetManifest.ts` that are neither in `dist/` nor marked as fallback, and when `dist/` contains a `biggerfiles/` folder, `Path_through_dark_forest_with_3c163970_2K.png`, an image over 1 MB or a video over 5 MB.

**Manual review.** Video sequencing, the fade to white, the ending text and the sound mix are reviewed in a real browser at 1280 px and 390 px wide, with sound on and off.
