# Playtest Script

Manual script for Hearthside Hollow. Automated tests cannot judge feel, layout or video playback, so the developer runs this before submission (deadline 4 December 2026; confirm the exact time and time zone on the submission page).

Use the production build (`npm run build`, then `npm run preview`) or the deployed link. Run the whole script twice: once at 1280 px wide and once at 390 px wide (browser device mode, touch on). Tick each box and note the date, browser and result beside any failure.

Viewport checks marked **[1280]** apply to desktop width. Checks marked **[390]** apply to phone width (below 768 px).

## 0. Setup

- [ ] `npm run build` passes, including the Build_Check (`scripts/check-build.mjs`).
- [ ] Open the page in a fresh profile or private window with the console open. No errors appear.
- [ ] Note the browser, version and OS in section 10.

## 1. Settings (Req 2)

- [ ] The Sound_Toggle ("Sound: Off") sits at the top-left of every screen, including the first. Assist_Mode sits at the top-right of the first screen. Both are off.
- [ ] Sound is silent until the Sound_Toggle is switched on. Switching it on plays sound only after that click, and switching it off silences all sound. No sound has an on-screen caption.
- [ ] Change Assist_Mode and the Sound_Toggle, then confirm the change holds on the current and later screens.
- [ ] **[1280]** Controls are laid out cleanly and nothing overlaps the toggle.
- [ ] **[390]** No horizontal scroll. Every control is at least 44 by 44 CSS pixels.

## 2. Opening (Req 1)

- [ ] The basement picture shows behind the dialogue, slightly blurred (at 1.5 px).
- [ ] The dialogue is 8 to 10 lines between the Player and the Sibling, then a short quiet tail.
- [ ] The lines say single players can play and end with the Sibling called away.
- [ ] Neither the Player nor the Sibling is named anywhere.
- [ ] A Skip button is visible during the Opening. Activating it ends the Opening.
- [ ] A Play control appears when the Opening ends or is skipped. Activating it shows the closed gate.
- [ ] **[1280]** Text is 16 px or larger and readable over the blurred image.
- [ ] **[390]** Dialogue box, Skip and Play fit without scrolling and are at least 44 by 44.

## 3. Keeper greeting and Stake (Req 3)

- [ ] The closed gate picture shows with the Keeper_Box at the top centre. The Keeper greets the Player.
- [ ] The Keeper asks "Pick a number to enter".
- [ ] Numbers 1 to 5 are accepted. Nothing says or shows what the number does.
- [ ] Try 0, 6, an empty value and text. The question stays open and no Stake is recorded.
- [ ] **[1280]** The Keeper_Box stays small and readable.
- [ ] **[390]** The number choices are at least 44 by 44 and fit on screen.

## 4. Help question (Req 4)

- [ ] The Keeper asks whether the Player is sure they can handle the path alone or needs help.
- [ ] Choose help. The Guide path starts.
- [ ] Restart. Choose alone. The Keeper asks "Are you sure?".
- [ ] Decline the confirmation. The Keeper returns to the help question.
- [ ] Confirm alone. The Alone path starts.
- [ ] **[390]** Both choices and the confirmation buttons are at least 44 by 44.

## 5. Gate video (Req 4.6, 5.2, 5.3)

- [ ] The gate opening video plays muted, then crossfades (about 500 ms) to the stage.
- [ ] The Token (hooded figure) stands on step 1 of the path, with the wooden gate at the left and the glowing portal at the right.
- [ ] The intro Scroll appears and ends with "Your first riddle". It warns the Player not to leave the path.
- [ ] Guide path only: the intro adds a line about being careful whose advice to take. Alone path: that line is absent.
- [ ] Rename or remove `gate_opening.mp4` in a test build. The fallback shows and play continues.
- [ ] **[1280]** The stage is 16:9, centred and letterboxed. The Scroll does not cover the whole screen.
- [ ] **[390]** The stage fits the width. The Scroll fits without horizontal scroll.

## 6. Turns (Req 5 to 12, 14, 15)

Play several turns on each path.

