import Phaser from 'phaser';

/** One entry of public/assets/sprites/manifest.json. */
export interface SpriteEntry {
  file: string;
  frameWidth: number;
  frameHeight: number;
  frames: number;
  frameRate: number;
  loop: boolean;
}

export const MANIFEST_KEY = 'sprite-manifest';
const BASE = 'assets/sprites/';

/** Texture key = file name without ".png" (e.g. "bulwark_idle"). */
export const keyOf = (entry: SpriteEntry): string => entry.file.replace(/\.png$/i, '');

/** Strips that are picked frame-by-frame rather than played as animations. */
const STATIC_SHEETS = /portrait|nullcodex|_copy/;

/** Queue every sprite in the manifest as a spritesheet. Call from preload(). */
export function queueSprites(scene: Phaser.Scene): SpriteEntry[] {
  const entries = scene.cache.json.get(MANIFEST_KEY) as SpriteEntry[] | undefined;
  if (!entries) throw new Error('Sprite manifest missing: load it in BootScene first.');
  for (const e of entries) {
    scene.load.spritesheet(keyOf(e), BASE + e.file, {
      frameWidth: e.frameWidth,
      frameHeight: e.frameHeight,
      endFrame: e.frames - 1,
    });
  }
  return entries;
}

/** Create one animation per animated strip, keyed the same as its texture. */
export function createSpriteAnims(scene: Phaser.Scene, entries: SpriteEntry[]): void {
  for (const e of entries) {
    const key = keyOf(e);
    if (e.frames < 2 || STATIC_SHEETS.test(key) || scene.anims.exists(key)) continue;
    scene.anims.create({
      key,
      frames: scene.anims.generateFrameNumbers(key, { start: 0, end: e.frames - 1 }),
      frameRate: e.frameRate,
      repeat: e.loop ? -1 : 0,
    });
  }
}
