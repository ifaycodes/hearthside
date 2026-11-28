# Requirements Document

## Introduction

Hearthside Hollow is a front-end-only horror game built for the Kiroween 2026 hackathon, Costume Contest category (polished, haunting, unforgettable UI). The game is built with TypeScript and Vite, is hosted as a free public static site with no backend, and synthesizes its sound cues with Web Audio. An author-supplied ambient audio file loops under the cues, and author-owned audio files may replace individual cues.

The game opens with an attic/basement dialogue between the Player and an unnamed Sibling. The Player then arrives at a closed gate where the Guide, acting as the Keeper, greets the Player, asks the Player to pick a number and asks whether the Player wants help. The gate opens and the Player enters a side-view Scene: an author-supplied static backdrop image showing a wooden Start_Gate on the left, a glowing portal Exit_Gate on the right and a row of stones forming the path. The glowing portal is part of the Backdrop_Image. The Player is shown as a hooded-figure Token placed on the stone for the current step.

The single antagonist is the Guide, the stuck previous player who wants the Player to take its place. The Guide also acts as the Keeper at the Start_Gate and controls every voice in the Game.

The path has 13 steps. Each turn the Player reads a Riddle on a small Scroll and types an answer. A True_Answer moves the Token forward, a Decoy_Answer moves the Token back, and a Wrong_Answer raises Drift, dims the Gate_Light, thickens the Fog and moves the Token vertically off the path. The game ends in exactly one of three endings: Exit_Ending, Swap_Ending or Pulled_Ending.

Game logic lives in a pure TypeScript module (Game_Rules) with no DOM, timers or audio. Time and random values are passed in as inputs so the logic is deterministic and testable.

Player-facing text never calls the antagonist a ghost before the endings. It is called "the guide".

## Glossary

