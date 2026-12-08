import Phaser from 'phaser';
import { px } from './draw';
import { drawLevelArt } from './levelArt';

/**
 * Procedural art for things the sprite pack does not include yet
 * (the hero, terrain, background, shockwave). Swap each one for a real
 * sprite later by loading a PNG under the same texture key.
 */
export function createPlaceholderTextures(scene: Phaser.Scene): void {
  drawHero(scene);
  drawStone(scene);
  drawShockwave(scene);
  drawPixel(scene);
  drawBackground(scene);
  drawLevelArt(scene);
}



/** 8 frames of 32x32: 0 idle, 1-4 run, 5 jump, 6 fall, 7 hurt. Faces right, feet at y=29. */
function drawHero(scene: Phaser.Scene): void {
  const tex = scene.textures.createCanvas('hero', 256, 32);
  if (!tex) return;
  const ctx = tex.getContext();
  const OUT = '#0b0710';
  const SUIT = '#3a5a78';
  const SUIT_L = '#5a86a8';
  const TEAL = '#3fe0c5';
  const VISOR = '#12202e';
  const GOLD = '#f2c14e';
  const BOOT = '#2a3442';

  // leg offsets per frame: [backLegX, backLegLift, frontLegX, frontLegLift]
  const legs: [number, number, number, number][] = [
    [0, 0, 0, 0],
    [-2, 0, 2, 2],
    [0, 1, 0, 0],
    [2, 2, -2, 0],
    [0, 1, 0, 0],
    [-1, 3, 2, 3],
    [-1, 0, 1, 0],
    [0, 0, 0, 0],
  ];

  for (let f = 0; f < 8; f++) {
    const ox = f * 32;
    const bob = f === 2 || f === 4 ? 1 : 0;
    const hurt = f === 7;
    const lean = hurt ? -1 : 0;
    const [blx, bll, flx, fll] = legs[f];
    const y0 = bob;

    // legs + boots (feet rest on y=29 unless lifted)
    const leg = (x: number, lift: number, color: string) => {
      const top = 20 + bob;
      const bottom = 30 - lift;
      px(ctx, OUT, ox + x - 1, top, 4, bottom - top);
      px(ctx, color, ox + x, top, 2, bottom - top - 3);
      px(ctx, BOOT, ox + x, bottom - 3, 2, 2);
      px(ctx, TEAL, ox + x, bottom - 2, 2, 1); // antigravity boot glow
    };
    leg(13 + blx, bll, SUIT);
    leg(17 + flx, fll, SUIT_L);

    // torso
    px(ctx, OUT, ox + 10 + lean, 12 + y0, 12, 11);
    px(ctx, SUIT, ox + 11 + lean, 13 + y0, 10, 9);
    px(ctx, SUIT_L, ox + 11 + lean, 13 + y0, 3, 9);
    px(ctx, GOLD, ox + 11 + lean, 19 + y0, 10, 1); // utility belt
    px(ctx, TEAL, ox + 18 + lean, 15 + y0, 2, 2); // chest light

    // backpack
    px(ctx, OUT, ox + 7 + lean, 13 + y0, 4, 8);
    px(ctx, '#4b4f5c', ox + 8 + lean, 14 + y0, 2, 6);

    // helmet
    px(ctx, OUT, ox + 10 + lean, 2 + y0, 13, 11);
    px(ctx, '#d7e3ea', ox + 11 + lean, 3 + y0, 11, 9);
    px(ctx, '#aebccb', ox + 11 + lean, 9 + y0, 11, 3);
    px(ctx, VISOR, ox + 16 + lean, 5 + y0, 7, 4);
    px(ctx, TEAL, ox + 17 + lean, 6 + y0, 4, 1);
    px(ctx, TEAL, ox + 13 + lean, 1 + y0, 1, 2); // antenna

    // arm
    const armY = f === 5 ? -3 : f === 6 ? -1 : 0;
    px(ctx, OUT, ox + 15 + lean, 14 + y0 + armY, 4, 7);
    px(ctx, SUIT_L, ox + 16 + lean, 15 + y0 + armY, 2, 5);

    if (hurt) {
      ctx.globalCompositeOperation = 'source-atop';
      px(ctx, 'rgba(255,80,110,0.45)', ox, 0, 32, 32);
      ctx.globalCompositeOperation = 'source-over';
    }
    tex.add(f, 0, ox, 0, 32, 32);
  }
  tex.refresh();

  const a = scene.anims;
  a.create({ key: 'hero_idle', frames: a.generateFrameNumbers('hero', { frames: [0] }), frameRate: 1 });
  a.create({ key: 'hero_run', frames: a.generateFrameNumbers('hero', { frames: [1, 2, 3, 4] }), frameRate: 10, repeat: -1 });
  a.create({ key: 'hero_jump', frames: a.generateFrameNumbers('hero', { frames: [5] }), frameRate: 1 });
  a.create({ key: 'hero_fall', frames: a.generateFrameNumbers('hero', { frames: [6] }), frameRate: 1 });
  a.create({ key: 'hero_hurt', frames: a.generateFrameNumbers('hero', { frames: [7] }), frameRate: 1 });
}

