import Phaser from 'phaser';
import { ENEMIES } from '../config/tuning';
import type { Hero } from './Hero';

/** Asks the level whether a world point is inside solid terrain. */
export type SolidQuery = (x: number, y: number) => boolean;

/**
 * Shared enemy behaviour: every enemy can be stomped from above and hurts on
 * side contact. Subclasses implement `tick()` for their movement.
 */
export abstract class Enemy extends Phaser.Physics.Arcade.Sprite {
  dead = false;
  /** Enemies never go right of this x (the boss arena's gate). Set by the level. */
  maxX = Infinity;

  constructor(scene: Phaser.Scene, x: number, y: number, texture: string) {
    super(scene, x, y, texture, 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(7);
  }

  get arcadeBody(): Phaser.Physics.Arcade.Body {
    return this.body as Phaser.Physics.Arcade.Body;
  }

  abstract tick(time: number, hero: Hero): void;

  /** Killed by a stomp: burst into violet motes and disappear. */
  stomp(): void {
    if (this.dead) return;
    this.dead = true;
    this.arcadeBody.enable = false;
    this.anims.stop();
    for (let i = 0; i < 12; i++) {
      const p = this.scene.add
        .image(this.x, this.y + 4, 'pixel')
        .setTint(Phaser.Utils.Array.GetRandom([0xb03aff, 0x5b2a73, 0xff2e6e, 0x2a1638]))
        .setDepth(12);
      const a = Phaser.Math.FloatBetween(0, Math.PI * 2);
      const r = Phaser.Math.Between(8, 22);
      this.scene.tweens.add({
        targets: p,
        x: p.x + Math.cos(a) * r,
        y: p.y + Math.sin(a) * r - 6,
        alpha: 0,
        duration: Phaser.Math.Between(300, 600),
        onComplete: () => p.destroy(),
      });
    }
    this.scene.tweens.add({
      targets: this,
      scaleY: 0.2,
      alpha: 0,
      duration: 180,
      onComplete: () => this.destroy(),
    });
  }
}

/**
 * HUSK — a creature hollowed by Vael's darkness. Patrols, turns at walls and
 * ledge edges, and lunges when the hero is in front of it at the same height.
 * The lunge is telegraphed by its eyes flaring and its head snapping forward.
 */
export class Husk extends Enemy {
  private dir = -1;
  private lungeUntil = 0;
  private nextLungeAt = 0;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private isSolid: SolidQuery,
  ) {
    super(scene, x, y, 'husk');
    this.arcadeBody.setSize(20, 15).setOffset(6, 15);
    this.play('husk_walk');
    this.setFlipX(true);
  }

  tick(time: number, hero: Hero): void {
    if (this.dead) return;
    const T = ENEMIES.husk;
    const b = this.arcadeBody;
    const grounded = b.blocked.down;

    // sense the hero in front of us
    const dx = hero.x - this.x;
    const sameLevel = Math.abs(hero.y - this.y) < T.senseHeight;
    if (!hero.dead && time >= this.nextLungeAt && sameLevel && Math.abs(dx) < T.senseRange && Math.sign(dx) === this.dir) {
      this.lungeUntil = time + T.lungeMs;
      this.nextLungeAt = time + T.lungeMs + T.cooldownMs;
      this.play('husk_lunge', true);
    }
    const lunging = time < this.lungeUntil;
    if (!lunging && this.anims.currentAnim?.key !== 'husk_walk') this.play('husk_walk', true);

    // turn at walls and ledge edges
    if (grounded) {
      const aheadX = this.x + this.dir * 12;
      const hitWall =
        (this.dir < 0 && b.blocked.left) || (this.dir > 0 && (b.blocked.right || this.x + 16 >= this.maxX));
      const noFloor = !this.isSolid(aheadX, b.bottom + 4);
      if (hitWall || noFloor) {
        this.dir *= -1;
        this.lungeUntil = 0;
      }
    }

    b.setVelocityX(this.dir * (lunging ? T.lungeSpeed : T.patrolSpeed));
    this.setFlipX(this.dir < 0);
  }
}

/**
 * SHADE WISP — a floating eye of darkness. Drifts around its home point and
 * slowly chases the hero when close, but never strays too far from home.
 */
export class Wisp extends Enemy {
  private readonly homeX: number;
  private readonly homeY: number;
  private readonly phase = Math.random() * Math.PI * 2;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'wisp');
    this.homeX = x;
    this.homeY = y;
    this.arcadeBody.setAllowGravity(false);
    this.arcadeBody.setSize(10, 10).setOffset(3, 2);
    this.play('wisp_float');
  }

  tick(time: number, hero: Hero): void {
    if (this.dead) return;
    const T = ENEMIES.wisp;
    const b = this.arcadeBody;
    const toHero = Phaser.Math.Distance.Between(this.x, this.y, hero.x, hero.y);
    const fromHome = Phaser.Math.Distance.Between(this.x, this.y, this.homeX, this.homeY);

    if (!hero.dead && toHero < T.senseRange && fromHome < T.leashRange) {
      const a = Phaser.Math.Angle.Between(this.x, this.y, hero.x, hero.y);
      b.setVelocity(Math.cos(a) * T.chaseSpeed, Math.sin(a) * T.chaseSpeed);
    } else {
      const tx = this.homeX + Math.sin(time / T.patrolPeriodMs * Math.PI * 2 + this.phase) * T.patrolRange;
      const ty = this.homeY + Math.sin(time / T.bobPeriodMs * Math.PI * 2 + this.phase) * T.bobAmplitude;
      b.setVelocity((tx - this.x) * 2.5, (ty - this.y) * 2.5);
    }
    // never drift into the boss arena
    if (this.x + 10 >= this.maxX && b.velocity.x > 0) b.setVelocityX(0);
    this.setFlipX(b.velocity.x < 0);
  }
}