- **Game**: The complete Hearthside Hollow front-end application.
- **Game_Rules**: The pure TypeScript module that holds all game state transitions. It uses no DOM, timers or audio. Time and random values are inputs.
- **Renderer**: The layer that draws the Scene, the Token, the Fog, the Scroll and the screens. It uses DOM video and image layers with CSS.
- **Audio_Engine**: The Web Audio layer that produces all sound. It is opt-in through the Sound_Toggle.
- **Sound_Toggle**: The persistent control labelled "Sound: On" or "Sound: Off" at the top-left corner of every screen. Sound is off until the Player turns it on.
- **Ambient_Sound**: The author-supplied audio file `public/audio/night_ambience.mp3`, declared as `AMBIENT_FILE` in `src/audio/audioManifest.ts`, that loops at the volume `AMBIENT_VOLUME` (0.25).
- **Player**: The human using the Game.
- **Sibling**: The unnamed character who talks with the Player in the opening and the endings.
- **Guide**: The single antagonist. It is the stuck previous player who wants the Player to take its place. It speaks every voice in the Game, including the Keeper.
- **Keeper**: The Guide's role at the closed gate and the Start_Gate. Keeper speech appears in the Keeper_Box.
- **Keeper_Box**: The place where Keeper and Guide speech appears. On the closed-gate screens it is a small box centred on the mini Scroll texture (`public/open_scroll.webp`). During the path it is plain light text with a dark text shadow, with no Scroll texture, at the top centre of the screen. An optional stone-rimmed frame (`public/keeper_frame.webp`) may replace the texture border.
- **Basement_Image**: The image `public/basement.webp`, shown behind the Opening and the Sibling's ending lines.
- **Closed_Gate_Image**: The image `public/closed_gate_frontview.webp`, shown behind the Keeper's greeting, the Stake question and the help question.
- **Opening**: The Sibling dialogue over the Basement_Image that precedes the closed-gate screen.
- **Scene**: The side-view path: the Backdrop_Image, the Token, the Fog and the Gate_Light.
- **Backdrop_Image**: The author-supplied, static, full-frame image `public/backdrop_img.webp` of the path. It shows the Start_Gate on the left, the Exit_Gate with its glowing portal on the right and the stone path. The glowing portal exists only inside the Backdrop_Image; the Game uses no separate portal image.
- **Hands_Video**: The author-supplied, muted MP4 `public/hands_reaching_forpath.mp4` that shows hands reaching upward. It plays in the Pulled_Ending.
- **Blur_Limit**: The maximum background blur, a tunable set to a CSS blur of 1.5px, applied behind the Scroll, the Basement_Image and the Closed_Gate_Image.
- **Portal_Overlay**: A semi-transparent dark layer placed over the portal area of the Backdrop_Image. Its opacity sets the Gate_Light dimming level.
- **Rustling_Sound**: A rustling wind sound, synthesized by the Audio_Engine by default, that answers the Sibling in the Pulled_Ending.
- **Gate_Opening_Video**: The author-supplied, muted MP4 `public/gate_opening.mp4` that shows the closed gate opening.
- **Gate_Reversed_Video**: The author-supplied, muted MP4 `public/Gate_closing_swinging.mp4` that shows the Player taken back to the Start_Gate. It is separate from the Gate_Opening_Video.
- **Build_Check**: The script `scripts/check-build.mjs`, which inspects the built `dist/` folder.
- **Token**: The hooded-figure image `public/hooded_player.webp` (real alpha channel) that represents the Player on top of the Backdrop_Image.
- **Stone_Position**: A normalized (x, y) coordinate pair for each step 0 to 13, stored as a tunable. Step 0 is the Start_Gate and step 13 is the Exit_Gate.
- **Start_Gate**: Step 0 of the path.
- **Exit_Gate**: The glowing portal at the far end of the path, drawn as part of the Backdrop_Image and reached at step 13 or beyond.
- **Step**: A position on the path, numbered 0 to 13. The Player starts on step 1.
- **Off_Path_Episode**: One continuous period in which Drift is greater than 0 and the Token is displaced vertically on screen from its Stone_Position. It starts when Drift rises from 0 to 1 and ends when Drift returns to 0 or the Pulled_Ending occurs.
- **Drift_Side**: The vertical direction, up or down, in which the Token is displaced during an Off_Path_Episode. Up is toward the back of the forest and down is toward the foreground. The first Off_Path_Episode of a playthrough uses up. Each later Off_Path_Episode uses the opposite direction of the previous one.
- **Scroll**: The small panel, using the texture `public/open_scroll.webp`, that shows a Riddle and its Hint. It does not cover the whole screen.
- **Riddle**: A question written on the Scroll at the Player's step. The Player types the answer.
- **First_Riddle**: The first Riddle served in a playthrough.
- **True_Answer**: The established correct answer to a Riddle, with its accepted spellings and variants.
- **Decoy_Answer**: The second established answer to a Riddle. It is checkably wrong from the Riddle text. It has accepted spellings and variants.
- **Wrong_Answer**: Any submitted answer that matches neither the True_Answer nor the Decoy_Answer, and any timeout.
- **Hard_Riddle**: A Riddle worth 3 stones. The Riddle_Queue contains exactly Stake Hard_Riddles. They are hidden from the Player.
- **Step_Value**: The number of stones a Riddle moves the Token. It is 3 for a Hard_Riddle and 1 for any other Riddle. It is never shown as a number.
- **Riddle_Queue**: The ordered list of Riddles for one playthrough.
- **Stake**: The integer from 1 to 5 the Player picks at the closed gate. It sets the number of Hard_Riddles in the Riddle_Queue. The Player is never told what it does.
- **Drift**: An integer from 0 to 3 that measures how far the shadows are pulling the Player in.
- **Gate_Light**: The light of the Exit_Gate portal. Its dimming level always equals Drift (0 to 3, three dimming steps). It is shown by the Portal_Overlay over the portal area of the Backdrop_Image. It dims when Drift rises and brightens when Drift falls.
- **Fog**: An author-supplied fog image overlaid on the Scene. Its opacity is a function of Drift.
- **Haze**: A thin, permanent addition to the Fog opacity that is a function of Ghost_Influence. It never clears.
- **Guide_Path**: The mode in which the Guide offers a hint on each Riddle.
- **Alone_Path**: The mode in which the Guide only taunts and does not offer hints.
- **Hint**: A set of markings on the Scroll, put there by the Guide, that steers toward an answer. A good Hint and a Bad_Hint look identical.
- **Bad_Hint**: A Hint that steers toward the Decoy_Answer. It is checkable against the Riddle text.
- **Followed_Hint**: A Hint the Player followed. The Player's next submitted answer matches the answer the Hint steered toward.
- **Ghost_Influence**: A monotonic internal counter that rises when the Player follows a Bad_Hint. It drives the Haze and the line "Don't worry about that.". The name is internal and never shown to the Player.
- **Help_Offer**: The Guide's question "do you want me to help you?" on the Alone_Path after a Wrong_Answer, with a No control and a Yes control.
- **Gate_Warning**: The Keeper's line "Don't come back here." given when a Decoy_Answer on the First_Riddle would take the Player to step 0 or below.
- **Answer_Message**: A one-line message that floats near the bottom of the screen for 2500 ms after an answer that does not end the game.
- **Exit_Ending**: The ending reached at step 13 or beyond.
- **Swap_Ending**: The ending in which the Player takes the Keeper's place.
- **Pulled_Ending**: The ending reached when Drift reaches 3, that is, after three misses without recovery.
- **Assist_Mode**: A setting at the top-right of the first screen that turns the answer timer off.
- **Answer_Timer**: The 60-second timer on each Riddle.
- **Normalization**: The function that lowercases an answer, collapses extra spaces and removes leading articles before matching.
- **Demo_Shortcut**: A hidden control that jumps to chosen game states for demonstration.
- **Seed**: The value that fixes all random choices in a playthrough, used in tests.
- **Steering_Files**: The Kiro steering documents for tone, art direction and horror rules.

## Requirements

### Requirement 1: Opening dialogue

**User Story:** As a Player, I want a short conversation with my Sibling before the game, so that I understand why I am playing alone.

#### Acceptance Criteria

