import Phaser from 'phaser';

/** Promise helpers so cutscenes read top-to-bottom with async/await. */
export const wait = (scene: Phaser.Scene, ms: number): Promise<void> =>
  new Promise((resolve) => scene.time.delayedCall(ms, resolve));

export const tweenTo = (scene: Phaser.Scene, config: Phaser.Types.Tweens.TweenBuilderConfig): Promise<void> =>
  new Promise((resolve) => scene.tweens.add({ ...config, onComplete: () => resolve() }));

export const panTo = (cam: Phaser.Cameras.Scene2D.Camera, x: number, y: number, ms: number): Promise<void> =>
  new Promise((resolve) => {
    // the per-frame callback is not guaranteed a final progress=1 call; the event is
    cam.once(Phaser.Cameras.Scene2D.Events.PAN_COMPLETE, () => resolve());
    cam.pan(x, y, ms, 'Sine.easeInOut', true);
  });

export const playAnim = (sprite: Phaser.GameObjects.Sprite, key: string, reverse = false): Promise<void> =>
  new Promise((resolve) => {
    sprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => resolve());
    if (reverse) sprite.playReverse(key);
    else sprite.play(key);
  });
