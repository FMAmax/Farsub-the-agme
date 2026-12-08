/** A line of dialogue. Keep story text here, not inside scenes. */
export interface DialogueLine {
  speaker: string;
  text: string;
  /** Portrait texture key and frame (frame 1 of vael_portrait = eyes flared). */
  portrait?: { key: string; frame?: number };
  /** Accent colour for the name and frame. */
  accent?: number;
  /** Extra pause before this line, for dramatic timing (ms). */
  pauseBeforeMs?: number;
  /** Cue name the cutscene can react to when this line starts. */
  cue?: string;
}

const VAEL_ACCENT = 0xff2e6e;

export const VAEL_ARRIVAL: DialogueLine[] = [
  {
    speaker: 'VAEL',
    text: 'You fought to rewrite this world’s fate.',
    portrait: { key: 'vael_portrait', frame: 0 },
    accent: VAEL_ACCENT,
  },
  {
    speaker: 'VAEL',
    text: 'Yet every path you chose led you here... to me.',
    portrait: { key: 'vael_portrait', frame: 0 },
    accent: VAEL_ACCENT,
    pauseBeforeMs: 500,
  },
  {
    speaker: 'VAEL',
    text: 'Rise, my Hollows.',
    portrait: { key: 'vael_portrait', frame: 1 },
    accent: VAEL_ACCENT,
    cue: 'summon',
  },
  {
    speaker: 'VAEL',
    text: 'Let this wanderer fall... and be forgotten.',
    portrait: { key: 'vael_portrait', frame: 1 },
    accent: VAEL_ACCENT,
    pauseBeforeMs: 900,
  },
];