1. WHEN the Game starts a playthrough, THE Game SHALL show the Opening as a back-and-forth dialogue between the Player and the Sibling of 8 to 10 spoken lines followed by a short quiet tail.
2. WHILE the Opening is shown, THE Renderer SHALL show the Basement_Image behind the dialogue with a blur of at most the Blur_Limit.
3. THE Opening SHALL state that single players can play and end with the Sibling being called away.
4. THE Game SHALL show a Skip button during the Opening.
5. WHEN the Opening ends or the Player activates the Skip button, THE Game SHALL show a Play control.
6. WHEN the Player activates the Play control, THE Renderer SHALL show the Closed_Gate_Image with a blur of at most the Blur_Limit.
7. THE Game SHALL leave the Player and the Sibling unnamed in all text.

### Requirement 2: Settings and Sound_Toggle

**User Story:** As a Player, I want to choose accessibility and sound settings, so that the game is comfortable for me.

#### Acceptance Criteria

1. THE Game SHALL show Assist_Mode at the top-right corner of the first screen.
2. THE Game SHALL show the Sound_Toggle at the top-left corner of every screen.
3. WHILE the Sound_Toggle is off, THE Audio_Engine SHALL produce no sound.
4. WHEN the Player turns the Sound_Toggle on, THE Audio_Engine SHALL start inside the click event and SHALL start the Ambient_Sound.
5. WHEN the Player turns the Sound_Toggle off, THE Audio_Engine SHALL silence all sound, including the Ambient_Sound and the heartbeat.
6. IF the Audio_Engine cannot start when the Player turns the Sound_Toggle on, THEN THE Sound_Toggle SHALL show the text "Sound unavailable" and the Game SHALL continue without sound.
7. WHEN the Player changes Assist_Mode, THE Game SHALL apply the change to the current and all later screens of the playthrough.

### Requirement 3: Keeper greeting and Stake

**User Story:** As a Player, I want the Keeper to ask me to pick a number to enter, so that I take part in a ritual whose purpose I do not know.

#### Acceptance Criteria

1. WHEN the Closed_Gate_Image is shown, THE Keeper SHALL greet the Player in the Keeper_Box.
2. WHEN the Closed_Gate_Image is shown, THE Keeper SHALL ask "Pick a number. Test your luck (1 to 5)" below the greeting and accept a number from 1 to 5.
3. WHEN the Player picks a number from 1 to 5, THE Game_Rules SHALL record it as the Stake.
4. THE Game SHALL give no statement or visual cue about what the Stake does.
5. THE Riddle_Queue SHALL contain exactly Stake Hard_Riddles, in positions set by the Game_Rules and hidden from the Player.
6. IF the Player submits a value outside 1 to 5, THEN THE Game SHALL keep the question open and not record a Stake.

### Requirement 4: Help question and path choice

**User Story:** As a Player, I want to choose between help and going alone, so that I decide whom to trust.

#### Acceptance Criteria

1. WHEN the Stake is recorded, THE Keeper SHALL ask whether the Player is sure they can handle the path alone or needs help.
2. WHEN the Player chooses help, THE Game_Rules SHALL start the Guide_Path.
3. WHEN the Player chooses alone, THE Keeper SHALL ask one more "Are you sure?" confirmation.
4. WHEN the Player confirms alone, THE Game_Rules SHALL start the Alone_Path.
5. WHEN the Player declines the confirmation, THE Keeper SHALL return to the help question.
6. WHEN the Game_Rules has started a path, THE Renderer SHALL play the Gate_Opening_Video and then show the Scene with the Token on step 1.

### Requirement 5: Intro scroll and Riddle turn

**User Story:** As a Player, I want each turn to be a riddle on a scroll that I solve by typing, so that my answers decide where I go.

#### Acceptance Criteria

1. THE Game_Rules SHALL define the path as 13 steps with the Start_Gate at step 0 and the Player starting on step 1.
2. WHEN the Scene first appears, THE Renderer SHALL show a blurred Scene with a Scroll holding an intro write-up that tells the Player not to go off the path or the shadows will take the Player, the line "There is only one true answer." with the word "true" in a dark red that keeps a contrast ratio of at least 4.5:1 on the Scroll, and the words "Your first riddle", and a Continue control.
3. WHERE the Player chose help, THE Renderer SHALL add to the intro write-up a line warning the Player to be careful whose advice the Player listens to.
4. WHEN the Player presses Continue, THE Renderer SHALL remove the blur and show once per playthrough a slow bouncing button reading "Answer the riddle to walk the path" in the middle of the screen. WHEN the Player activates it, THE Renderer SHALL show the Riddle on the Scroll, sized so that the Scroll does not cover the whole screen, with the text, the answer label, the input, the Submit control and the timer inside the paper, and THE Game SHALL start the Answer_Timer at that moment (no timer in Assist_Mode).
5. WHILE a Scroll is open, THE Renderer SHALL show the Scene behind the Scroll with a blur of at most the Blur_Limit.
6. WHEN the Player submits an answer or the timer runs out, THE Renderer SHALL close the Scroll and show the Scene without blur while the Token moves, and WHEN the move has finished and the playthrough has not ended, THE Renderer SHALL open the Scroll again with the next Riddle max(700 ms, stones moved x 300 ms) + 500 ms after the answer, and THE Answer_Timer SHALL start then.
7. THE Game SHALL present the Riddle as asked by the world, and THE Guide SHALL only speak, comment or hint, and SHALL not change a Riddle, the path or any game state.
8. THE Game SHALL accept the answer as typed text submitted from the keyboard.
9. WHEN the Player submits an answer, THE Game_Rules SHALL classify it as True_Answer, Decoy_Answer or Wrong_Answer.
10. THE Game_Rules SHALL give each Riddle exactly one True_Answer and one Decoy_Answer, each with accepted spellings and variants.
11. THE Game_Rules SHALL ensure each Riddle is solvable from its own text with no Hint.
12. THE Game_Rules SHALL ensure the Decoy_Answer is checkably wrong from the Riddle text.
13. THE Game SHALL never show the Step_Value as a number.

