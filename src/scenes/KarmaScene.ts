import Phaser from 'phaser';
import { GameEvents } from '../events';
import { HOLLOWS, type HollowInfo } from '../story/hollows';
import { Karma, type HollowId } from '../systems/Karma';

export interface KarmaSceneData {
  hollow: HollowId;
}

type Phase = 'choose' | 'spell' | 'resolving';

const FONT = { fontFamily: 'monospace', resolution: 4 } as const;
const TEAL = 0x3fe0c5;
const GOLD = 0xf2c14e;
const RED = 0xff2e6e;
const VIOLET = 0xb03aff;
const PANEL_W = 380;
const PANEL_H = 176;
const TILE_W = 20;
const TILE_H = 24;
const TILE_GAP = 6;

/**
 * The FREE / CONSUME choice shown after a Hollow is defeated.
 *
 * FREE    → spell the true name from the scrambled letters (type or click them).
 *           Wrong letters just shake; there is no way to fail.
 * CONSUME → the letters burn away into red-violet wisps.
 *
 * Emits GameEvents.KarmaChosen(hollowId, fate) and closes itself.
 */
export class KarmaScene extends Phaser.Scene {
  private info!: HollowInfo;
  private phase: Phase = 'choose';
  private selected = 0; // 0 = FREE, 1 = CONSUME

  private px = 0;
  private py = 0;
  private portrait!: Phaser.GameObjects.Image;
  private headline!: Phaser.GameObjects.Text;
  private body!: Phaser.GameObjects.Text;
  private footer!: Phaser.GameObjects.Text;
  private tiles: { box: Phaser.GameObjects.Rectangle; label: Phaser.GameObjects.Text; letter: string; used: boolean }[] = [];
  private slots: Phaser.GameObjects.Rectangle[] = [];
  private buttons: { box: Phaser.GameObjects.Rectangle; label: Phaser.GameObjects.Text; sub: Phaser.GameObjects.Text }[] = [];
  private progress = 0;
  private inputReadyAt = 0;

  constructor() {
    super('karma');
  }

  init(data: KarmaSceneData): void {
    this.info = HOLLOWS[data.hollow];
    this.phase = 'choose';
    this.selected = 0;
    this.tiles = [];
    this.slots = [];
    this.buttons = [];
    this.progress = 0;
  }

  create(): void {
    const { width, height } = this.scale;
    this.px = (width - PANEL_W) / 2;
    this.py = (height - PANEL_H) / 2 - 6;
    const { px, py, info } = this;

    this.add.rectangle(0, 0, width, height, 0x05030a, 0.72).setOrigin(0);
    this.add.rectangle(px, py, PANEL_W, PANEL_H, 0x07050d, 0.96).setOrigin(0).setStrokeStyle(1, 0x5b2a73);

    // portrait, drawn at 2x (48px art -> 96px) for presence
    this.add.rectangle(px + 10, py + 10, 100, 100, 0x0b0710).setOrigin(0).setStrokeStyle(1, 0x5b2a73);
    this.portrait = this.add.image(px + 12, py + 12, info.portraitHollow).setOrigin(0).setScale(2);

    this.headline = this.add.text(px + 122, py + 12, `${info.bossTitle} KNEELS`, { ...FONT, fontSize: '10px', color: '#f2c14e' });
    this.body = this.add.text(px + 122, py + 28, 'Vael tore the name from this hero\nand wrote it into his Codex.', {
      ...FONT,
      fontSize: '8px',
      color: '#c9bde8',
      lineSpacing: 3,
    });

    this.buildLetters();
    this.buildButtons();

    this.footer = this.add
      .text(width / 2, py + PANEL_H - 10, '← → choose   ENTER confirm', { ...FONT, fontSize: '8px', color: '#6d6390' })
      .setOrigin(0.5);

    // fade in; ignore input briefly so a held key can't pick for the player
    this.cameras.main.fadeIn(250, 5, 3, 10);
    this.inputReadyAt = this.time.now + 600;

    const kb = this.input.keyboard!;
    kb.on('keydown', (e: KeyboardEvent) => this.onKey(e));
  }

  // ---------------------------------------------------------------------

