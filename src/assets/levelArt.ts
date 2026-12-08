import Phaser from 'phaser';
import { px } from './draw';

/**
 * Placeholder art for Level 2: terrain tileset, basic enemies, hazards and props.
 * Each texture key can later be replaced by a real PNG with the same key and size.
 */
export function drawLevelArt(scene: Phaser.Scene): void {
  drawTileset(scene);
  drawHusk(scene);
  drawWisp(scene);
  drawSpikes(scene);
  drawBoots(scene);
  drawCheckpoint(scene);
  drawCrumble(scene);
}

/** Tile indices used by the level builder. */
export const TILE = {
  FILL: 0,
  TOP: 1,
  LEDGE: 2,
  FILL_CRACKED: 3,
} as const;

function drawTileset(scene: Phaser.Scene): void {
  const tex = scene.textures.createCanvas('tiles', 64, 16);
  if (!tex) return;
  const ctx = tex.getContext();

  const fill = (ox: number, cracked: boolean) => {
    px(ctx, '#1d1a2b', ox, 0, 16, 16);
    px(ctx, '#2a2540', ox + 1, 1, 7, 6);
    px(ctx, '#2a2540', ox + 9, 1, 6, 6);
    px(ctx, '#262138', ox + 1, 9, 4, 6);
    px(ctx, '#2a2540', ox + 6, 9, 9, 6);
    px(ctx, '#332d4d', ox + 1, 1, 7, 1);
    px(ctx, '#332d4d', ox + 9, 1, 6, 1);
    px(ctx, '#332d4d', ox + 6, 9, 9, 1);
    px(ctx, '#141020', ox, 7, 16, 2);
    if (cracked) {
      px(ctx, '#5b2a73', ox + 4, 3, 1, 3);
      px(ctx, '#5b2a73', ox + 5, 6, 1, 4);
      px(ctx, '#b03aff', ox + 5, 7, 1, 2);
      px(ctx, '#5b2a73', ox + 6, 10, 2, 1);
    }
  };

  // 0: plain fill
  fill(0, false);
  // 1: top surface (fill + violet-moss lip)
  fill(16, false);
  px(ctx, '#0b0710', 16, 0, 16, 3);
  px(ctx, '#4d4470', 16, 0, 16, 1);
  px(ctx, '#6a5a96', 18, 0, 5, 1);
  px(ctx, '#6a5a96', 26, 0, 3, 1);
  px(ctx, '#3a2f5c', 16, 1, 16, 1);
  px(ctx, '#7b3fb0', 27, 3, 1, 3);
  px(ctx, '#b03aff', 27, 4, 1, 1);
  // 2: one-way ledge (thin slab, rest transparent)
  px(ctx, '#0b0710', 32, 0, 16, 7);
  px(ctx, '#3a3356', 32, 1, 16, 4);
  px(ctx, '#5a4f80', 32, 1, 16, 1);
  px(ctx, '#2a2540', 35, 5, 3, 2);
  px(ctx, '#2a2540', 42, 5, 4, 2);
  // 3: cracked fill
  fill(48, true);

  tex.refresh();
  // register frames so the tilemap can slice it
  for (let i = 0; i < 4; i++) tex.add(i, 0, i * 16, 0, 16, 16);
}

/** Husk: a hunched creature hollowed by Vael. 4 frames of 32x32: walk(0-1), lunge(2), dead(3). */
function drawHusk(scene: Phaser.Scene): void {
  const tex = scene.textures.createCanvas('husk', 128, 32);
  if (!tex) return;
  const ctx = tex.getContext();
  for (let f = 0; f < 4; f++) {
    const o = f * 32;
    const lunge = f === 2;
    const dead = f === 3;
    const step = f === 1 ? 1 : 0;
    const y = dead ? 6 : 0;
    // legs
    if (!dead) {
      px(ctx, '#0b0710', o + 9 + step, 25, 3, 5);
      px(ctx, '#0b0710', o + 19 - step, 25, 3, 5);
      px(ctx, '#2a1638', o + 10 + step, 25, 1, 4);
      px(ctx, '#2a1638', o + 20 - step, 25, 1, 4);
    }
    // body (hunched shell)
    px(ctx, '#0b0710', o + 5, 14 + y, 22, 12 - (dead ? 4 : 0));
    px(ctx, '#2a1638', o + 6, 15 + y, 20, 10 - (dead ? 4 : 0));
    px(ctx, '#3d2152', o + 7, 15 + y, 14, 3);
    px(ctx, '#4a2a63', o + 9, 14 + y, 8, 1);
    // spine ridges
    for (const sx of [8, 12, 16]) px(ctx, '#0b0710', o + sx, 12 + y, 2, 3);
    // cracks leaking violet
    px(ctx, '#b03aff', o + 11, 18 + y, 1, 3);
    px(ctx, '#b03aff', o + 17, 17 + y, 1, 2);
    // head (faces right)
    const hx = lunge ? 3 : 0;
    px(ctx, '#0b0710', o + 21 + hx, 16 + y, 8, 8);
    px(ctx, '#1d1030', o + 22 + hx, 17 + y, 6, 6);
    if (!dead) {
      px(ctx, '#ff2e6e', o + 25 + hx, 19 + y, 2, 2);
      if (lunge) px(ctx, '#ff9ab8', o + 26 + hx, 19 + y, 1, 1);
      // jaw
      px(ctx, '#d9d4e3', o + 26 + hx, 22 + y, 2, 1);
    } else {
      px(ctx, '#5b2a73', o + 25, 19 + y, 2, 1);
    }
  }
  tex.refresh();
  for (let f = 0; f < 4; f++) tex.add(f, 0, f * 32, 0, 32, 32);
  const a = scene.anims;
  a.create({ key: 'husk_walk', frames: a.generateFrameNumbers('husk', { frames: [0, 1] }), frameRate: 5, repeat: -1 });
  a.create({ key: 'husk_lunge', frames: a.generateFrameNumbers('husk', { frames: [2, 1] }), frameRate: 12, repeat: -1 });
}