/** 16x16 ruined-stone tile plus a mossy-violet top edge variant. */
function drawStone(scene: Phaser.Scene): void {
  const make = (key: string, top: boolean) => {
    const tex = scene.textures.createCanvas(key, 16, 16);
    if (!tex) return;
    const ctx = tex.getContext();
    px(ctx, '#1d1a2b', 0, 0, 16, 16);
    px(ctx, '#2a2540', 1, 1, 7, 6);
    px(ctx, '#2a2540', 9, 1, 6, 6);
    px(ctx, '#262138', 1, 9, 4, 6);
    px(ctx, '#2a2540', 6, 9, 9, 6);
    px(ctx, '#3a3356', 1, 1, 7, 1);
    px(ctx, '#3a3356', 9, 1, 6, 1);
    px(ctx, '#3a3356', 6, 9, 9, 1);
    px(ctx, '#141020', 0, 7, 16, 2);
    if (top) {
      px(ctx, '#0b0710', 0, 0, 16, 2);
      px(ctx, '#4d4470', 0, 0, 16, 1);
      px(ctx, '#6a5a96', 3, 0, 4, 1);
      px(ctx, '#7b3fb0', 11, 2, 1, 3); // violet crack
      px(ctx, '#b03aff', 11, 3, 1, 1);
    }
    tex.refresh();
  };
  make('stone', false);
  make('stone_top', true);
}

function drawShockwave(scene: Phaser.Scene): void {
  const tex = scene.textures.createCanvas('shockwave', 14, 18);
  if (!tex) return;
  const ctx = tex.getContext();
  px(ctx, '#2a1638', 2, 4, 10, 14);
  px(ctx, '#5b2a73', 4, 2, 7, 16);
  px(ctx, '#b03aff', 6, 4, 4, 14);
  px(ctx, '#ff2e6e', 8, 8, 2, 10);
  px(ctx, '#e7c8ff', 7, 12, 1, 6);
  tex.refresh();
}

function drawPixel(scene: Phaser.Scene): void {
  const tex = scene.textures.createCanvas('pixel', 2, 2);
  if (!tex) return;
  px(tex.getContext(), '#ffffff', 0, 0, 2, 2);
  tex.refresh();
}

/** Layered dusk-to-dark sky for the Level 2 arena: sky, planet, far ruins, near ridge. */
function drawBackground(scene: Phaser.Scene): void {
  const W = 480;
  const H = 270;

  const sky = scene.textures.createCanvas('bg_sky', W, H);
  if (sky) {
    const ctx = sky.getContext();
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#07060f');
    g.addColorStop(0.55, '#1a1433');
    g.addColorStop(1, '#2d1f4a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // stars (banded, deterministic)
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 90; i++) {
      const x = Math.floor(rand() * W);
      const y = Math.floor(rand() * H * 0.6);
      px(ctx, rand() > 0.85 ? '#c9b8ff' : '#5d5487', x, y);
    }
    // looming planet
    const cx = 360;
    const cy = 78;
    const r = 58;
    for (let y = -r; y <= r; y++) {
      for (let x = -r; x <= r; x++) {
        const d = Math.sqrt(x * x + y * y);
        if (d > r) continue;
        const shade = x * 0.6 + y * 0.4; // light from upper-left
        let c = '#3b2a5c';
        if (shade < -22) c = '#5a3f86';
        else if (shade > 26) c = '#211634';
        if (d > r - 2) c = '#7a5bb0';
        if ((Math.abs(y - 10 + x * 0.2) < 2 && d < r - 4)) c = '#4a336f'; // band
        px(ctx, c, cx + x, cy + y);
      }
    }
    sky.refresh();
  }

  const far = scene.textures.createCanvas('bg_far', W, H);
  if (far) {
    const ctx = far.getContext();
    ctx.fillStyle = '#16112a';
    ctx.beginPath();
    ctx.moveTo(0, 200);
    const peaks = [0, 160, 40, 190, 80, 140, 130, 185, 170, 150, 230, 195, 280, 130, 330, 180, 380, 160, 430, 190, 480, 160];
    for (let i = 0; i < peaks.length; i += 2) ctx.lineTo(peaks[i], peaks[i + 1]);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.fill();
    // broken pillars
    for (const [x, h] of [[60, 70], [74, 45], [300, 85], [420, 55]] as const) {
      px(ctx, '#1f1838', x, 200 - h, 10, h + 70);
      px(ctx, '#2b2350', x, 200 - h, 2, h + 70);
      px(ctx, '#1f1838', x - 3, 200 - h, 16, 4);
    }
    far.refresh();
  }

  const near = scene.textures.createCanvas('bg_near', W, H);
  if (near) {
    const ctx = near.getContext();
    ctx.fillStyle = '#0f0b1d';
    ctx.beginPath();
    ctx.moveTo(0, 230);
    const ridge = [0, 215, 50, 225, 110, 205, 170, 222, 240, 210, 300, 224, 360, 208, 420, 220, 480, 215];
    for (let i = 0; i < ridge.length; i += 2) ctx.lineTo(ridge[i], ridge[i + 1]);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.fill();
    // floating debris
    for (const [x, y, w] of [[140, 120, 14], [250, 95, 9], [205, 150, 6]] as const) {
      px(ctx, '#1b1530', x, y, w, 5);
      px(ctx, '#2d2550', x, y, w, 1);
      px(ctx, '#1b1530', x + 2, y + 5, w - 5, 3);
    }
    near.refresh();
  }
}
