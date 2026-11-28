# Horror Rules

These rules keep the horror fair. The pure Game_Rules module in `src/rules/` enforces them, and property tests check them.

## The turn

- Each turn the Player types an answer to a Riddle within 60 seconds. Assist_Mode turns the timer off and no timeout is ever recorded.
- A True_Answer moves the Player forward by the Step_Value, reduces Drift by min(Drift, 2) and brightens the Gate_Light by the same number of levels.
- A Decoy_Answer moves the Player back by the same Step_Value. It changes no Drift, Gate_Light or Drift-based Fog. It changes only the step, the Gate_Warning record when the Gate rule applies, and Ghost_Influence when the answer follows a Bad_Hint.
- A Wrong_Answer or a timeout raises Drift by 1 and dims the Gate_Light by one level. The step does not change.
- The Gate_Light level always equals Drift (0 to 3). It is shown by the Portal_Overlay over the Backdrop_Image.
- When Drift reaches 3 the Player is pulled in at once (Pulled_Ending). It takes priority over everything else that turn.
- Reaching or passing step 13 is the Exit_Ending.
- After every answer that does not end the game, an Answer_Message floats near the bottom for 2500 ms. It only describes the result and changes no state.

## The Gate rule

- When a Decoy_Answer would take the Player to step 0 or below on the First_Riddle, the Keeper says "Don't come back here.", the Player returns to step 1 and the Gate_Warning is recorded. No video plays.
- When a Decoy_Answer would take the Player to step 0 or below on any later Riddle, the Gate_Reversed_Video plays and the playthrough ends at once with the Swap_Ending.

## Steps and the Stake

- The path has 13 steps. The Player starts on step 1.
- The Stake (1 to 5) is the number of Hard_Riddles in the queue. The Player is never told this.
- The Step_Value is fixed: 3 for a Hard_Riddle and 1 for every other Riddle. There is no random Step_Value. It is never shown as a number.
- A True_Answer on a Hard_Riddle makes the Keeper say "You have been favoured."

## Drift_Side

- Drift moves the Token vertically off its stone. The side is `up` (toward the back of the forest) or `down` (toward the foreground).
- An Off_Path_Episode starts when Drift rises from 0 to 1 and ends when Drift returns to 0. The first episode of a playthrough uses `up`. Each later episode uses the opposite of the previous one. The side stays the same while Drift is above 0.
- The side changes only the Token offset. Fog and Haze do not depend on it.

## Fog and Haze

- Fog opacity is set by Drift and never decreases as Drift rises.
- Haze is a thin addition to the Fog set by Ghost_Influence. It never decreases and changes only when Ghost_Influence changes.

## Fairness

- Every riddle is solvable from its own text with no hint. A riddle has exactly two established answers: the true one and the decoy.
- A Player who answers every riddle with the true answer reaches the Exit_Ending. So does a Player who ignores every hint or never accepts help.
- About 40% of hints are bad. A bad hint steers toward the decoy and is checkable against the riddle text. Good and bad hints look and animate identically.
- Ghost_Influence rises only when the Player's next answer matches the answer a Bad_Hint steered toward, and never falls. A rise raises the Haze and brings the line "Don't worry about that."
- The Guide only speaks. It never changes a riddle, the path, the timer or any game state. Hints and taunts alter no state.
- The Guide makes at most 1 Help_Offer per playthrough, counted when made, on the Alone path after a Wrong_Answer. After that it only taunts.

## Structure

- The Guide path gives a hint on each riddle. The Alone path gives taunts and no hints.
- Each playthrough ends with exactly one ending (Exit, Swap or Pulled), and no action is accepted after it except starting a new playthrough. A new playthrough resets all state, including Drift_Side.

## Safety

- No more than 2 flashes in any one-second window and no saturated red in any flashing or fading effect.
- The Blur_Limit is 1.5 px. No blur in the Game exceeds it.
- The riddle text and the timer stay readable at every Drift and Haze level.
- Sound is off until the Player turns on the Sound_Toggle, and turning it off silences all sound.
