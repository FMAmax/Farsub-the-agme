import type { HollowId } from '../systems/Karma';
import type { DialogueLine } from './dialogue';

/** Everything the karma choice needs to know about one Hollow. */
export interface HollowInfo {
  id: HollowId;
  /** The true name the player spells to free them. */
  trueName: string;
  /** The name as Vael left it: the same letters, scrambled. */
  scrambled: string;
  bossTitle: string;
  formerTitle: string;
  portraitHollow: string;
  portraitFallen: string;
  /** Sprite strips for the freed spirit. */
  spiritAppear: string;
  spiritIdle: string;
  freedGift: string;
  consumedPower: string;
  consumedDesc: string;
  freedLines: DialogueLine[];
  consumedLines: DialogueLine[];
}

const GOLD = 0xf2c14e;
const DARK = 0xb03aff;

export const HOLLOWS: Record<HollowId, HollowInfo> = {
  kael: {
    id: 'kael',
    trueName: 'KAEL',
    scrambled: 'LEKA',
    bossTitle: 'THE BULWARK',
    formerTitle: 'Kael of the Bright Wall',
    portraitHollow: 'kael_portrait_hollow',
    portraitFallen: 'kael_portrait_fallen',
    spiritAppear: 'kael_spirit_appear',
    spiritIdle: 'kael_spirit_idle',
    freedGift: 'KAEL’S WARD: +1 max heart',
    consumedPower: 'DREAD GUARD',
    consumedDesc: 'the first hit every 10 seconds is absorbed',
    freedLines: [
      {
        speaker: 'KAEL',
        text: '...Kael. My name. I had forgotten the sound of it.',
        portrait: { key: 'kael_portrait_fallen' },
        accent: GOLD,
      },
      {
        speaker: 'KAEL',
        text: 'He holds the others the same way. Find them. Free us all, and we will answer.',
        portrait: { key: 'kael_portrait_fallen' },
        accent: GOLD,
        pauseBeforeMs: 400,
      },
    ],
    consumedLines: [
      {
        speaker: '',
        text: 'The Bulwark’s strength pours into you. Somewhere, a name is lost forever.',
        accent: DARK,
      },
    ],
  },
  // Filled in when Levels 3 and 4 are built.
  ysolde: placeholder('ysolde', 'YSOLDE', 'DOLSEY', 'THE DROWNED CHOIR', 'Ysolde the Tidesinger'),
  rho: placeholder('rho', 'RHO', 'OHR', 'THE UNSEEN', 'Rho Quickstep'),
};

function placeholder(id: HollowId, trueName: string, scrambled: string, bossTitle: string, formerTitle: string): HollowInfo {
  return {
    id,
    trueName,
    scrambled,
    bossTitle,
    formerTitle,
    portraitHollow: `${id}_portrait_hollow`,
    portraitFallen: `${id}_portrait_fallen`,
    spiritAppear: `${id}_spirit_appear`,
    spiritIdle: `${id}_spirit_idle`,
    freedGift: '',
    consumedPower: '',
    consumedDesc: '',
    freedLines: [],
    consumedLines: [],
  };
}