### Requirement 6: Answer normalization and matching

**User Story:** As a Player, I want my answer accepted despite small typing differences, so that I am not punished for case or spacing.

#### Acceptance Criteria

1. THE Normalization SHALL ignore letter case, leading and trailing spaces, repeated inner spaces and leading articles ("a", "an", "the").
2. WHEN a submitted answer, after Normalization, equals a normalized accepted variant of the True_Answer, THE Game_Rules SHALL classify it as a True_Answer.
3. WHEN a submitted answer, after Normalization, equals a normalized accepted variant of the Decoy_Answer, THE Game_Rules SHALL classify it as a Decoy_Answer.
4. WHEN a submitted answer matches no accepted variant, THE Game_Rules SHALL classify it as a Wrong_Answer.

### Requirement 7: Answer timer and Assist_Mode

**User Story:** As a Player, I want time pressure that I can turn off, so that the game suits my needs.

#### Acceptance Criteria

1. WHILE Assist_Mode is off and a Scroll shows a Riddle, THE Game SHALL show a readable Answer_Timer that starts at 60 seconds when the turn begins.
2. WHEN the Answer_Timer reaches 0 seconds, THE Game_Rules SHALL treat the turn as a Wrong_Answer.
3. WHILE Assist_Mode is on, THE Game SHALL show no Answer_Timer and THE Game_Rules SHALL never record a timeout.

### Requirement 8: Movement

**User Story:** As a Player, I want my answers to move my token along the stones, so that progress depends only on my choices.

#### Acceptance Criteria

1. THE Game_Rules SHALL set the Step_Value of each Hard_Riddle to 3 and the Step_Value of each other Riddle to 1.
2. WHEN the Player submits a True_Answer, THE Game_Rules SHALL move the Player forward by the Step_Value.
3. WHEN the Player submits a True_Answer on a Hard_Riddle, THE Keeper SHALL say "You have been favoured."
4. WHEN the Player submits a Decoy_Answer, THE Game_Rules SHALL move the Player back by the same Step_Value and SHALL change no Drift, Gate_Light or Drift-based Fog state. The Decoy_Answer SHALL change only the step, the Gate_Warning record when the Gate rule applies, and Ghost_Influence when the Decoy_Answer is a Followed_Hint that was a Bad_Hint, which raises the Haze.
5. WHEN the Player submits a Wrong_Answer, THE Game_Rules SHALL leave the Player's step unchanged.
6. WHEN the Player's step changes, THE Renderer SHALL place the Token at the Stone_Position of the new step.
7. WHEN the Player's step is 13 or more after a move, THE Game_Rules SHALL end the playthrough with the Exit_Ending.

### Requirement 9: Drift and Gate_Light

**User Story:** As a Player, I want wrong answers to pull me off the path and dim the exit, so that mistakes feel costly.

#### Acceptance Criteria

1. WHEN the Player submits a Wrong_Answer or the Answer_Timer expires, THE Game_Rules SHALL increase Drift by exactly 1 and the Gate_Light dimming by exactly 1 level.
2. WHEN Drift rises, THE Renderer SHALL move the Token vertically away from the path toward the Drift_Side.
3. WHEN Drift rises from 0 to 1, THE Game_Rules SHALL begin an Off_Path_Episode and SHALL set the Drift_Side to up for the first Off_Path_Episode of the playthrough and to the opposite of the previous Drift_Side for each later Off_Path_Episode.
4. WHILE an Off_Path_Episode continues, THE Game_Rules SHALL keep the same Drift_Side.
5. WHEN the Player submits a True_Answer, THE Game_Rules SHALL reduce Drift by min(Drift, 2) and SHALL brighten the Gate_Light by the same number of levels.
6. WHEN the Player submits a True_Answer, THE Renderer SHALL move the Token forward and back toward the path in proportion to the new Drift.
7. WHEN Drift returns to 0, THE Game_Rules SHALL end the Off_Path_Episode and THE Renderer SHALL place the Token on its Stone_Position.
8. THE Game_Rules SHALL keep the Gate_Light level equal to Drift, and SHALL change it only on a Wrong_Answer, a timeout or a True_Answer.
9. WHEN Drift reaches 3, THE Game_Rules SHALL end the playthrough immediately with the Pulled_Ending and SHALL offer no chance to answer.

