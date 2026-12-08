import Phaser from 'phaser';
import { VIEW } from './config/tuning';
import { BootScene, PreloadScene } from './scenes/BootScene';
import { LevelScene } from './scenes/LevelScene';
import { HudScene } from './scenes/HudScene';
import { KarmaScene } from './scenes/KarmaScene';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: VIEW.width,
  height: VIEW.height,
  backgroundColor: '#05030a',
  pixelArt: true,
  roundPixels: true,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  physics: { default: 'arcade', arcade: { gravity: { x: 0, y: VIEW.gravity }, debug: false } },
  scene: [BootScene, PreloadScene, LevelScene, HudScene, KarmaScene],
});

// Dev-only handle for debugging in the browser console.
if (import.meta.env.DEV) (window as unknown as { __game: Phaser.Game }).__game = game;
