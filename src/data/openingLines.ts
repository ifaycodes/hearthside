// Opening (attic): 9 spoken lines between the Player and the Sibling, then a quiet tail.
// Neither speaker is named. Text boxes only, no recorded audio.
export type OpeningSpeaker = 'player' | 'sibling' | 'narration';

export interface OpeningLine {
  speaker: OpeningSpeaker;
  text: string;
}

export const OPENING_SCRIPT: OpeningLine[] = [
  { speaker: 'sibling', text: 'Look what I found under the quilt.' },
  { speaker: 'player', text: 'Hearthside Hollow. Is that a game?' },
  { speaker: 'sibling', text: 'A path game. You answer riddles and walk to the gate.' },
  { speaker: 'player', text: 'We are only two. Is that enough?' },
  { speaker: 'sibling', text: 'The box says single players can play. One is enough.' },
  { speaker: 'player', text: 'You always say that when you want me to go first.' },
  { speaker: 'sibling', text: 'Maybe. Go on. The rain will keep us here anyway.' },
  { speaker: 'player', text: 'Fine. Open it.' },
  { speaker: 'sibling', text: 'Hold on, someone is calling me. I will be right back.' },
  { speaker: 'narration', text: 'The stairs creak. The rain goes on. The lamp hums.' },
];