### Requirement 10: The Gate rule

**User Story:** As a Player, I want a warning before the worst outcome on my first riddle, so that the Swap_Ending is fair.

#### Acceptance Criteria

1. WHEN a Decoy_Answer on the First_Riddle would move the Player to step 0 or below, THE Keeper SHALL say "Don't come back here." and THE Game_Rules SHALL return the Player to step 1 and record the Gate_Warning.
2. WHEN a Decoy_Answer on the First_Riddle would move the Player to step 0 or below, THE Renderer SHALL not play the Gate_Reversed_Video.
3. WHEN a Decoy_Answer on any Riddle after the First_Riddle would move the Player to step 0 or below, THE Renderer SHALL play the Gate_Reversed_Video as the Player is taken back to the Start_Gate.
4. WHEN a Decoy_Answer on any Riddle after the First_Riddle would move the Player to step 0 or below, THE Game_Rules SHALL end the playthrough immediately with the Swap_Ending.

### Requirement 11: Guide_Path hints

**User Story:** As a Player, I want the Guide to offer friendly hints, so that I must decide whether to trust it.

#### Acceptance Criteria

1. WHILE the Guide_Path is active, THE Guide SHALL offer a Hint on each Riddle.
2. WHEN a Hint is offered, THE Renderer SHALL show the Hint on the Scroll as markings being etched in with a reveal animation, and THE Renderer SHALL then keep the Hint static and readable.
3. THE Renderer SHALL show a good Hint and a Bad_Hint with identical appearance and identical reveal animation.
4. THE Game_Rules SHALL make about 40 percent of Hints Bad_Hints and the rest Hints that steer toward the True_Answer.
5. THE Game_Rules SHALL ensure each Bad_Hint is checkable against the Riddle text.
6. WHEN a Bad_Hint becomes a Followed_Hint, THE Game_Rules SHALL raise Ghost_Influence, and THE Game_Rules SHALL raise Ghost_Influence in no other case.
7. THE Game_Rules SHALL never lower Ghost_Influence.

### Requirement 12: Alone_Path taunts and help offers

**User Story:** As a Player, I want the Guide to taunt me when I go alone, so that the choice has consequences without changing the rules.

#### Acceptance Criteria

1. WHILE the Alone_Path is active, THE Guide SHALL offer taunts in the Keeper_Box, for example about the timer ("look at the clock"), and no Hints.
2. WHEN the Player submits a Wrong_Answer on the Alone_Path and no Help_Offer has been made in the playthrough, THE Guide SHALL make a Help_Offer.
3. THE Game_Rules SHALL count each Help_Offer when made, whether accepted or declined, allow at most 1 per playthrough, and after the first THE Guide SHALL only taunt.
4. WHEN the Player accepts a Help_Offer, THE Game_Rules SHALL switch to the Guide_Path.
5. WHEN the Player declines a Help_Offer, THE Game_Rules SHALL keep the Alone_Path.
6. WHILE a Help_Offer is pending, THE Game SHALL keep the Help_Offer question and its No and Yes controls visible and operable until the Player answers.
7. WHEN the Player accepts or declines a Help_Offer, THE Game SHALL enable the riddle input for the same Riddle.

### Requirement 13: Endings

**User Story:** As a Player, I want each outcome to end quietly and clearly, so that the ending lands.

#### Acceptance Criteria

1. THE Game_Rules SHALL end each playthrough with exactly one of Exit_Ending, Swap_Ending or Pulled_Ending.
2. WHEN a playthrough has ended, THE Game_Rules SHALL accept no further action except starting a new playthrough.
3. WHEN the Exit_Ending occurs, THE Renderer SHALL fade the screen to white over 2000 ms with no flash, THE Renderer SHALL then show the Basement_Image with a blur of at most the Blur_Limit and fade the white out, and the Sibling SHALL say "Done yet?".
4. WHEN the Swap_Ending occurs, THE Renderer SHALL play the Gate_Reversed_Video with the line "You can't leave now. You will make a great guide" floating over it, THEN THE Renderer SHALL fade through black to the Basement_Image with a blur of at most the Blur_Limit, the Sibling SHALL say "Done yet?" and the Guide SHALL answer "Almost done" in the Player's voice rendered as glitchy text, so the Player knows it is not their own voice.
5. WHEN the Pulled_Ending occurs, THE Renderer SHALL play the Hands_Video and show the ending lines over its last frame, the Sibling asking "Done yet?" followed by the line "(rustling)", and THE Audio_Engine SHALL answer with only the Rustling_Sound.
6. IF the Hands_Video fails to play, THEN THE Renderer SHALL fade through black to the Basement_Image and show the same ending lines over it.
7. THE Renderer SHALL label each ending line spoken by the Sibling with "Sibling:" and each line in the Player's voice with "Player:", and SHALL show the "(rustling)" line with no label.
8. THE Renderer SHALL layer the ending Basement_Image above the game stage so that the game view is not visible behind an ending.
9. WHEN an ending is shown, THE Game SHALL offer a control to start a new playthrough.
10. WHEN the Player starts a new playthrough, THE Game_Rules SHALL reset all state, including Stake, Drift, Gate_Light, Fog, Ghost_Influence, Help_Offers, the Gate_Warning and the Drift_Side.

