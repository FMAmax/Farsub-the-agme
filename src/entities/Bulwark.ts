import Phaser from 'phaser';
import { BULWARK, FX, type BossPhaseTuning } from '../config/tuning';
import { GameEvents } from '../events';
import type { Hero } from './Hero';

type State =
  | 'intro'
  | 'idle'
  | 'chargeTelegraph'
  | 'charge'
  | 'stunned'
  | 'slamTelegraph'
  | 'slam'
  | 'recover'
  | 'defeated';

/**
 * THE BULWARK (true name KAEL) — Level 2 boss.
 *
 * Loop: pause → pick an attack → TELEGRAPH (readable warning) → ATTACK → recover.
 *  - Shield Charge: shakes + flashes red, then dashes. Hitting a wall STUNS him.
 *  - Ground Slam:   raises his shield, slams, and sends shockwaves both ways along the floor.
 * He can only be damaged by stomping on him while he is stunned.
 * Below 50% HP he enters phase 2: shorter warnings, faster attacks, shorter stun.
 */
export class Bulwark extends Phaser.Physics.Arcade.Sprite {
  hp: number = BULWARK.maxHp;
  state: State = 'intro';
  private stateTimer?: Phaser.Time.TimerEvent;
  private hitInvulnUntil = 0;
  private dizzy?: Phaser.GameObjects.Container;
  private dizzyTweens: Phaser.Tweens.Tween[] = [];
  private shakeTween?: Phaser.Tweens.Tween;
  private nextAttackHint: 'charge' | 'slam' = 'charge';

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private hero: Hero,
    private shockwaves: Phaser.Physics.Arcade.Group,
  ) {
    super(scene, x, y, 'bulwark_idle', 0);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(34, 48).setOffset(15, 14);
    // Not "immovable": Arcade skips collisions between two immovable bodies,
    // which would drop him through the static floor. pushable=false is enough.
    body.pushable = false;
    this.setDepth(8);
    this.play('bulwark_idle');

    this.on(Phaser.Animations.Events.ANIMATION_UPDATE, this.onAnimFrame, this);
  }

  get arcadeBody(): Phaser.Physics.Arcade.Body {
    return this.body as Phaser.Physics.Arcade.Body;
  }

  get tuning(): BossPhaseTuning {
    return this.hp / BULWARK.maxHp <= BULWARK.phase2At ? BULWARK.phase2 : BULWARK.phase1;
  }

  get isStunned(): boolean {
    return this.state === 'stunned';
  }

  /** True when touching him should hurt the hero. */
  get dealsContactDamage(): boolean {
    return this.state !== 'stunned' && this.state !== 'defeated' && this.state !== 'intro';
  }

  begin(): void {
    this.scene.game.events.emit(GameEvents.BossShow, BULWARK.name, this.hp, BULWARK.maxHp);
    this.toIdle();
  }

  preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    if (this.dizzy) this.dizzy.setPosition(this.x, this.y - 30);

    if (this.state === 'charge') {
      const b = this.arcadeBody;
      if (b.blocked.left || b.blocked.right) this.crashIntoWall();
    }
  }

  // ---------- state machine ----------

  private setStateAfter(ms: number, fn: () => void): void {
    this.stateTimer?.remove(false);
    this.stateTimer = this.scene.time.delayedCall(ms, fn);
  }

  private faceHero(): number {
    const dir = this.hero.x < this.x ? -1 : 1;
    this.setFlipX(dir < 0);
    return dir;
  }

  private toIdle(): void {
    if (this.state === 'defeated') return;
    this.state = 'idle';
    this.clearTint();
    this.arcadeBody.setVelocityX(0);
    this.play('bulwark_idle', true);
    this.faceHero();
    this.setStateAfter(this.tuning.idlePauseMs, () => this.chooseAttack());
  }

  private chooseAttack(): void {
    if (this.hero.dead) {
      this.play('bulwark_idle', true);
      return;
    }
    const far = Math.abs(this.hero.x - this.x) > BULWARK.farDistance;
    const chance = far ? BULWARK.chargeChanceFar : BULWARK.chargeChanceNear;
    let pick: 'charge' | 'slam' = Math.random() < chance ? 'charge' : 'slam';
    // never repeat the same attack three times in a row feeling: alternate hint
    if (pick === this.nextAttackHint && Math.random() < 0.35) pick = pick === 'charge' ? 'slam' : 'charge';
    this.nextAttackHint = pick;
    if (pick === 'charge') this.startChargeTelegraph();
    else this.startSlamTelegraph();
  }

  private startChargeTelegraph(): void {
    this.state = 'chargeTelegraph';
    const dir = this.faceHero();
    this.play('bulwark_move', true);
    this.anims.timeScale = 0.4;
    // warning: red flash pulse + feet scraping (shake) + dust kicked backwards
    this.setTint(0xff6a8a);
    // wobble with rotation (render-only, does not fight the physics body)
    this.shakeTween = this.scene.tweens.add({
      targets: this,
      angle: { from: -2, to: 2 },
      duration: 50,
      yoyo: true,
      repeat: -1,
    });
    this.kickDust(-dir, 6);
    this.setStateAfter(this.tuning.chargeTelegraphMs, () => this.startCharge(dir));
  }

  private startCharge(dir: number): void {
    this.shakeTween?.stop();
    this.setAngle(0);
    this.state = 'charge';
    this.clearTint();
    this.anims.timeScale = 1.8;
    this.arcadeBody.setVelocityX(dir * this.tuning.chargeSpeed);
    // safety: never charge forever
    this.setStateAfter(3000, () => this.state === 'charge' && this.crashIntoWall());
  }

  private crashIntoWall(): void {
    this.anims.timeScale = 1;
    this.arcadeBody.setVelocityX(0);
    this.state = 'stunned';
    this.scene.cameras.main.shake(FX.shakeCrash.ms, FX.shakeCrash.intensity);
    this.kickDust(this.flipX ? 1 : -1, 10);
    this.anims.stop();
    this.setTexture('bulwark_defeat', 1); // slumped pose = open to attack
    this.showDizzy(true);
    this.setStateAfter(this.tuning.stunMs, () => this.recoverFromStun());
  }

  private recoverFromStun(): void {
    this.showDizzy(false);
    this.state = 'recover';
    this.play('bulwark_idle', true);
    this.setStateAfter(250, () => this.toIdle());
  }

  private startSlamTelegraph(): void {
    this.state = 'slamTelegraph';
    this.faceHero();
    this.play('bulwark_telegraph', true);
    // hold the raised-shield pose a little, with a violet glow building
    this.setTint(0xd9a8ff);
    this.setStateAfter(this.tuning.slamTelegraphMs, () => {
      this.state = 'slam';
      this.clearTint();
      this.play('bulwark_attack', true);
      this.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
        if (this.state === 'slam') {
          this.state = 'recover';
          this.setStateAfter(350, () => this.toIdle());
        }
      });
    });
  }

  /** Slam impact lands on frame 2 of bulwark_attack (handoff notes). */
  private onAnimFrame(anim: Phaser.Animations.Animation, frame: Phaser.Animations.AnimationFrame): void {
    if (anim.key === 'bulwark_attack' && Number(frame.textureFrame) === 2 && this.state === 'slam') {
      this.spawnShockwaves();
    }
  }

  private spawnShockwaves(): void {
    this.scene.cameras.main.shake(FX.shakeSlam.ms, FX.shakeSlam.intensity);
    const groundY = this.arcadeBody.bottom;
    for (const dir of [-1, 1]) {
      const w = this.shockwaves.get(this.x + dir * 22, groundY - 9, 'shockwave') as Phaser.Physics.Arcade.Sprite | null;
      if (!w) continue;
      w.setActive(true).setVisible(true).setDepth(9).setFlipX(dir < 0);
      const wb = w.body as Phaser.Physics.Arcade.Body;
      wb.enable = true;
      wb.setAllowGravity(false);
      wb.setSize(10, 14).setOffset(2, 4);
      wb.reset(this.x + dir * 22, groundY - 9);
      wb.setVelocityX(dir * this.tuning.shockwaveSpeed);
    }
    this.kickDust(-1, 5);
    this.kickDust(1, 5);
  }

  // ---------- damage ----------

  /** Called when the hero lands on top of him. Returns true if it dealt damage. */
  stompedBy(hero: Hero): boolean {
    const now = this.scene.time.now;
    if (this.state !== 'stunned' || now < this.hitInvulnUntil) return false;
    this.hitInvulnUntil = now + BULWARK.hitInvulnMs;
    this.hp -= 1;
    this.scene.game.events.emit(GameEvents.BossHp, this.hp, BULWARK.maxHp);
    this.spawnImpact(hero.x, this.arcadeBody.top);
    this.setTintFill(0xffffff);
    this.scene.time.delayedCall(80, () => this.state !== 'defeated' && this.clearTint());

    if (this.hp <= 0) {
      this.defeat();
    } else if (this.hp / BULWARK.maxHp <= BULWARK.phase2At && this.hp + 1 > BULWARK.maxHp * BULWARK.phase2At) {
      // just entered phase 2: get up angry
      this.scene.game.events.emit(GameEvents.Banner, 'The Bulwark’s shield cracks!');
      this.recoverFromStun();
    }
    return true;
  }

  private defeat(): void {
    this.state = 'defeated';
    this.stateTimer?.remove(false);
    this.showDizzy(false);
    this.arcadeBody.setVelocityX(0);
    this.clearTint();
    this.play('bulwark_defeat', true);
    this.scene.cameras.main.shake(300, 0.01);
    this.scene.game.events.emit(GameEvents.BossDefeated, BULWARK.name);
  }

  // ---------- effects ----------

  private spawnImpact(x: number, y: number): void {
    const fx = this.scene.add.sprite(x, y, 'fx_impact').setDepth(20).setTint(0xe7c8ff);
    fx.play('fx_impact');
    fx.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => fx.destroy());
    // the manifest marks fx_impact as looping; stop after one cycle
    this.scene.time.delayedCall(450, () => fx.active && fx.destroy());
  }

  private kickDust(dir: number, count: number): void {
    const y = this.arcadeBody.bottom - 2;
    for (let i = 0; i < count; i++) {
      const p = this.scene.add
        .image(this.x + dir * Phaser.Math.Between(4, 16), y, 'pixel')
        .setTint(Phaser.Utils.Array.GetRandom([0x6b6475, 0x4d4470, 0x8a7fb0]))
        .setDepth(9);
      this.scene.tweens.add({
        targets: p,
        x: p.x + dir * Phaser.Math.Between(10, 30),
        y: y - Phaser.Math.Between(4, 16),
        alpha: 0,
        duration: Phaser.Math.Between(300, 550),
        onComplete: () => p.destroy(),
      });
    }
  }

  private showDizzy(on: boolean): void {
    this.dizzyTweens.forEach((t) => t.remove());
    this.dizzyTweens = [];
    this.dizzy?.destroy();
    this.dizzy = undefined;
    if (!on) return;
    const c = this.scene.add.container(this.x, this.y - 30).setDepth(21);
    for (let i = 0; i < 3; i++) {
      const s = this.scene.add.image(0, 0, 'pixel').setTint(0xf2c14e).setScale(1.5);
      c.add(s);
      const phase = (i / 3) * Math.PI * 2;
      const tw = this.scene.tweens.addCounter({
        from: 0,
        to: Math.PI * 2,
        duration: 700,
        repeat: -1,
        onUpdate: (t) => {
          const a = (t.getValue() ?? 0) + phase;
          s.setPosition(Math.cos(a) * 10, Math.sin(a) * 3);
        },
      });
      this.dizzyTweens.push(tw);
    }
    this.dizzy = c;
  }

  destroy(fromScene?: boolean): void {
    this.showDizzy(false);
    this.stateTimer?.remove(false);
    super.destroy(fromScene);
  }
}
