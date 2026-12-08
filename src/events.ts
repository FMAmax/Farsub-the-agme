/** Names of game-wide events (emitted on `game.events`) so scenes stay decoupled. */
export const GameEvents = {
  HeroHp: 'hero-hp',
  HeroDied: 'hero-died',
  BossShow: 'boss-show',
  BossHp: 'boss-hp',
  BossDefeated: 'boss-defeated',
  Banner: 'banner',
} as const;