### Requirement 14: Haunted look

**User Story:** As a Player, I want the world to thicken as I stray and as I trust the Guide, so that the unease builds.

#### Acceptance Criteria

1. THE Renderer SHALL show the Scene as a side view using the Backdrop_Image as a static, full-frame background.
2. THE Renderer SHALL show the Player as the Token on top of the Backdrop_Image.
3. THE Renderer SHALL set the Fog opacity from Drift with a gentle fade: near zero at Drift 0, thicker as Drift rises and thinner as Drift falls.
4. THE Renderer SHALL add a Haze to the Fog opacity as a function of Ghost_Influence, and THE Renderer SHALL never reduce the Haze during a playthrough.
5. THE Renderer SHALL dim the Gate_Light to the level set by Game_Rules by setting the opacity of the Portal_Overlay over the portal area of the Backdrop_Image.
6. WHEN Ghost_Influence rises, THE Guide SHALL say "Don't worry about that." in the Keeper_Box and THE Renderer SHALL raise the Haze.
7. THE Renderer SHALL draw the UI colour palette from the colours of the reference image Path_through_dark_forest_with_3c163970_2K.png.
8. WHILE the Keeper_Box is shown on a closed-gate screen, THE Renderer SHALL show the Closed_Gate_Image behind it with a blur of at most the Blur_Limit.

### Requirement 15: Safety and accessibility

**User Story:** As a Player with sensitivities, I want safe and accessible effects, so that I can play without harm.

#### Acceptance Criteria

1. THE Renderer SHALL show no more than 2 flashes in any one-second window.
2. THE Renderer SHALL use no saturated red in any flashing or fading effect.
3. THE Game SHALL render the riddle text at 18 px or larger, body text at 16 px or larger and the Answer_Timer at 20 px or larger.
4. THE Game SHALL render all body text and riddle text with a contrast ratio of at least 4.5:1 against its background, including over the Scroll and the Fog at maximum opacity, and SHALL keep the riddle text and the Answer_Timer readable at every Drift and Haze level.
5. THE Game SHALL be fully operable by keyboard, including typing and submitting answers.
6. THE Game SHALL give every touch target a size of at least 44 by 44 CSS pixels.
7. WHILE the viewport is narrower than 768 px, THE Renderer SHALL halve every blur.
8. WHERE the operating system reports a preference for reduced motion, THE Renderer SHALL stop the jitter of the glitchy text and shorten the Hint reveal animation.

### Requirement 16: Fairness

**User Story:** As a Player, I want a guaranteed way to win, so that losing comes from my choices.

#### Acceptance Criteria

1. THE Game_Rules SHALL allow a Player who ignores every Hint, or who never accepts help, to reach the Exit_Ending by answering with True_Answers.
2. THE Game_Rules SHALL move the Player only through the Player's own answers.

### Requirement 17: Game_Rules testable properties

**User Story:** As a developer, I want the rules as a pure deterministic module, so that property-based tests prove them.

#### Acceptance Criteria