/** Shade wisp: a floating eye of darkness. 2 frames of 16x16. */
function drawWisp(scene: Phaser.Scene): void {
  const tex = scene.textures.createCanvas('wisp', 32, 16);
  if (!tex) return;
  const ctx = tex.getContext();
  for (let f = 0; f < 2; f++) {
    const o = f * 16;
    px(ctx, '#0b0710', o + 3, 2, 10, 10);
    px(ctx, '#0b0710', o + 2, 4, 12, 6);
    px(ctx, '#2a1638', o + 4, 3, 8, 8);
    px(ctx, '#5b2a73', o + 4, 3, 3, 2);
    // trailing tendrils
    const t = f === 0 ? 0 : 1;
    px(ctx, '#2a1638', o + 4 + t, 12, 2, 2);
    px(ctx, '#2a1638', o + 9 - t, 12, 2, 3);
    px(ctx, '#5b2a73', o + 7, 12, 1, 2);
    // eye
    px(ctx, '#d9d4e3', o + 7, 6, 4, 3);
    px(ctx, '#ff2e6e', o + 9, 6, 2, 3);
  }
  tex.refresh();
  for (let f = 0; f < 2; f++) tex.add(f, 0, f * 16, 0, 16, 16);
  scene.anims.create({
    key: 'wisp_float',
    frames: scene.anims.generateFrameNumbers('wisp', { frames: [0, 1] }),
    frameRate: 4,
    repeat: -1,
  });
}

function drawSpikes(scene: Phaser.Scene): void {
  const tex = scene.textures.createCanvas('spikes', 16, 16);
  if (!tex) return;
  const ctx = tex.getContext();
  for (const x of [0, 5, 10]) {
    px(ctx, '#0b0710', x, 9, 6, 7);
    px(ctx, '#0b0710', x + 1, 6, 4, 3);
    px(ctx, '#0b0710', x + 2, 4, 2, 2);
    px(ctx, '#5b2a73', x + 1, 10, 4, 6);
    px(ctx, '#8f4fc4', x + 2, 7, 2, 5);
    px(ctx, '#e7c8ff', x + 2, 5, 1, 2);
  }
  tex.refresh();
}

function drawBoots(scene: Phaser.Scene): void {
  const tex = scene.textures.createCanvas('boots', 16, 16);
  if (!tex) return;
  const ctx = tex.getContext();
  for (const o of [1, 8]) {
    px(ctx, '#0b0710', o, 3, 7, 12);
    px(ctx, '#3a5a78', o + 1, 4, 4, 7);
    px(ctx, '#5a86a8', o + 1, 4, 1, 7);
    px(ctx, '#2a3442', o + 1, 11, 6, 2);
    px(ctx, '#3fe0c5', o + 1, 13, 6, 1);
    px(ctx, '#f2c14e', o + 1, 7, 4, 1);
  }
  tex.refresh();
}

/** Rune pillar checkpoint: frame 0 dormant, frame 1 lit. 16x32 each. */
function drawCheckpoint(scene: Phaser.Scene): void {
  const tex = scene.textures.createCanvas('checkpoint', 32, 32);
  if (!tex) return;
  const ctx = tex.getContext();
  for (let f = 0; f < 2; f++) {
    const o = f * 16;
    const lit = f === 1;
    px(ctx, '#0b0710', o + 3, 4, 10, 28);
    px(ctx, '#2a2540', o + 4, 5, 8, 26);
    px(ctx, '#3a3356', o + 4, 5, 2, 26);
    px(ctx, '#0b0710', o + 2, 2, 12, 3);
    px(ctx, '#0b0710', o + 2, 29, 12, 3);
    const rune = lit ? '#3fe0c5' : '#4d4470';
    px(ctx, rune, o + 7, 9, 2, 6);
    px(ctx, rune, o + 6, 11, 4, 1);
    px(ctx, rune, o + 7, 18, 2, 2);
    px(ctx, rune, o + 7, 22, 2, 4);
    if (lit) px(ctx, '#f2c14e', o + 7, 0, 2, 2);
  }
  tex.refresh();
  tex.add(0, 0, 0, 0, 16, 32);
  tex.add(1, 0, 16, 0, 16, 32);
}

/** Unstable floating rock that crumbles a moment after you stand on it. */
function drawCrumble(scene: Phaser.Scene): void {
  const tex = scene.textures.createCanvas('crumble', 16, 16);
  if (!tex) return;
  const ctx = tex.getContext();
  px(ctx, '#0b0710', 0, 0, 16, 10);
  px(ctx, '#0b0710', 2, 10, 12, 3);
  px(ctx, '#0b0710', 5, 13, 6, 2);
  px(ctx, '#3a3356', 1, 1, 14, 8);
  px(ctx, '#5a4f80', 1, 1, 14, 1);
  px(ctx, '#2a2540', 3, 9, 10, 3);
  px(ctx, '#2a2540', 6, 12, 4, 2);
  px(ctx, '#0b0710', 6, 2, 1, 5);
  px(ctx, '#0b0710', 7, 6, 3, 1);
  px(ctx, '#b03aff', 11, 3, 1, 3);
  tex.refresh();
}