  private buildLetters(): void {
    const { px, py, info } = this;
    const n = info.scrambled.length;
    const rowW = n * TILE_W + (n - 1) * TILE_GAP;
    const x0 = px + 122 + (PANEL_W - 132 - rowW) / 2;

    // scrambled tiles (top row) and empty slots (bottom row)
    for (let i = 0; i < n; i++) {
      const x = x0 + i * (TILE_W + TILE_GAP);
      const box = this.add.rectangle(x, py + 58, TILE_W, TILE_H, 0x1a0c26).setOrigin(0).setStrokeStyle(1, VIOLET);
      const letter = info.scrambled[i];
      const label = this.add
        .text(x + TILE_W / 2, py + 58 + TILE_H / 2, letter, { ...FONT, fontSize: '12px', color: '#e7c8ff' })
        .setOrigin(0.5);
      box.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.phase === 'spell' && this.tryLetter(letter));
      this.tiles.push({ box, label, letter, used: false });
      this.tweens.add({ targets: label, alpha: 0.55, duration: 600 + i * 90, yoyo: true, repeat: -1 });

      // underline where the letter lands (tiles drop 30px when placed)
      const slot = this.add.rectangle(x, py + 58 + 30 + TILE_H + 2, TILE_W, 2, 0x4d4470).setOrigin(0, 0);
      slot.setVisible(false);
      this.slots.push(slot);
    }
  }

  private buildButtons(): void {
    const { px, py, info } = this;
    const defs = [
      { label: 'FREE', sub: 'speak the true name', color: TEAL },
      { label: 'CONSUME', sub: 'take the power', color: RED },
    ];
    defs.forEach((d, i) => {
      const x = px + 122 + i * 126;
      const y = py + 112;
      const box = this.add.rectangle(x, y, 116, 34, 0x0b0710).setOrigin(0).setStrokeStyle(1, d.color, 0.5);
      const label = this.add.text(x + 58, y + 10, d.label, { ...FONT, fontSize: '10px', color: '#' + d.color.toString(16) }).setOrigin(0.5);
      const sub = this.add.text(x + 58, y + 24, d.sub, { ...FONT, fontSize: '7px', color: '#8f84b5' }).setOrigin(0.5);
      box.setInteractive({ useHandCursor: true });
      box.on('pointerover', () => this.phase === 'choose' && this.select(i));
      box.on('pointerdown', () => {
        if (this.phase !== 'choose' || this.time.now < this.inputReadyAt) return;
        this.select(i);
        this.confirm();
      });
      this.buttons.push({ box, label, sub });
    });
    // what each path gives, so the choice is informed
    this.buttons[0].sub.setText('speak the true name');
    this.buttons[1].sub.setText(`gain ${info.consumedPower}`);
    this.select(0);
  }

  private select(i: number): void {
    this.selected = i;
    this.buttons.forEach((b, j) => {
      const color = j === 0 ? TEAL : RED;
      b.box.setFillStyle(j === i ? (j === 0 ? 0x0c2a28 : 0x2a0c18) : 0x0b0710);
      b.box.setStrokeStyle(1, color, j === i ? 1 : 0.4);
      b.label.setAlpha(j === i ? 1 : 0.55);
    });
    const warn =
      i === 1
        ? 'His name will be lost forever.\nThe Fallen will not answer a thief.'
        : 'Vael tore the name from this hero\nand wrote it into his Codex.';
    this.body.setText(warn).setColor(i === 1 ? '#ff8fb1' : '#c9bde8');
  }

  private onKey(e: KeyboardEvent): void {
    // ignore held keys (a jump still held from the fight) and the first moment after opening
    if (e.repeat || this.time.now < this.inputReadyAt) return;
    if (this.phase === 'choose') {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') this.select(0);
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') this.select(1);
      else if (e.key === 'Enter' || e.key === ' ') this.confirm();
      return;
    }
    if (this.phase === 'spell') {
      if (e.key === 'Escape') {
        this.backToChoose();
        return;
      }
      if (/^[a-zA-Z]$/.test(e.key)) this.tryLetter(e.key.toUpperCase());
    }
  }

  private confirm(): void {
    if (this.selected === 0) this.startSpelling();
    else void this.consume();
  }

  // ---------------------------------------------------------------------
  // FREE: spell the name

  private startSpelling(): void {
    this.phase = 'spell';
    this.buttons.forEach((b) => {
      b.box.setVisible(false);
      b.label.setVisible(false);
      b.sub.setVisible(false);
    });
    this.slots.forEach((s) => s.setVisible(true));
    this.headline.setText('SPEAK THE TRUE NAME').setColor('#3fe0c5');
    this.body.setText(`Once he was ${this.info.formerTitle}.\nType his name, or click the letters.`).setColor('#c9bde8');
    this.footer.setText('type the letters in order   ESC back');
  }

  private backToChoose(): void {
    if (this.progress > 0) return; // once you start speaking the name, you finish it
    this.phase = 'choose';
    this.slots.forEach((s) => s.setVisible(false));
    this.buttons.forEach((b) => {
      b.box.setVisible(true);
      b.label.setVisible(true);
      b.sub.setVisible(true);
    });
    this.headline.setText(`${this.info.bossTitle} KNEELS`).setColor('#f2c14e');
    this.footer.setText('← → choose   ENTER confirm');
    this.select(0);
  }

  private tryLetter(letter: string): void {
    const want = this.info.trueName[this.progress];
    const tile = this.tiles.find((t) => !t.used && t.letter === letter);
    if (letter !== want || !tile) {
      // gentle "no": the unused letters shiver
      for (const t of this.tiles.filter((t) => !t.used)) {
        this.tweens.add({ targets: [t.box, t.label], x: '+=2', duration: 40, yoyo: true, repeat: 2 });
      }
      this.cameras.main.shake(80, 0.002);
      return;
    }
    tile.used = true;
    this.tweens.killTweensOf(tile.label);
    tile.label.setAlpha(1);
    const slot = this.slots[this.progress];
    const dx = slot.x - tile.box.x;
    tile.box.setStrokeStyle(1, TEAL).setFillStyle(0x0c2a28);
    tile.label.setColor('#3fe0c5');
    this.tweens.add({ targets: [tile.box, tile.label], x: `+=${dx}`, y: '+=30', duration: 220, ease: 'Back.easeOut' });
    this.progress++;
    if (this.progress >= this.info.trueName.length) void this.free();
  }

  private async free(): Promise<void> {
    this.phase = 'resolving';
    Karma.choose(this.info.id, 'freed');
    await this.delay(350);
    // the name glows gold, the portrait returns to the hero he was
    this.tiles.forEach((t) => {
      t.box.setStrokeStyle(1, GOLD);
      t.label.setColor('#f2c14e');
    });
    this.cameras.main.flash(300, 242, 193, 78);
    this.portrait.setTexture(this.info.portraitFallen);
    this.headline.setText(`${this.info.trueName} IS FREE`).setColor('#f2c14e');
    this.body.setText(this.info.freedGift).setColor('#3fe0c5');
    this.footer.setText('');
    this.spawnWisps('fx_spirit_wisp', -1);
    await this.delay(1500);
    this.finish('freed');
  }

  // ---------------------------------------------------------------------
  // CONSUME: burn the name

  private async consume(): Promise<void> {
    this.phase = 'resolving';
    Karma.choose(this.info.id, 'consumed');
    this.buttons.forEach((b) => {
      b.box.setVisible(false);
      b.label.setVisible(false);
      b.sub.setVisible(false);
    });
    this.footer.setText('');
    this.tiles.forEach((t, i) => {
      this.tweens.killTweensOf(t.label);
      t.box.setStrokeStyle(1, RED).setFillStyle(0x2a0c18);
      t.label.setColor('#ff2e6e').setAlpha(1);
      this.tweens.add({ targets: [t.box, t.label], y: '-=18', alpha: 0, delay: 120 * i, duration: 600, ease: 'Quad.easeIn' });
    });
    this.cameras.main.shake(400, 0.006);
    this.portrait.setTint(0x6a2a4a);
    this.spawnWisps('fx_dark_wisp', 1);
    await this.delay(700);
    this.headline.setText(`${this.info.consumedPower} IS YOURS`).setColor('#ff2e6e');
    this.body.setText(this.info.consumedDesc).setColor('#ff8fb1');
    await this.delay(1500);
    this.finish('consumed');
  }

  // ---------------------------------------------------------------------

  /** Wisps drift up (freed, dir -1) or down toward the hero (consumed, dir 1). */
  private spawnWisps(key: string, dir: number): void {
    const cx = this.px + 60;
    const cy = this.py + 60;
    for (let i = 0; i < 6; i++) {
      const w = this.add.sprite(cx + Phaser.Math.Between(-30, 30), cy + Phaser.Math.Between(-20, 20), key).play(key);
      this.tweens.add({
        targets: w,
        y: w.y + dir * Phaser.Math.Between(60, 110),
        x: w.x + Phaser.Math.Between(-20, 20),
        alpha: 0,
        delay: i * 90,
        duration: 1100,
        onComplete: () => w.destroy(),
      });
    }
  }

  private delay(ms: number): Promise<void> {
    return new Promise((r) => this.time.delayedCall(ms, r));
  }

  private finish(fate: 'freed' | 'consumed'): void {
    this.cameras.main.fadeOut(250, 5, 3, 10);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.game.events.emit(GameEvents.KarmaChanged);
      this.game.events.emit(GameEvents.KarmaChosen, this.info.id, fate);
      this.scene.stop();
    });
  }
}