1. THE Game_Rules SHALL use no DOM, timers or audio, SHALL take time and random values as inputs, and SHALL not read a clock.
2. FOR ALL action sequences, THE Game_Rules SHALL keep the step within 0 to 13, and a step of 13 or more SHALL end the game.
3. FOR ALL action sequences, THE Game_Rules SHALL keep Drift within 0 to 3, and Drift of 3 SHALL end the game.
4. FOR ALL states, a True_Answer on a normal Riddle SHALL move the Player forward by exactly 1 step, and a True_Answer on a Hard_Riddle SHALL move the Player forward by exactly 3 steps, and each True_Answer SHALL reduce Drift by min(Drift, 2) and brighten the Gate_Light by the same number of levels.
5. FOR ALL states, a Decoy_Answer SHALL move the Player back by the same Step_Value as the forward move of that Riddle, and SHALL change no other state except the Gate_Warning record when the Gate rule applies and Ghost_Influence when the Decoy_Answer is a Followed_Hint that was a Bad_Hint.
6. FOR ALL states, a Wrong_Answer or timeout SHALL increase Drift by exactly 1 and the Gate_Light by exactly 1 level and SHALL leave the step unchanged.
7. FOR ALL action sequences, THE Gate_Light level SHALL equal Drift, SHALL rise only on a Wrong_Answer or timeout, SHALL fall only on a True_Answer, and SHALL not change on a Decoy_Answer.
8. FOR ALL Stake values from 1 to 5, the Riddle_Queue SHALL contain exactly Stake Hard_Riddles, each worth 3 steps, and every other Riddle SHALL be worth 1 step.
9. FOR ALL action sequences, a Decoy_Answer that would reach step 0 or below on the First_Riddle SHALL return the Player to step 1 and record the Gate_Warning, and a Decoy_Answer that would reach step 0 or below on any later Riddle SHALL produce the Swap_Ending.
10. FOR ALL action sequences, exactly one ending SHALL occur per playthrough, and no action SHALL be accepted after it.
11. FOR ALL action sequences, Ghost_Influence SHALL be monotonic and SHALL rise only on a Followed_Hint that was a Bad_Hint.
12. FOR ALL action sequences, the number of Help_Offers SHALL be at most 1.
13. FOR ALL action sequences, THE Guide SHALL not modify any Riddle.
14. FOR ALL strings, Normalization SHALL be case, space and leading-article insensitive and idempotent.
15. FOR ALL states with Assist_Mode on, THE Game_Rules SHALL never produce a timeout, and FOR ALL states with Assist_Mode off, a timeout SHALL be a Wrong_Answer.
16. FOR ALL Seeds and Stakes, a player who always answers with the True_Answer SHALL reach the Exit_Ending.
17. FOR ALL equal state, action and Seed triples, THE Game_Rules SHALL return equal results.
18. FOR ALL Riddles in the riddle bank, the True_Answer and Decoy_Answer SHALL differ after Normalization.
19. FOR ALL action sequences, the Drift_Side of the first Off_Path_Episode SHALL be up, the Drift_Side SHALL stay constant while Drift is greater than 0, and the Drift_Side of each later Off_Path_Episode SHALL be the opposite of the previous one.
20. FOR ALL Drift values, THE Fog opacity SHALL be non-decreasing in Drift, and FOR ALL action sequences the Haze SHALL be non-decreasing and SHALL change only when Ghost_Influence changes.
21. FOR ALL states, the Fog and Haze values computed from Drift and Ghost_Influence SHALL not depend on the Drift_Side.

### Requirement 18: Demo_Shortcut

**User Story:** As a judge or developer, I want a hidden shortcut to key states, so that the demo shows everything quickly.

#### Acceptance Criteria

1. THE Game SHALL provide a hidden Demo_Shortcut that is not shown in the normal interface.
2. WHEN the Demo_Shortcut is used, THE Game SHALL jump to the closed-gate choices, a high-Drift state, or any of the three endings.
3. WHEN the Demo_Shortcut jumps to a state, THE Game_Rules SHALL produce a state that satisfies all invariants in Requirement 17.

### Requirement 19: Kiro usage traceability

**User Story:** As a hackathon entrant, I want evidence of how Kiro was used, so that judges can verify it.

#### Acceptance Criteria

1. THE repository SHALL contain the Kiro specs for the Game.
2. THE repository SHALL contain Steering_Files for tone, art direction and horror rules that match this design.
3. THE repository SHALL contain Kiro hooks that run the tests.
4. THE repository SHALL contain property-based tests for the properties in Requirement 17.
5. THE repository SHALL contain a KIRO_NOTES file describing how Kiro was used.

### Requirement 20: Submission deliverables

**User Story:** As a hackathon entrant, I want all deliverables ready, so that the submission is valid.

#### Acceptance Criteria

1. THE Game SHALL be published at a free public static link before 4 December 2026.
2. THE submission SHALL include a demo video within the length limit stated by the hackathon (limit to be confirmed).
3. WHERE a blog post is written, THE blog post SHALL mention the Kiroween Hackathon 2026.
4. WHERE a social post is written, THE social post SHALL start with #KiroweenHackathon26.
5. THE submission SHALL include a disclosure line stating which visual, video and audio assets, if any, were generated or assisted by AI tools.
6. THE repository SHALL contain an ASSET_CREDITS file recording, for every art, video and audio asset, its source, the tool used if any, the license or terms of use, and the date.
7. THE Game SHALL use only assets that the author owns or has permission to use, and SHALL not include assets copied from or derived from copyrighted works.
8. THE repository SHALL keep the original full-size source files of every asset outside the `public/` folder.
9. IF `dist/` contains a `biggerfiles/` folder, the reference image Path_through_dark_forest_with_3c163970_2K.png, an image larger than 1 MB, a video larger than 5 MB or an audio file not declared in `src/audio/audioManifest.ts`, THEN THE Build_Check SHALL fail.

### Requirement 21: Sound

**User Story:** As a Player, I want sound that reacts to my answers, so that the world feels alive.

#### Acceptance Criteria

