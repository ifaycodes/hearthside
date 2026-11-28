// Cues: plays a synthesized audio cue when sound is on. Holds no game rules.
// The shell calls `play(name)` from game events. Audio failures never block
// the visuals. Sounds have no on-screen caption.
import type { CueName, CueOptions } from '../audio/engine';

export interface CueAudio {
  isEnabled(): boolean;
  playCue(name: CueName, options?: CueOptions): void;
}

export interface CuesView {
  /**
   * Plays the cue if sound is on.
   * `options.step` (the new step) sets the fireCrackle loudness.
   */
  play(name: CueName, options?: CueOptions): void;
  destroy(): void;
}

export function createCues(audio: CueAudio | null): CuesView {
  function soundOn(): boolean {
    try {
      return audio !== null && audio.isEnabled();
    } catch {
      return false;
    }
  }

  return {
    play(name, options) {
      if (soundOn()) {
        try {
          audio?.playCue(name, options);
        } catch {
          // A failed cue never blocks the visual flow.
        }
      }
    },
    destroy() {},
  };
}
