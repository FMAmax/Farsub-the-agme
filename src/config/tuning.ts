// Every gameplay number lives here so it can be tuned without touching logic.

export const VIEW = {
  width: 480,
  height: 270,
  gravity: 900,
} as const;

export const PALETTE = {
  void: 0x0b0710,
  corrupt: 0xb03aff,
  eyeRed: 0xff2e6e,
  spiritTeal: 0x3fe0c5,
  spiritGold: 0xf2c14e,
} as const;

export const HERO = {
  maxHp: 5,
  runSpeed: 130,
  groundAccel: 1100,
  groundDecel: 1500,
  airAccel: 800,
  jumpVelocity: -310,
  /** Releasing jump early multiplies upward speed by this (variable jump height). */
  jumpCut: 0.45,
  coyoteMs: 90,
  jumpBufferMs: 110,
  maxFallSpeed: 420,
  invulnMs: 1000,
  knockbackX: 170,
  knockbackY: -190,
  stompBounce: -280,
  clangBounce: -220,
  // Antigravity boots (Level 2 upgrade)
  doubleJumpVelocity: -285,
  /** After a double jump, gravity is scaled down for this long: the floaty feel. */
  floatMs: 650,
  floatGravityScale: 0.4,
  pitDamage: 1,
  respawnDelayMs: 1300,
} as const;

export const ENEMIES = {
  husk: {
    patrolSpeed: 35,
    lungeSpeed: 125,
    senseRange: 120,
    senseHeight: 28,
    lungeMs: 850,
    cooldownMs: 1300,
  },
  wisp: {
    bobAmplitude: 8,
    bobPeriodMs: 1600,
    patrolRange: 36,
    patrolPeriodMs: 4200,
    chaseSpeed: 48,
    senseRange: 110,
    /** Stops chasing when this far from where it started. */
    leashRange: 140,
  },
  contactDamage: 1,
} as const;

export const WORLD = {
  tremorMinMs: 9000,
  tremorMaxMs: 15000,
  tremorShake: { ms: 650, intensity: 0.0035 },
  crumbleShakeMs: 450,
  crumbleRespawnMs: 3200,
  /** How dark the sky overlay gets by the end of the level (0–1). */
  maxDarkness: 0.35,
} as const;

export interface BossPhaseTuning {
  idlePauseMs: number;
  chargeTelegraphMs: number;
  chargeSpeed: number;
  stunMs: number;
  slamTelegraphMs: number;
  shockwaveSpeed: number;
}

export const BULWARK = {
  name: 'THE BULWARK',
  maxHp: 6,
  /** Phase 2 starts when HP fraction drops to or below this. */
  phase2At: 0.5,
  contactDamage: 1,
  shockwaveDamage: 1,
  hitInvulnMs: 450,
  /** Chance to pick the charge when the hero is far away (else slam). */
  chargeChanceFar: 0.75,
  chargeChanceNear: 0.3,
  farDistance: 140,
  phase1: {
    idlePauseMs: 900,
    chargeTelegraphMs: 750,
    chargeSpeed: 250,
    stunMs: 1900,
    slamTelegraphMs: 700,
    shockwaveSpeed: 165,
  } satisfies BossPhaseTuning,
  phase2: {
    idlePauseMs: 550,
    chargeTelegraphMs: 520,
    chargeSpeed: 320,
    stunMs: 1350,
    slamTelegraphMs: 480,
    shockwaveSpeed: 215,
  } satisfies BossPhaseTuning,
} as const;

export const FX = {
  dustCount: 40,
  shakeCrash: { ms: 220, intensity: 0.012 },
  shakeSlam: { ms: 180, intensity: 0.008 },
} as const;

export const KARMA = {
  /** Kael freed: extra max hearts. */
  kaelWardHearts: 1,
  /** Kael consumed: Dread Guard absorbs one hit this often. */
  dreadGuardCooldownMs: 10000,
} as const;
