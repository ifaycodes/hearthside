# Art Direction

Front-end only. The Scene is a side view built from DOM `<video>` and `<img>` layers with CSS transforms, filters and transitions. There is no PixiJS, no WebGL and no 3D engine. All text the Player must read or type (Scroll riddle, hint, answer box, timer, Keeper_Box, dialogue) is a DOM overlay outside the stage, so stage blur never touches it. No GSAP and no Tone.js. Sound cues are synthesized with the Web Audio API by default; an author-owned audio file is only an optional override with a synthesized fallback. One author-supplied ambient file loops under the cues. There are no runtime dependencies beyond the Vite and TypeScript toolchain.

## Look

- One 16:9 stage, letterboxed and centred, sized `min(100vw, 100vh * 16 / 9)`. Every layer is placed in stage percentages.
- Layers, back to front: Backdrop_Image (`backdrop_img.webp`, a static `<img>`), Token (`hooded_player.webp`), Portal_Overlay, Fog (`fog_overlay.webp`).
- The Backdrop_Image shows the wooden Start_Gate at the left, the glowing portal Exit_Gate at the right and 13 stones between them. The glowing portal exists only in the image. There is no separate portal image.
- The Token is a hooded figure, 0.15 of the stage height tall, standing on the Stone_Position of the current step. Stone_Positions are one tunable table in `src/render/layout.ts`. A move passes through each stone, 300 ms per stone.
- Each riddle is on a small Scroll (`open_scroll.webp`) over the stage. The Scroll never covers the whole screen.
- The Keeper speaks in the Keeper_Box, which has two placements. On the closed-gate screens it is centred on the mini Scroll texture and holds the greeting, the number question, the help question and the confirmation with their controls. During the path it is plain light text with a dark text shadow at the top centre, with no Scroll texture, and holds taunts, "You have been favoured.", "Don't come back here.", "Don't worry about that." and the Help_Offer with its No and Yes controls. Lines may contain line breaks. An optional `keeper_frame.webp` replaces the border.
- After each answer that does not end the game, a one-line Answer_Message floats near the bottom of the screen for 2500 ms as plain light text with a dark text shadow.
- Full-frame videos play one at a time over the stage: Gate_Opening_Video (`gate_opening.mp4`), Gate_Reversed_Video (`Gate_closing_swinging.mp4`) and Hands_Video (`hands_reaching_forpath.mp4`). Each is muted and has a fallback if it fails.
- Basement_Image (`basement.webp`) sits behind the Opening and the endings. In an ending it sits above the game stage, so the game view never shows behind it. Closed_Gate_Image (`closed_gate_frontview.webp`) sits behind the Keeper's greeting and questions.
- The Sound_Toggle ("Sound: On" or "Sound: Off") is a small persistent button at the top-left of every screen. Assist_Mode is a small button at the top-right of the first screen.
- The author supplies the art. Until a file arrives, the manifest in `src/render/assetManifest.ts` uses a CSS fallback for it, and each real file replaces one fallback.

## Progression

| State | Visual treatment |
|---|---|
| Opening | The basement, slightly blurred behind dialogue text boxes. |
| Closed gate | Closed_Gate_Image with the Keeper_Box on the mini Scroll over it. Warm and clear. |
| Path chosen | Gate_Opening_Video plays, then a 500 ms crossfade to the blurred stage and the intro Scroll. Continue removes the blur and a slow bouncing button "Answer the riddle to walk the path" shows once. Clicking it opens the riddle Scroll over the blurred stage. After every answer the Scroll closes, the blur is off while the Token moves, and the next riddle Scroll opens by itself when the move ends. |
| Scroll open | The stage behind it is blurred, at most the Blur_Limit. |
| Keeper line on the path | Plain light text at the top centre over the clear stage. |
| Drift | The Token moves vertically off its stone toward the Drift_Side. Fog thickens as Drift rises. |
| Drift_Side | `up` is toward the back of the forest, `down` is toward the foreground. The first Off_Path_Episode uses `up` and each later one uses the opposite side. The side stays fixed while Drift is above 0. |
| Gate_Light | Portal_Overlay, a dark radial scrim over the portal area, with opacity by Drift. Its level always equals Drift. |
| Haze | A thin permanent addition to the Fog from Ghost_Influence. It never clears. |
| Swap ending | Gate_Reversed_Video with the line "You can't leave now. You will make a great guide" floating over it, a fade through black, then the Basement_Image. The Sibling's "Done yet?" is labelled "Sibling:". The Guide's reply in the Player's voice is glitchy text labelled "Player:". |
| Exit ending | A 2000 ms linear fade to white, no flash, then the Basement_Image while the white fades out. |
| Pulled ending | Hands_Video plays and its last frame stays behind the lines "Sibling: Done yet?" and "(rustling)". If the video fails, a fade through black to the Basement_Image shows the same lines. |

