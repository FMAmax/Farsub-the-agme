import Phaser from 'phaser';
import type { DialogueLine } from '../story/dialogue';

const CHAR_MS = 32;
const W = 440;
const H = 72;

/**
 * Top-of-screen dialogue panel: speaker name, portrait, typewriter text.
 * SPACE / ENTER / Z: finish the line, then advance. ESC: skip the whole conversation.
 */
export class DialogueBox {
  private root: Phaser.GameObjects.Container;
  private frame: Phaser.GameObjects.Rectangle;
  private portrait: Phaser.GameObjects.Image;
  private portraitFrame: Phaser.GameObjects.Rectangle;
  private nameText: Phaser.GameObjects.Text;
  private bodyText: Phaser.GameObjects.Text;
  private prompt: Phaser.GameObjects.Text;

  private lines: DialogueLine[] = [];
  private index = 0;
  private full = '';
  private shown = 0;
  private typing?: Phaser.Time.TimerEvent;
  private waiting?: Phaser.Time.TimerEvent;
  /** True during a line's dramatic pause (input is ignored). */
  private pausing = false;
  private resolve?: () => void;
  private onCue?: (cue: string) => void;

  constructor(private scene: Phaser.Scene) {
    const x = (scene.scale.width - W) / 2;
    // top of the screen, so the ground (hero, enemies, bosses rising) stays visible
    const y = 6;
    const bg = scene.add.rectangle(x, y, W, H, 0x07050d, 0.92).setOrigin(0);
    this.frame = scene.add.rectangle(x, y, W, H).setOrigin(0).setStrokeStyle(1, 0x5b2a73);
    this.portraitFrame = scene.add.rectangle(x + 6, y + 4, 64, 64, 0x0b0710).setOrigin(0).setStrokeStyle(1, 0x5b2a73);
    this.portrait = scene.add.image(x + 6, y + 4, '__DEFAULT').setOrigin(0);
    const font = { fontFamily: 'monospace', resolution: 4 } as const;
    this.nameText = scene.add.text(x + 80, y + 7, '', { ...font, fontSize: '9px', color: '#ff8fb1' });
    this.bodyText = scene.add.text(x + 80, y + 21, '', {
      ...font,
      fontSize: '9px',
      color: '#e7defa',
      wordWrap: { width: W - 92 },
      lineSpacing: 3,
    });
    this.prompt = scene.add.text(x + W - 8, y + H - 6, '▼', { ...font, fontSize: '8px', color: '#b03aff' }).setOrigin(1);
    this.root = scene.add
      .container(0, 0, [bg, this.frame, this.portraitFrame, this.portrait, this.nameText, this.bodyText, this.prompt])
      .setDepth(100)
      .setVisible(false);

    scene.tweens.add({ targets: this.prompt, alpha: 0.2, duration: 400, yoyo: true, repeat: -1 });

    const kb = scene.input.keyboard!;
    for (const k of ['keydown-SPACE', 'keydown-ENTER', 'keydown-Z']) kb.on(k, () => this.advance());
    kb.on('keydown-ESC', () => this.skipAll());
  }

  get isOpen(): boolean {
    return this.root.visible;
  }

  /** Play a conversation. Resolves when the last line is dismissed (or skipped). */
  play(lines: DialogueLine[], onCue?: (cue: string) => void): Promise<void> {
    this.lines = lines;
    this.index = 0;
    this.onCue = onCue;
    this.root.setVisible(true).setAlpha(0);
    this.scene.tweens.add({ targets: this.root, alpha: 1, duration: 200 });
    return new Promise((res) => {
      this.resolve = res;
      this.startLine();
    });
  }

  private startLine(): void {
    const line = this.lines[this.index];
    const begin = () => {
      this.pausing = false;
      const accent = line.accent ?? 0x3fe0c5;
      const css = '#' + accent.toString(16).padStart(6, '0');
      this.nameText.setText(line.speaker).setColor(css);
      this.frame.setStrokeStyle(1, accent, 0.8);
      this.portraitFrame.setStrokeStyle(1, accent, 0.8);
      const fx = this.portraitFrame.x;
      const fy = this.portraitFrame.y;
      if (line.portrait) {
        this.portrait.setTexture(line.portrait.key, line.portrait.frame ?? 0).setVisible(true);
        // centre smaller portraits (48px Hollows) inside the 64px frame
        this.portrait.setPosition(fx + (64 - this.portrait.width) / 2, fy + (64 - this.portrait.height) / 2);
        this.portraitFrame.setVisible(true);
      } else {
        this.portrait.setVisible(false);
        this.portraitFrame.setVisible(false);
      }
      // narration (no portrait) uses the full width of the box
      const textX = line.portrait ? fx + 74 : fx + 6;
      this.nameText.setX(textX);
      this.bodyText.setX(textX).setWordWrapWidth(line.portrait ? W - 92 : W - 24);
      if (!line.speaker) this.bodyText.setY(fy + 10);
      else this.bodyText.setY(fy + 17);
      this.full = line.text;
      this.shown = 0;
      this.bodyText.setText('');
      this.prompt.setVisible(false);
      if (line.cue) this.onCue?.(line.cue);
      this.typing?.remove(false);
      this.typing = this.scene.time.addEvent({
        delay: CHAR_MS,
        repeat: this.full.length - 1,
        callback: () => {
          this.shown++;
          this.bodyText.setText(this.full.slice(0, this.shown));
          if (this.shown >= this.full.length) this.prompt.setVisible(true);
        },
      });
    };
    if (line.pauseBeforeMs) {
      // dramatic pause: clear the text and wait
      this.bodyText.setText('');
      this.prompt.setVisible(false);
      this.pausing = true;
      this.waiting = this.scene.time.delayedCall(line.pauseBeforeMs, begin);
    } else {
      begin();
    }
  }

  private advance(): void {
    if (!this.isOpen || this.pausing) return;
    if (this.shown < this.full.length) {
      // finish the current line instantly
      this.typing?.remove(false);
      this.shown = this.full.length;
      this.bodyText.setText(this.full);
      this.prompt.setVisible(true);
      return;
    }
    this.index++;
    if (this.index >= this.lines.length) this.close();
    else this.startLine();
  }

  private skipAll(): void {
    if (!this.isOpen) return;
    // still fire cues we skipped so the cutscene stays consistent
    for (let i = this.index + 1; i < this.lines.length; i++) {
      const cue = this.lines[i].cue;
      if (cue) this.onCue?.(cue);
    }
    this.close();
  }

  private close(): void {
    this.typing?.remove(false);
    this.waiting?.remove(false);
    this.waiting = undefined;
    this.pausing = false;
    this.root.setVisible(false);
    const r = this.resolve;
    this.resolve = undefined;
    r?.();
  }
}
