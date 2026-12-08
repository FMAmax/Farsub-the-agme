/**
 * KARMA — what the player chose for each Hollow, saved for the whole run.
 *
 * - A choice is locked once made (replaying a level never lets you re-choose).
 * - `newRun()` forgets everything.
 * - Saved in localStorage when available; the game still works without it
 *   (private windows, blocked storage) and simply forgets on reload.
 */
export type HollowId = 'kael' | 'ysolde' | 'rho';
export type Fate = 'freed' | 'consumed' | null;

export interface KarmaState {
  kael: Fate;
  ysolde: Fate;
  rho: Fate;
  /** Learned in the Hollow Archive; required for the light ending. */
  learnedTheCall: boolean;
}

const STORAGE_KEY = 'decodify.karma.v1';
const HOLLOW_IDS: HollowId[] = ['kael', 'ysolde', 'rho'];

const fresh = (): KarmaState => ({ kael: null, ysolde: null, rho: null, learnedTheCall: false });

function load(): KarmaState {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (!raw) return fresh();
    const parsed = JSON.parse(raw) as Partial<KarmaState>;
    const valid = (f: unknown): Fate => (f === 'freed' || f === 'consumed' ? f : null);
    return {
      kael: valid(parsed.kael),
      ysolde: valid(parsed.ysolde),
      rho: valid(parsed.rho),
      learnedTheCall: parsed.learnedTheCall === true,
    };
  } catch {
    return fresh();
  }
}

function save(state: KarmaState): void {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* storage unavailable: keep in memory only */
  }
}

let state: KarmaState = load();

export const Karma = {
  get state(): Readonly<KarmaState> {
    return state;
  },

  fateOf(id: HollowId): Fate {
    return state[id];
  },

  /** Record a choice. Returns false (and changes nothing) if it was already made. */
  choose(id: HollowId, fate: Exclude<Fate, null>): boolean {
    if (state[id] !== null) return false;
    state = { ...state, [id]: fate };
    save(state);
    return true;
  },

  /** True when every Hollow has been freed: the only way into the Hollow Archive. */
  get allFreed(): boolean {
    return HOLLOW_IDS.every((id) => state[id] === 'freed');
  },

  /** True once any Hollow is consumed: the light ending is lost for this run. */
  get anyConsumed(): boolean {
    return HOLLOW_IDS.some((id) => state[id] === 'consumed');
  },

  learnTheCall(): void {
    state = { ...state, learnedTheCall: true };
    save(state);
  },

  newRun(): void {
    state = fresh();
    save(state);
  },

  /** Test hook: replace the state wholesale (not used by the game itself). */
  _set(next: KarmaState): void {
    state = { ...next };
    save(state);
  },
};

export const ALL_HOLLOWS = HOLLOW_IDS;
