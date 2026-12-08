import Phaser from 'phaser';
import { MANIFEST_KEY, createSpriteAnims, queueSprites, type SpriteEntry } from '../assets/manifest';
import { createPlaceholderTextures } from '../assets/placeholders';

/** Loads the sprite manifest, then every sprite it lists. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  preload(): void {
    this.load.json(MANIFEST_KEY, 'assets/sprites/manifest.json');
  }

  create(): void {
    this.scene.start('preload');
  }
}

export class PreloadScene extends Phaser.Scene {
  private entries: SpriteEntry[] = [];

  constructor() {
    super('preload');
  }

  preload(): void {
    const { width, height } = this.scale;
    const bar = this.add.rectangle(width / 2 - 80, height / 2, 0, 4, 0x3fe0c5).setOrigin(0, 0.5);
    this.add.rectangle(width / 2, height / 2, 162, 6).setStrokeStyle(1, 0x5b2a73);
    this.load.on('progress', (v: number) => bar.setSize(160 * v, 4));
    this.entries = queueSprites(this);
  }

  create(): void {
    createSpriteAnims(this, this.entries);
    createPlaceholderTextures(this);
    this.scene.start('level');
  }
}
