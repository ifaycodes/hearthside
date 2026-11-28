// Optional author-supplied audio files. Each cue is synthesized by default.
// Name a file here and the Audio_Engine plays it instead, through an
// HTMLAudioElement (no fetch). If the file errors, the synthesized cue plays
// (Req 21.4, 21.5). Files live under public/audio/. Leave a cue out to keep
// the synthesized sound.

export type FileCueName = 'crow' | 'fireCrackle' | 'rustling';

export const AUDIO_MANIFEST: Readonly<Partial<Record<FileCueName, string>>> = {
  // crow: 'audio/crow.mp3',
  // fireCrackle: 'audio/fire_crackle.mp3',
  // rustling: 'audio/rustling.mp3',
};

export const AMBIENT_FILE = 'audio/night_ambience.mp3';
export const AMBIENT_VOLUME = 0.25;