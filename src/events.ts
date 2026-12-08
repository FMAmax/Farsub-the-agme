/** Names of game-wide events (emitted on `game.events`) so scenes stay decoupled. */
export const GameEvents = {
  HeroHp: 'hero-hp',
  HeroDied: 'hero-died',
  BossShow: 'boss-show',
  BossHp: 'boss-hp',
  BossDefeated: 'boss-defeated',
  Banner: 'banner',
  /** (hollowId, fate) after the Free / Consume choice. */
  KarmaChosen: 'karma-chosen',
  /** Karma state changed: HUD redraws its spirit slots. */
  KarmaChanged: 'karma-changed',
} as const;