1. WHEN the Player submits a Wrong_Answer or the Answer_Timer expires, THE Audio_Engine SHALL play a crow sound.
2. WHEN the Player submits a True_Answer, THE Audio_Engine SHALL play a fire-crackling sound whose loudness grows as the Player's step approaches 13.
3. THE Audio_Engine SHALL synthesize the crow, the fire crackle, the heartbeat, the Rustling_Sound and the ending cues with Web Audio.
4. WHERE the author supplies an audio file for the crow, the fire crackle or the Rustling_Sound, THE Audio_Engine SHALL play that file instead of the synthesized sound.
5. IF an author-supplied audio file for a cue fails to load, THEN THE Audio_Engine SHALL fall back to the synthesized sound.
6. WHEN the Sibling asks "Done yet?" in the Pulled_Ending, THE Audio_Engine SHALL play the Rustling_Sound.
7. WHILE the Sound_Toggle is on and no ending has begun, THE Audio_Engine SHALL loop the Ambient_Sound at the volume `AMBIENT_VOLUME`, starting when the Sound_Toggle is turned on.
8. WHEN an ending begins, THE Audio_Engine SHALL stop the Ambient_Sound.
9. WHEN a new playthrough begins while the Sound_Toggle is on, THE Audio_Engine SHALL resume the Ambient_Sound.
10. WHILE the Sound_Toggle is on, Ghost_Influence is above 0 and no ending has begun, THE Audio_Engine SHALL play a heartbeat whose tempo rises with Ghost_Influence.
11. THE Game SHALL show no on-screen caption for any sound cue.

### Requirement 22: Keeper line presentation

**User Story:** As a Player, I want the Keeper's words to look different at the gate and on the path, so that the gate feels like a ritual and the path stays clear to walk.

#### Acceptance Criteria

1. WHILE the greeting, the Stake question, the help question or the "Are you sure?" confirmation is shown, THE Renderer SHALL centre the Keeper_Box on the mini Scroll texture.
2. WHEN a Keeper or Guide line is shown during the path (a taunt, "You have been favoured.", "Don't come back here." or "Don't worry about that."), THE Renderer SHALL show it at the top centre of the screen as plain light text with a dark text shadow and no Scroll texture.
3. WHILE a Help_Offer is pending, THE Renderer SHALL show the Help_Offer question and its controls at the top centre of the screen in the same plain style.
4. THE Renderer SHALL show each line break in a Keeper line as a line break.
5. THE Renderer SHALL order the Help_Offer controls and the "Are you sure?" controls with the No control first and the Yes control second.
6. THE Renderer SHALL order the help question controls with the help control first and the alone control second.

### Requirement 23: Answer messages

**User Story:** As a Player, I want a short message after each answer, so that I understand what my answer did.

#### Acceptance Criteria

1. WHEN a True_Answer resolves and the playthrough has not ended, THE Game SHALL float the Answer_Message "Take a step forward." near the bottom of the screen for 2500 ms.
2. WHEN a Wrong_Answer or a timeout resolves and the playthrough has not ended, THE Game SHALL float the Answer_Message "You are veering off the path. Find your way back." near the bottom of the screen for 2500 ms.
3. WHEN a Decoy_Answer resolves and the playthrough has not ended, THE Game SHALL float the Answer_Message "Be careful which voice you listen to. Only one answer is true." near the bottom of the screen for 2500 ms.
4. WHEN an answer ends the playthrough, THE Game SHALL show no Answer_Message for that answer.

## Non-Functional Notes

### Art and audio the author supplies

Until the art arrives, the Renderer uses placeholders. The author supplies:

- Backdrop_Image: `public/backdrop_img.webp`, static image of the path, including the glowing portal (there is no separate portal image), full frame, without the player figure (based on Path_through_dark_forest_with_3c163970_2K.png)
- Gate_Opening_Video: `public/gate_opening.mp4`, muted
- Gate_Reversed_Video: `public/Gate_closing_swinging.mp4`, separate from the Gate_Opening_Video, muted
- Hands_Video: `public/hands_reaching_forpath.mp4`, muted, played in the Pulled_Ending
- Basement_Image: `public/basement.webp`
- Closed_Gate_Image: `public/closed_gate_frontview.webp`
- Scroll texture, also used by the Keeper_Box on the closed-gate screens: `public/open_scroll.webp`
- Token: `public/hooded_player.webp` with a real alpha channel
- Fog: `public/fog_overlay.webp`
- Ambient_Sound: `public/audio/night_ambience.mp3`
- Optional, not yet supplied: stone-rimmed frame `public/keeper_frame.webp`
- Optional, not yet supplied: audio files `public/audio/crow.mp3`, `public/audio/fire_crackle.mp3` and `public/audio/rustling.mp3` that replace the synthesized cues

### Design-phase tunables

- Stone_Position coordinates for steps 0 to 13
- Vertical Token offset for each Drift level and Drift_Side direction
- Blur_Limit (1.5px) and the Portal_Overlay region and opacity for each Gate_Light level
- Fog opacity for each Drift level, and the Haze scale and cap for Ghost_Influence
- Hint timing and etching animation length
- Riddle bank size (at least enough for 13 turns in the longest playthrough)
- Riddle_Queue order, including where the Hard_Riddles fall
- Ambient_Sound volume (0.25)
- Answer_Message duration (2500 ms)

## Assumptions and open question

Assumption:

- The Player's voice lines are on-screen text with sound cues, not recorded voice.

Open question:

- The demo video length limit is to be confirmed.