## Blur_Limit

- `BLUR_LIMIT_PX` is 1.5. Every blur in the Game goes through `clampBlur`, so none exceeds 1.5 px. The Opening, gate and ending screens request 1.5 px too. Below 768 px wide the value is halved.
- Applies to the stage behind the Scroll, the Basement_Image and the Closed_Gate_Image.

## Palette

Sampled from the reference image `Path_through_dark_forest_with_3c163970_2K.png`, which is a layout and palette reference only and is not shipped.

| Name | Hex |
|---|---|
| night | `#090f12` |
| night-2 | `#10181a` |
| deep | `#162123` |
| slate | `#1f292a` |
| slate-2 | `#273739` |
| stone-dark | `#394443` |
| mist | `#485a5a` |
| sky | `#3c535e` |
| moss | `#344036` |
| stone | `#a5a391` |
| portal | `#99bfb1` |
| lantern | `#dac290` |
| cloak | `#765132` |
| bone | `#e9e4cf` |

## Art pipeline

- The author supplies: Backdrop_Image, Gate_Opening_Video, Gate_Reversed_Video, Hands_Video, Basement_Image, Closed_Gate_Image, Scroll texture, Token, Fog, the ambient audio file `audio/night_ambience.mp3`, and optionally the Keeper frame and audio files that replace the synthesized cues.
- Token, Scroll, Fog and Keeper frame need a real alpha channel with no baked-in checkerboard.
- Full-screen images are about 1920 px on the longest side as WebP. The Token is about 512 px, cropped to its alpha bounding box. In `dist/`, images are at most 1 MB and videos at most 5 MB, and audio files are limited to those declared in `src/audio/audioManifest.ts`. Original sources stay outside `public/`.
- `ASSET_CREDITS.md` records the source, the tool used if any, the license or terms and the date for every art, video and audio asset.
- The submission carries a disclosure line naming any AI-generated or AI-assisted assets.
- Use only assets the author owns or has permission to use. Do not copy or derive from copyrighted works.

## Sound

- Sound is off until the Player turns on the Sound_Toggle. The Audio_Engine starts inside that click. Turning it off silences all sound.
- The ambient file loops at volume 0.25 from the moment sound is turned on until an ending begins, and resumes on the next playthrough.
- Synthesized cues: crow (wrong answer or timeout), fire crackle (true answer, louder near the exit), rustling (Pulled ending), heartbeat (while Ghost_Influence is above 0), and the tones for the decoy, gate warning and ending lines.
- No sound has an on-screen caption.

## Fonts

- Unfinished Scream, two WOFF files in `public/fonts/` (originals stay in `fonts/`), loaded with `@font-face` and `font-display: swap`. Same-origin files, no third-party request.
- Regular (`--font`) is the font for all UI text. Alternative (`--font-title`) is only for the "Hearthside Hollow" title on the first page. The Opening chat bubbles keep the Georgia stack at bold weight (`--font-chat`).
- `Georgia, 'Times New Roman', serif` is the fallback. Time Stop is not used.
- Each font file in `dist/` is at most 150 KB.

## Accessibility limits

- No more than 2 flashes in any one-second window. No saturated red in any flashing or fading effect.
- Body text keeps a contrast ratio of at least 4.5:1 at every Drift and Haze level. Text sits on solid or paper surfaces, so Fog never reaches it. Plain Keeper text and Answer_Messages are light with a dark text shadow.
- Riddle text, hint text, body text and the timer are at least 18 px, 16 px and 20 px; the current sizes are 25 px riddle and body, 18 px hint and 22 px timer.
- Below 768 px wide, every blur is halved. Touch targets are at least 44 by 44 CSS pixels.
- The glitchy "Almost done" text stops jittering when the operating system asks for reduced motion, and the hint reveal shortens to 1 ms.
