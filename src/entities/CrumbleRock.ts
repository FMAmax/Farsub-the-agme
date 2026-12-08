import Phaser from 'phaser';
import { WORLD } from '../config/tuning';

/**
 * One tile of unstable floating rock. Stand on it and it shudders, then falls
 * away; it drifts back into place a few seconds later. Solid from above only.
 */
export class CrumbleRock extends Phaser.Physics.Arcade.Sprite {
  private rockState: 'idle' | 'shaking' | 'fallen' = 'idle';
  private readonly homeX: number;
  private readonly homeY: number;
  private wobble?: Phaser.Tweens.Tween;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'crumble');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.homeX = x;
    this.homeY = y;
    this.setDepth(3);
    const b = this.arcadeBody;
    b.setAllowGravity(false);
    b.setImmovable(true);
    b.setSize(16, 8).setOffset(0, 0);
    b.checkCollision.down = false;
    b.checkCollision.left = false;
    b.checkCollision.right = false;
  }

  get arcadeBody(): Phaser.Physics.Arcade.Body {
    return this.body as Phaser.Physics.Arcade.Body;
  }

  /** Called when the hero is standing on it. */
  trigger(): void {
    if (this.rockState !== 'idle') return;
    this.rockState = 'shaking';
    this.wobble = this.scene.tweens.add({ targets: this, angle: { from: -4, to: 4 }, duration: 45, yoyo: true, repeat: -1 });
    this.scene.time.delayedCall(WORLD.crumbleShakeMs, () => this.fall());
  }

  private fall(): void {
    this.wobble?.stop();
    this.setAngle(0);
    this.rockState = 'fallen';
    const b = this.arcadeBody;
    b.checkCollision.none = true;
    b.setAllowGravity(true);
    b.setImmovable(false);
    this.scene.tweens.add({ targets: this, alpha: 0, delay: 300, duration: 400 });
    this.scene.time.delayedCall(WORLD.crumbleRespawnMs, () => this.restore());
  }

  private restore(): void {
    if (!this.active) return;
    const b = this.arcadeBody;
    b.setAllowGravity(false);
    b.setImmovable(true);
    b.reset(this.homeX, this.homeY);
    b.checkCollision.none = false;
    b.checkCollision.down = false;
    b.checkCollision.left = false;
    b.checkCollision.right = false;
    this.rockState = 'idle';
    this.setAlpha(0);
    this.scene.tweens.add({ targets: this, alpha: 1, duration: 400 });
  }
}
