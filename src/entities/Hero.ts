import Phaser from 'phaser';
import { HERO, KARMA, VIEW } from '../config/tuning';
import { Karma } from '../systems/Karma';
import { GameEvents } from '../events';

export interface HeroKeys {
  left: Phaser.Input.Keyboard.Key[];
  right: Phaser.Input.Keyboard.Key[];
  jump: Phaser.Input.Keyboard.Key[];
}

/**
 * The player character. Handles running with acceleration, variable-height
 * jumps, coyote time (jump shortly after leaving a ledge), jump buffering
 * (press jump shortly before landing), the antigravity-boots double jump,
 * damage, knockback and invulnerability.
 */
export class Hero extends Phaser.Physics.Arcade.Sprite {
  /** Max hearts: base + Kael's Ward if Kael was freed. */
  maxHp: number = HERO.maxHp;
  hp: number = HERO.maxHp;
  /** Kael consumed: one hit every few seconds is absorbed. */
  dreadGuard = false;
  private guardReadyAt = 0;
  dead = false;
  /** Cutscenes set this to freeze player input. */
  controlsLocked = false;
  hasBoots = false;

  private keys: HeroKeys;
  private lastGroundedAt = 0;
  private lastJumpPressAt = -Infinity;
  private invulnUntil = 0;
  private stunnedUntil = 0;
  /** True once the current rise has been cut (so we only cut once per jump). */
  private jumpCutDone = true;
  private usedDoubleJump = false;
  private floatUntil = 0;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'hero', 0);
    this.applyKarma(true);
    scene.add.existing(this);
    scene.physics.add.existing(this);

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(12, 26).setOffset(10, 4);
    body.setMaxVelocityY(HERO.maxFallSpeed);
    body.setCollideWorldBounds(true);
    this.setDepth(10);

    const kb = scene.input.keyboard!;
    const K = Phaser.Input.Keyboard.KeyCodes;
    this.keys = {
      left: [kb.addKey(K.LEFT), kb.addKey(K.A)],
      right: [kb.addKey(K.RIGHT), kb.addKey(K.D)],
      jump: [kb.addKey(K.SPACE), kb.addKey(K.W), kb.addKey(K.UP), kb.addKey(K.Z)],
    };
  }

  get arcadeBody(): Phaser.Physics.Arcade.Body {
    return this.body as Phaser.Physics.Arcade.Body;
  }

  get isInvulnerable(): boolean {
    return this.scene.time.now < this.invulnUntil;
  }

  get onGround(): boolean {
    const b = this.arcadeBody;
    return b.blocked.down || b.touching.down;
  }

  update(time: number, delta: number): void {
    if (this.dead) return;
    const body = this.arcadeBody;
    const dt = delta / 1000;
    const onGround = this.onGround;
    if (onGround) {
      this.lastGroundedAt = time;
      this.usedDoubleJump = false;
      this.floatUntil = 0;
    }

    const held = (ks: Phaser.Input.Keyboard.Key[]) => !this.controlsLocked && ks.some((k) => k.isDown);
    const jumpPressed = this.keys.jump.some((k) => Phaser.Input.Keyboard.JustDown(k)) && !this.controlsLocked;
    const canAct = time >= this.stunnedUntil && !this.controlsLocked;

    // --- horizontal movement ---
    const dir = canAct ? (held(this.keys.right) ? 1 : 0) - (held(this.keys.left) ? 1 : 0) : 0;
    const vx = body.velocity.x;
    if (dir !== 0) {
      const accel = onGround ? HERO.groundAccel : HERO.airAccel;
      body.setVelocityX(Phaser.Math.Clamp(vx + dir * accel * dt, -HERO.runSpeed, HERO.runSpeed));
      this.setFlipX(dir < 0);
    } else if (onGround && time >= this.stunnedUntil) {
      const drop = HERO.groundDecel * dt;
      body.setVelocityX(Math.abs(vx) <= drop ? 0 : vx - Math.sign(vx) * drop);
    }

    // --- jumping: ground jump (with coyote time + buffer), then boots double jump ---
    if (jumpPressed) this.lastJumpPressAt = time;
    const canCoyote = time - this.lastGroundedAt <= HERO.coyoteMs;
    const buffered = time - this.lastJumpPressAt <= HERO.jumpBufferMs;
    if (canAct && buffered && canCoyote) {
      body.setVelocityY(HERO.jumpVelocity);
      this.lastJumpPressAt = -Infinity;
      this.lastGroundedAt = -Infinity;
      this.jumpCutDone = false;
    } else if (canAct && jumpPressed && !onGround && !canCoyote && this.hasBoots && !this.usedDoubleJump) {
      this.doubleJump(time);
    }

    // variable jump: releasing jump while rising cuts the rise once
    if (!this.jumpCutDone && !held(this.keys.jump) && body.velocity.y < 0) {
      body.setVelocityY(body.velocity.y * HERO.jumpCut);
      this.jumpCutDone = true;
    }

    // antigravity float: lighter gravity for a moment after the double jump
    const floating = time < this.floatUntil && !onGround;
    body.setGravityY(floating ? -VIEW.gravity * (1 - HERO.floatGravityScale) : 0);
    if (floating && Math.random() < 0.5) this.bootTrail();

    // --- animation ---
    if (time < this.stunnedUntil) this.anims.play('hero_hurt', true);
    else if (!onGround) this.anims.play(body.velocity.y < 0 ? 'hero_jump' : 'hero_fall', true);
    else if (Math.abs(body.velocity.x) > 10) this.anims.play('hero_run', true);
    else this.anims.play('hero_idle', true);

    // blink while invulnerable
    this.setAlpha(this.isInvulnerable && Math.floor(time / 70) % 2 === 0 ? 0.35 : 1);
  }

  private doubleJump(time: number): void {
    this.arcadeBody.setVelocityY(HERO.doubleJumpVelocity);
    this.usedDoubleJump = true;
    this.floatUntil = time + HERO.floatMs;
    this.jumpCutDone = false;
    // a ring of teal sparks pushed down from the boots
    for (let i = 0; i < 10; i++) {
      const a = Phaser.Math.DegToRad(30 + (i / 9) * 120); // downward fan
      const p = this.scene.add
        .image(this.x, this.y + 12, 'pixel')
        .setTint(i % 3 === 0 ? 0xf2c14e : 0x3fe0c5)
        .setDepth(9);
      this.scene.tweens.add({
        targets: p,
        x: p.x + Math.cos(a) * 18,
        y: p.y + Math.sin(a) * 12,
        alpha: 0,
        duration: 320,
        onComplete: () => p.destroy(),
      });
    }
  }

  private bootTrail(): void {
    const p = this.scene.add
      .image(this.x + Phaser.Math.Between(-3, 3), this.y + 13, 'pixel')
      .setTint(0x3fe0c5)
      .setAlpha(0.8)
      .setScale(0.5)
      .setDepth(9);
    this.scene.tweens.add({ targets: p, y: p.y + 10, alpha: 0, duration: 280, onComplete: () => p.destroy() });
  }

  /** Bounce off something below (enemy head, boss helmet). */
  bounce(velocityY: number): void {
    this.arcadeBody.setVelocityY(velocityY);
    this.usedDoubleJump = false; // stomping refreshes the double jump
  }

  /**
   * Read rewards from karma. On spawn (`fill`) hearts start full; after a choice
   * mid-level, a new max heart arrives filled.
   */
  applyKarma(fill = false): void {
    const newMax = HERO.maxHp + (Karma.fateOf('kael') === 'freed' ? KARMA.kaelWardHearts : 0);
    const gained = newMax - this.maxHp;
    this.maxHp = newMax;
    this.hp = fill ? newMax : Math.min(newMax, this.hp + Math.max(0, gained));
    this.dreadGuard = Karma.fateOf('kael') === 'consumed';
    if (this.scene) this.scene.game.events.emit(GameEvents.HeroHp, this.hp, this.maxHp);
  }

  hurt(amount: number, fromX: number): void {
    // no damage while a cutscene holds the controls
    if (this.dead || this.isInvulnerable || this.controlsLocked) return;
    const now = this.scene.time.now;
    if (this.dreadGuard && now >= this.guardReadyAt) {
      // DREAD GUARD: the hit glances off a shell of borrowed armour
      this.guardReadyAt = now + KARMA.dreadGuardCooldownMs;
      amount = Math.max(0, amount - 1);
      this.guardFlash();
    }
    this.hp = Math.max(0, this.hp - amount);
    this.invulnUntil = now + HERO.invulnMs;
    this.stunnedUntil = now + 250;
    this.floatUntil = 0;
    const away = this.x < fromX ? -1 : 1;
    this.arcadeBody.setVelocity(away * HERO.knockbackX, HERO.knockbackY);
    this.scene.cameras.main.shake(120, 0.006);
    this.scene.game.events.emit(GameEvents.HeroHp, this.hp, this.maxHp);
    if (this.hp <= 0) this.die();
  }

  private guardFlash(): void {
    const ring = this.scene.add.circle(this.x, this.y, 12).setStrokeStyle(2, 0xb03aff).setDepth(11);
    this.scene.tweens.add({ targets: ring, scale: 1.8, alpha: 0, duration: 350, onComplete: () => ring.destroy() });
    this.setTintFill(0xb03aff);
    this.scene.time.delayedCall(90, () => this.clearTint());
  }

  /** Dread Guard ready to absorb the next hit (for the HUD). */
  get guardReady(): boolean {
    return this.dreadGuard && this.scene.time.now >= this.guardReadyAt;
  }

  /** Fell into a pit: lose a heart and reappear at (x, y) if still alive. */
  fellIntoPit(x: number, y: number): void {
    if (this.dead) return;
    this.hp = Math.max(0, this.hp - HERO.pitDamage);
    this.scene.game.events.emit(GameEvents.HeroHp, this.hp, this.maxHp);
    if (this.hp <= 0) {
      this.die();
      return;
    }
    this.arcadeBody.reset(x, y);
    this.invulnUntil = this.scene.time.now + HERO.invulnMs;
    this.scene.cameras.main.flash(150, 40, 10, 60);
  }

  private die(): void {
    this.dead = true;
    this.arcadeBody.setVelocity(0, -200);
    this.arcadeBody.setGravityY(0);
    this.arcadeBody.checkCollision.none = true;
    this.arcadeBody.setCollideWorldBounds(false);
    this.anims.play('hero_hurt', true);
    this.setAlpha(1);
    this.scene.tweens.add({ targets: this, angle: -90, duration: 500 });
    this.scene.game.events.emit(GameEvents.HeroDied);
  }
}
