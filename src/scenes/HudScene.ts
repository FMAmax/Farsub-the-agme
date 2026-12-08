import Phaser from 'phaser';
import { GameEvents } from '../events';
import { HERO } from '../config/tuning';
import { DialogueBox } from '../ui/DialogueBox';
import { ALL_HOLLOWS, Karma } from '../systems/Karma';

const FONT = { fontFamily: 'monospace', fontSize: '8px', color: '#e7defa', resolution: 4 };

/** Overlay UI: hero hearts, boss health bar, banners. Listens to game events only. */
export class HudScene extends Phaser.Scene {
  private hearts: Phaser.GameObjects.Rectangle[] = [];
  private heartFrames: Phaser.GameObjects.Rectangle[] = [];
  private spiritSlots: Phaser.GameObjects.Rectangle[] = [];
  private bossGroup!: Phaser.GameObjects.Container;
  private bossFill!: Phaser.GameObjects.Rectangle;
  private bossName!: Phaser.GameObjects.Text;
  private banner!: Phaser.GameObjects.Text;
  private readonly bossBarW = 200;
  dialogue!: DialogueBox;

  constructor() {
    super('hud');
  }

  create(): void {
    const { width } = this.scale;

    this.setHearts(HERO.maxHp, HERO.maxHp);

    // three spirit slots: one per Hollow. Teal = freed, red-violet = consumed, dim = not yet met.
    ALL_HOLLOWS.forEach((_, i) => {
      const slot = this.add.rectangle(14 + i * 12, 26, 6, 6, 0x1a1428).setStrokeStyle(1, 0x4d4470).setAngle(45);
      this.spiritSlots.push(slot);
    });
    this.refreshSpirits();

    this.bossName = this.add.text(width / 2, 248, '', { ...FONT, color: '#ff8fb1' }).setOrigin(0.5, 1);
    const frame = this.add.rectangle(width / 2, 254, this.bossBarW + 4, 8, 0x0b0710).setStrokeStyle(1, 0x5b2a73);
    this.bossFill = this.add.rectangle(width / 2 - this.bossBarW / 2, 254, this.bossBarW, 4, 0xff2e6e).setOrigin(0, 0.5);
    this.bossGroup = this.add.container(0, 0, [frame, this.bossFill, this.bossName]).setVisible(false);

    this.banner = this.add
      .text(width / 2, 70, '', { ...FONT, fontSize: '12px', color: '#f2c14e', align: 'center' })
      .setOrigin(0.5)
      .setAlpha(0);

    this.add.text(width - 6, 6, 'A/D move  SPACE jump  R checkpoint', { ...FONT, color: '#6d6390' }).setOrigin(1, 0);

    this.dialogue = new DialogueBox(this);

    const ev = this.game.events;
    const on = (name: string, fn: (...args: never[]) => void) => {
      ev.on(name, fn, this);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => ev.off(name, fn, this));
    };
    on(GameEvents.HeroHp, (hp: number, max: number) => this.setHearts(hp, max));
    on(GameEvents.KarmaChanged, () => this.refreshSpirits());
    on(GameEvents.BossShow, (name: string, hp: number, max: number) => {
      this.bossName.setText(name);
      this.bossGroup.setVisible(true);
      this.setBoss(hp, max);
    });
    on(GameEvents.BossHp, (hp: number, max: number) => this.setBoss(hp, max));
    on(GameEvents.Banner, (text: string) => this.showBanner(text));
    on(GameEvents.BossDefeated, () => this.bossGroup.setVisible(false));
  }

  reset(): void {
    this.refreshSpirits();
    this.bossGroup?.setVisible(false);
    this.banner?.setAlpha(0);
  }

  /** Draw `max` heart slots, the first `hp` of them filled. Rebuilds when max changes. */
  private setHearts(hp: number, max: number): void {
    if (this.hearts.length !== max) {
      [...this.hearts, ...this.heartFrames].forEach((o) => o.destroy());
      this.hearts = [];
      this.heartFrames = [];
      for (let i = 0; i < max; i++) {
        // hearts beyond the base 5 are Kael's Ward: gold-framed
        const ward = i >= HERO.maxHp;
        this.heartFrames.push(this.add.rectangle(10 + i * 11, 10, 9, 8, ward ? 0x6b5420 : 0x0b0710).setOrigin(0));
        this.hearts.push(this.add.rectangle(11 + i * 11, 11, 7, 6, 0x3fe0c5).setOrigin(0));
      }
    }
    this.hearts.forEach((h, i) => h.setFillStyle(i < hp ? (i >= HERO.maxHp ? 0xf2c14e : 0x3fe0c5) : 0x2a1638));
  }

  private refreshSpirits(): void {
    ALL_HOLLOWS.forEach((id, i) => {
      const fate = Karma.fateOf(id);
      const slot = this.spiritSlots[i];
      if (!slot) return;
      if (fate === 'freed') slot.setFillStyle(0x3fe0c5).setStrokeStyle(1, 0xf2c14e);
      else if (fate === 'consumed') slot.setFillStyle(0xff2e6e).setStrokeStyle(1, 0x5b2a73);
      else slot.setFillStyle(0x1a1428).setStrokeStyle(1, 0x4d4470);
    });
  }

  private setBoss(hp: number, max: number): void {
    this.tweens.add({ targets: this.bossFill, width: (this.bossBarW * Math.max(0, hp)) / max, duration: 200 });
  }

  showBanner(text: string, holdMs = 1600): void {
    this.tweens.killTweensOf(this.banner);
    this.banner.setText(text).setAlpha(0);
    this.tweens.add({ targets: this.banner, alpha: 1, duration: 200, hold: holdMs, yoyo: true });
  }
}