- [ ] A riddle shows on the Scroll at 18 px. The stage behind it is blurred by at most 3 px.
- [ ] Type an answer with the keyboard and submit it. Case, extra spaces and a leading "a", "an" or "the" make no difference.
- [ ] With Assist_Mode off, a 20 px timer starts at 60 and reaches a Wrong_Answer at 0. With Assist_Mode on, no timer shows.
- [ ] True answer: the Token walks stone by stone (about 300 ms each) and the next Scroll opens. Drift falls by up to 2.
- [ ] Decoy answer: the Token moves back. Fog and Gate_Light do not change.
- [ ] Wrong answer or timeout: the Token drifts off its stone and the fog thickens. The portal dims one level. The step is unchanged.
- [ ] The first off-path drift goes up toward the back. A later separate one goes down toward the foreground.
- [ ] The step size is never shown as a number. On a Hard riddle, a true answer brings "You have been favoured."
- [ ] Guide path: each riddle has a hint etched on the Scroll. Good and bad hints look and animate the same.
- [ ] Follow a bad hint (it contradicts the riddle text). The Keeper_Box says "Don't worry about that." and haze is added to the fog. The haze never clears.
- [ ] Alone path: taunts only, no hints. After a wrong answer the Guide offers help, at most once. After the second, only taunts.
- [ ] Accept a help offer. The path switches to the Guide path. Decline one. The Alone path continues.
- [ ] Decoy on the first riddle that would reach step 0: the Keeper says "Don't come back here." and the Token returns to step 1. No video plays.
- [ ] Play to the end using only true answers on both paths. The Exit ending is reached.
- [ ] Riddle text, hint text and the timer stay readable at the highest Drift and Haze.
- [ ] No more than 2 flashes in any one second. No saturated red.
- [ ] **[1280]** Keyboard only: Tab reaches every control, focus is visible, Enter submits.
- [ ] **[390]** The answer box, submit button and keyboard fit on screen. Touch targets are at least 44 by 44.
- [ ] **[390]** Resize to 767 px and 768 px. Every blur is halved below 768 px.

## 7. Endings (Req 13)

For each ending, confirm that after it appears nothing but a new-playthrough control works.

### Exit ending
- [ ] Reach step 13 or beyond. The screen fades to white over at least 1000 ms (about 2000 ms) with no flash.
- [ ] The basement shows with the Sibling saying "Done yet?". Nothing answers.
- [ ] **[390]** The fade and text fit and the new-playthrough control is at least 44 by 44.

### Swap ending
- [ ] On a later riddle, give a decoy that would reach step 0 or below. The reversed gate video plays.
- [ ] The screen fades through black to the basement. The Sibling says "Done yet?".
- [ ] The Guide answers "Almost done" as glitchy text, in the Player's voice.
- [ ] **[390]** The glitchy text stays readable and does not overflow.

### Pulled ending
- [ ] Give three wrong answers (or timeouts) without recovering. The ending starts at once on the third. No further answer is accepted.
- [ ] The hands video plays, then a fade through black to the basement.
- [ ] The Sibling asks "Done yet?". Only a rustling sound answers. The Guide says nothing.
- [ ] **[390]** The video fits the stage and the new-playthrough control is reachable.

### After any ending
- [ ] Start a new playthrough. Stake, Drift, Gate_Light, Fog, Haze, help offers, the Gate warning and the drift side are all reset.
- [ ] Keyboard only: the new-playthrough control is reachable and works.

## 8. Demo_Shortcut (Req 18)

- [ ] No on-screen text, button or hint mentions the shortcut.
- [ ] Press Ctrl+Shift+Alt+H. A jump menu opens with five items (Opening choices, High Drift, Exit ending, Swap ending, Pulled ending) and a Cancel button.
- [ ] Jump to each item. The state matches the label.
- [ ] After each jump the game state behaves normally: Drift is 0 to 3, the step is 0 to 13, and an ending accepts no actions.
- [ ] After jumping to High Drift, the fog, portal dim and Token offset match Drift 2 and play continues.
- [ ] Press the shortcut from the Opening, from the closed gate and from the stage. It works from each.
- [ ] Press the shortcut again, press Esc, or choose Cancel. The menu closes without a jump and focus returns to where it was.
- [ ] **[1280]** The menu opens, stays on screen and is operable by keyboard.
- [ ] **[390]** Not required to open (no keyboard on a phone). If a hardware keyboard is attached, the menu fits on screen.

## 9. Public link and build (Req 20)

- [ ] The game is published at a free public static link before 4 December 2026.
- [ ] The link opens in a clean profile with no login and no payment. The first screen loads within 5 seconds on a 10 Mbps connection.
- [ ] The network panel shows no backend requests. No cookies or storage are written.
- [ ] `dist/` has no `biggerfiles/` folder, no reference image, no image over 1 MB and no video over 5 MB.
- [ ] `ASSET_CREDITS.md` lists every art, video and audio asset with source, tool, license and date.
- [ ] The submission has an AI-asset disclosure line.
- [ ] The demo video is within the limit stated on the submission page (confirm the limit).
- [ ] If a blog post is written, it mentions the Kiroween Hackathon 2026. If a social post is written, it starts with #KiroweenHackathon26.

## 10. Browsers tested

Run sections 1 to 9 in each browser. Record one row per run.

| Date | Tester | Browser and version | OS | Width (1280 / 390) | Sections passed | Failures and notes |
|---|---|---|---|---|---|---|
|  |  | Chrome |  |  |  |  |
|  |  | Firefox |  |  |  |  |
|  |  | Edge |  |  |  |  |
|  |  | Safari (desktop) |  |  |  |  |
|  |  | Safari on iPhone |  |  |  |  |
|  |  | Chrome on Android |  |  |  |  |

Known limits to confirm or record: autoplay of muted video on mobile Safari, and video codec support for the MP4 files in each browser.
