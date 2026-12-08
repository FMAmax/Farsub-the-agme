import Phaser from 'phaser';
import { ENEMIES, HERO, VIEW, WORLD } from '../config/tuning';
import { GameEvents } from '../events';
import { Hero } from '../entities/Hero';
import { Bulwark } from '../entities/Bulwark';
import { Enemy, Husk, Wisp } from '../entities/enemies';
import { CrumbleRock } from '../entities/CrumbleRock';
import { TILE } from '../assets/levelArt';
import { LEVEL_2 } from '../levels/level2';
import { Cell, GridBuilder, TILE_SIZE, type LevelDef } from '../levels/types';
import { VAEL_ARRIVAL } from '../story/dialogue';
import { panTo, playAnim, tweenTo, wait } from '../utils/async';
import type { HudScene } from './HudScene';
import { HOLLOWS } from '../story/hollows';
import { Karma, type Fate, type HollowId } from '../systems/Karma';

/** What survives a restart (death or R): last checkpoint, boots, whether the boss fight began. */
export interface LevelStart {
  checkpointIndex?: number;
  hasBoots?: boolean;
  arenaStarted?: boolean;
}

const T = TILE_SIZE;

export class LevelScene extends Phaser.Scene {
  private def: LevelDef = LEVEL_2;
  private start: LevelStart = {};

  private hero!: Hero;
  private boss!: Bulwark;
  private layer!: Phaser.Tilemaps.TilemapLayer;
  private enemies!: Phaser.GameObjects.Group;
  private crumbles!: Phaser.GameObjects.Group;
  private spikes!: Phaser.Physics.Arcade.StaticGroup;
  private gate!: Phaser.Physics.Arcade.StaticGroup;
  private shockwaves!: Phaser.Physics.Arcade.Group;
  private checkpoints: { sprite: Phaser.GameObjects.Sprite; index: number }[] = [];
  private bootsPickup?: { boots: Phaser.Physics.Arcade.Image; glow: Phaser.GameObjects.Arc };
  private bgFar!: Phaser.GameObjects.TileSprite;
  private bgNear!: Phaser.GameObjects.TileSprite;
  private darkness!: Phaser.GameObjects.Rectangle;

  private mapW = 0;
  private mapH = 0;
  private respawn = { x: 0, y: 0 };
  private checkpointIndex = -1;
  private cutscene = false;
  private arenaStarted = false;
  private levelDone = false;

  constructor() {
    super('level');
  }

  init(data: LevelStart): void {
    this.start = data ?? {};
    this.checkpoints = [];
    this.bootsPickup = undefined;
    this.checkpointIndex = -1;
    this.cutscene = false;
    this.arenaStarted = false;
    this.levelDone = false;
  }

  private get hud(): HudScene {
    return this.scene.get('hud') as HudScene;
  }

  private get arenaX0(): number {
    return this.def.arena.gateTx * T;
  }

  private get arenaX1(): number {
    return (this.def.arena.endTx + 2) * T;
  }

  private get groundY(): number {
    return (this.def.arena.bossTy + 1) * T;
  }

  // =====================================================================
  create(): void {
    this.buildBackground();
    this.buildTerrain();
    this.physics.world.setBounds(0, 0, this.mapW, this.mapH + 400);
    this.physics.world.setBoundsCollision(true, true, false, false); // open top and bottom (pits)

    this.spawnEntities();
    this.spawnHero();
    this.spawnBoss();
    this.wireCollisions();
    this.setupCamera();

    if (!this.scene.isActive('hud')) this.scene.launch('hud');
    else this.hud.reset();
    this.game.events.emit(GameEvents.HeroHp, this.hero.hp, this.hero.maxHp);

    this.listen(GameEvents.HeroDied, () => this.onHeroDied());
    this.listen(GameEvents.BossDefeated, () => void this.onBossDefeated());
    this.input.keyboard!.on('keydown-R', () => this.scene.restart(this.levelDone ? {} : this.restartData()));

    this.cameras.main.fadeIn(500, 5, 3, 10);
    this.scheduleTremor();
    this.scheduleLightning();

    if (this.start.arenaStarted) this.resumeArena();
    else if (this.start.checkpointIndex === undefined) {
      this.time.delayedCall(600, () => this.game.events.emit(GameEvents.Banner, this.def.title));
    }
  }

  update(time: number): void {
    this.hero.update(time, this.game.loop.delta);
    if (!this.cutscene) this.enemies.getChildren().forEach((e) => (e as Enemy).tick(time, this.hero));

    // parallax + creeping darkness
    const cam = this.cameras.main;
    this.bgFar.tilePositionX = cam.scrollX * 0.15;
    this.bgNear.tilePositionX = cam.scrollX * 0.35;
    if (!this.cutscene) this.darkness.setAlpha((this.hero.x / this.mapW) * WORLD.maxDarkness);

    // fell into a pit
    if (!this.hero.dead && this.hero.y > this.mapH + 24) this.hero.fellIntoPit(this.respawn.x, this.respawn.y);

    // shockwaves die at the arena walls
    for (const c of this.shockwaves.getChildren()) {
      const w = c as Phaser.Physics.Arcade.Sprite;
      if (w.active && (w.x < this.arenaX0 + T || w.x > this.arenaX1 - T)) {
        this.shockwaves.killAndHide(w);
        (w.body as Phaser.Physics.Arcade.Body).enable = false;
      }
    }

    if (!this.arenaStarted && !this.cutscene && !this.hero.dead && this.hero.x > this.def.arena.triggerTx * T) {
      void this.playVaelArrival();
    }
  }

  // =====================================================================
  // World building

  private buildBackground(): void {
    this.add.image(0, 0, 'bg_sky').setOrigin(0).setScrollFactor(0).setDepth(-30);
    this.bgFar = this.add.tileSprite(0, 0, VIEW.width, VIEW.height, 'bg_far').setOrigin(0).setScrollFactor(0).setDepth(-20);
    this.bgNear = this.add.tileSprite(0, 0, VIEW.width, VIEW.height, 'bg_near').setOrigin(0).setScrollFactor(0).setDepth(-10);
    this.darkness = this.add.rectangle(0, 0, VIEW.width, VIEW.height, 0x05030a, 0).setOrigin(0).setScrollFactor(0).setDepth(-4);

    // drifting motes, fixed to the screen so they are everywhere
    for (let i = 0; i < 36; i++) {
      const d = this.add
        .image(Phaser.Math.Between(0, VIEW.width), Phaser.Math.Between(0, VIEW.height), 'pixel')
        .setTint(Phaser.Utils.Array.GetRandom([0xb03aff, 0x6a5a96, 0x3fe0c5]))
        .setAlpha(Phaser.Math.FloatBetween(0.15, 0.5))
        .setScale(0.5)
        .setScrollFactor(Phaser.Math.FloatBetween(0.3, 0.9))
        .setDepth(-5);
      this.tweens.add({
        targets: d,
        y: d.y - Phaser.Math.Between(30, 90),
        x: d.x + Phaser.Math.Between(-20, 20),
        alpha: 0,
        duration: Phaser.Math.Between(4000, 9000),
        repeat: -1,
        delay: Phaser.Math.Between(0, 4000),
      });
    }
  }

  private buildTerrain(): void {
    const { widthTiles: w, heightTiles: h } = this.def;
    this.mapW = w * T;
    this.mapH = h * T;
    const b = new GridBuilder(w, h);
    this.def.build(b);

    // grid cells -> tile indices (simple autotiling: exposed tops get the surface tile)
    const data = b.cells.map((row, y) =>
      row.map((cell, x) => {
        if (cell === Cell.Ledge) return TILE.LEDGE;
        if (cell !== Cell.Solid) return -1;
        const above = y > 0 ? b.cells[y - 1][x] : Cell.Empty;
        if (above !== Cell.Solid) return TILE.TOP;
        return (x * 7 + y * 13) % 11 === 0 ? TILE.FILL_CRACKED : TILE.FILL;
      }),
    );

    const map = this.make.tilemap({ data, tileWidth: T, tileHeight: T });
    const tiles = map.addTilesetImage('tiles', 'tiles', T, T, 0, 0)!;
    this.layer = map.createLayer(0, tiles, 0, 0)!.setDepth(1);
    this.layer.setCollision([TILE.FILL, TILE.TOP, TILE.FILL_CRACKED]);
    // one-way ledges: solid only on their top face
    this.layer.forEachTile((t) => {
      if (t.index !== TILE.LEDGE) return;
      t.setCollision(false, false, true, false, false);
      t.faceTop = true;
      t.faceBottom = false;
      t.faceLeft = false;
      t.faceRight = false;
    });
  }

  private isSolid = (x: number, y: number): boolean => {
    const t = this.layer.getTileAtWorldXY(x, y);
    return !!t && t.collides;
  };

  private spawnEntities(): void {
    this.enemies = this.add.group();
    this.crumbles = this.add.group();
    this.spikes = this.physics.add.staticGroup();
    this.gate = this.physics.add.staticGroup();
    this.shockwaves = this.physics.add.group({ allowGravity: false, maxSize: 8 });

    let cpIndex = 0;
    for (const e of this.def.entities) {
      const cx = e.tx * T + T / 2;
      const feet = (e.ty + 1) * T;
      switch (e.type) {
        case 'husk':
          this.enemies.add(new Husk(this, cx, feet - 14, this.isSolid));
          break;
        case 'wisp':
          this.enemies.add(new Wisp(this, cx, e.ty * T + T / 2));
          break;
        case 'spikes':
          for (let i = 0; i < e.len; i++) {
            const s = this.spikes.create((e.tx + i) * T + T / 2, e.ty * T + T / 2, 'spikes') as Phaser.Physics.Arcade.Image;
            const sb = s.body as Phaser.Physics.Arcade.StaticBody;
            sb.setSize(14, 7, false).setOffset(1, 9);
          }
          break;
        case 'crumble':
          for (let i = 0; i < e.len; i++) this.crumbles.add(new CrumbleRock(this, (e.tx + i) * T + T / 2, e.ty * T + T / 2));
          break;
        case 'boots':
          if (!this.start.hasBoots) this.spawnBoots(cx, feet - 10);
          break;
        case 'checkpoint': {
          const index = cpIndex++;
          const lit = this.start.checkpointIndex !== undefined && index <= this.start.checkpointIndex;
          const sprite = this.add.sprite(cx, feet - 16, 'checkpoint', lit ? 1 : 0).setDepth(2);
          this.checkpoints.push({ sprite, index });
          if (index === this.start.checkpointIndex) {
            this.checkpointIndex = index;
            this.respawn = { x: cx, y: feet - 14 };
          }
          break;
        }
        case 'hint':
          this.add
            .text(e.tx * T, e.ty * T, e.text, {
              fontFamily: 'monospace',
              fontSize: '8px',
              color: '#a99bd6',
              resolution: 4,
              lineSpacing: 2,
            })
            .setAlpha(0.75)
            .setDepth(0);
          break;
      }
    }
  }

  private spawnBoots(x: number, y: number): void {
    const glow = this.add.circle(x, y, 10, 0x3fe0c5, 0.18).setDepth(4);
    const boots = this.physics.add.staticImage(x, y, 'boots').setDepth(5);
    this.tweens.add({ targets: [boots, glow], y: y - 4, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: glow, scale: 1.4, alpha: 0.05, duration: 900, yoyo: true, repeat: -1 });
    this.bootsPickup = { boots, glow };
  }

  private spawnHero(): void {
    const s = this.def.spawn;
    const x = s.tx * T + T / 2;
    const y = (s.ty + 1) * T - 14;
    if (this.checkpointIndex < 0) this.respawn = { x, y };
    const at = this.start.arenaStarted
      ? { x: this.def.arena.triggerTx * T + T, y: this.groundY - 14 }
      : this.respawn;
    this.hero = new Hero(this, at.x, at.y);
    this.hero.hasBoots = !!this.start.hasBoots;
  }

  private spawnBoss(): void {
    const a = this.def.arena;
    this.boss = new Bulwark(this, a.bossTx * T + T / 2, this.groundY - 30, this.hero, this.shockwaves);
    this.boss.setVisible(false);
    this.boss.arcadeBody.enable = false;
  }

  private wireCollisions(): void {
    const hero = this.hero;
    this.physics.add.collider(hero, this.layer);
    this.physics.add.collider(hero, this.gate);
    this.physics.add.collider(hero, this.crumbles, (_h, c) => {
      if (hero.arcadeBody.touching.down) (c as unknown as CrumbleRock).trigger();
    });
    this.physics.add.collider(this.enemies, this.layer);
    this.physics.add.collider(this.enemies, this.gate);
    // the boss arena belongs to the boss: regular enemies stay outside it
    for (const e of this.enemies.getChildren()) (e as Enemy).maxX = this.arenaX0;
    this.physics.add.overlap(hero, this.enemies, (_h, e) => this.onHeroTouchEnemy(e as Enemy));
    this.physics.add.overlap(hero, this.spikes, (_h, s) => hero.hurt(1, (s as Phaser.GameObjects.Image).x + (hero.flipX ? -1 : 1)));

    this.physics.add.collider(this.boss, this.layer);
    this.physics.add.collider(this.boss, this.gate);
    this.physics.add.overlap(hero, this.boss, () => this.onHeroTouchBoss());
    this.physics.add.overlap(hero, this.shockwaves, (_h, w) => hero.hurt(1, (w as Phaser.GameObjects.Sprite).x));

    for (const cp of this.checkpoints) {
      const zone = this.add.zone(cp.sprite.x, cp.sprite.y, 20, 32);
      this.physics.add.existing(zone, true);
      this.physics.add.overlap(hero, zone, () => this.activateCheckpoint(cp.index, cp.sprite));
    }

    if (this.bootsPickup) {
      const { boots, glow } = this.bootsPickup;
      this.physics.add.overlap(hero, boots, () => {
        if (!boots.active) return;
        boots.destroy();
        glow.destroy();
        hero.hasBoots = true;
        this.cameras.main.flash(250, 63, 224, 197);
        this.game.events.emit(GameEvents.Banner, 'ANTIGRAVITY BOOTS\npress jump again in mid-air');
      });
    }
  }

  private setupCamera(): void {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.mapW, this.mapH);
    cam.startFollow(this.hero, true, 0.12, 0.12, 0, 20);
    cam.setDeadzone(30, 40);
  }

  // =====================================================================
  // Gameplay reactions

  private onHeroTouchEnemy(e: Enemy): void {
    if (e.dead || this.hero.dead) return;
    const hb = this.hero.arcadeBody;
    const fromAbove = hb.velocity.y > 0 && hb.bottom <= e.arcadeBody.top + 8;
    if (fromAbove) {
      e.stomp();
      this.hero.bounce(HERO.stompBounce);
      this.cameras.main.shake(60, 0.004);
    } else {
      this.hero.hurt(ENEMIES.contactDamage, e.x);
    }
  }

  private onHeroTouchBoss(): void {
    if (this.hero.dead || this.boss.state === 'defeated' || !this.boss.visible) return;
    const hb = this.hero.arcadeBody;
    const bb = this.boss.arcadeBody;
    const fromAbove = hb.velocity.y > 0 && hb.bottom <= bb.top + 10;
    if (fromAbove) {
      if (this.boss.stompedBy(this.hero)) {
        this.hero.bounce(HERO.stompBounce);
        this.cameras.main.shake(90, 0.006);
      } else if (!this.boss.isStunned) {
        this.hero.bounce(HERO.clangBounce);
      }
      return;
    }
    if (this.boss.dealsContactDamage) this.hero.hurt(1, this.boss.x);
  }

  private activateCheckpoint(index: number, sprite: Phaser.GameObjects.Sprite): void {
    if (index <= this.checkpointIndex) return;
    this.checkpointIndex = index;
    this.respawn = { x: sprite.x, y: sprite.y + 2 };
    sprite.setFrame(1);
    const t = this.add
      .text(sprite.x, sprite.y - 26, 'CHECKPOINT', { fontFamily: 'monospace', fontSize: '8px', color: '#3fe0c5', resolution: 4 })
      .setOrigin(0.5)
      .setDepth(30);
    this.tweens.add({ targets: t, y: t.y - 10, alpha: 0, duration: 1200, onComplete: () => t.destroy() });
  }

  private restartData(): LevelStart {
    return {
      checkpointIndex: this.checkpointIndex >= 0 ? this.checkpointIndex : undefined,
      hasBoots: this.hero.hasBoots,
      arenaStarted: this.arenaStarted,
    };
  }

  private onHeroDied(): void {
    this.time.delayedCall(HERO.respawnDelayMs, () => {
      this.cameras.main.fadeOut(300, 5, 3, 10);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.restart(this.restartData()));
    });
  }

  /**
   * After the Bulwark falls: the Free / Consume choice (once per run), what
   * happens to him in the world, then the level-complete card.
   */
  private async onBossDefeated(): Promise<void> {
    this.levelDone = true;
    const hero = this.hero;
    hero.controlsLocked = true;
    hero.arcadeBody.setVelocityX(0);
    for (const c of this.shockwaves.getChildren()) this.shockwaves.killAndHide(c);
    await wait(this, 1400);

    const id: HollowId = 'kael';
    const info = HOLLOWS[id];
    let fate = Karma.fateOf(id);
    const firstTime = fate === null;
    if (firstTime) {
      this.scene.launch('karma', { hollow: id });
      fate = await new Promise<Fate>((resolve) => {
        this.game.events.once(GameEvents.KarmaChosen, (_id: HollowId, f: Fate) => resolve(f));
      });
    }

    if (fate === 'freed') await this.showFreed(info, firstTime);
    else await this.showConsumed(info, firstTime);

    hero.applyKarma();
    hero.controlsLocked = false;
    this.showLevelComplete(info.trueName, fate);
  }

  /** The armour falls empty and Kael's spirit rises, whole again. */
  private async showFreed(info: (typeof HOLLOWS)['kael'], speak: boolean): Promise<void> {
    const boss = this.boss;
    this.cameras.main.flash(300, 242, 193, 78);
    void tweenTo(this, { targets: boss, alpha: 0, duration: 900 });
    const spirit = this.add.sprite(boss.x, boss.y - 6, info.spiritAppear).setDepth(14).setFlipX(boss.flipX);
    await playAnim(spirit, info.spiritAppear);
    spirit.play(info.spiritIdle);
    this.tweens.add({ targets: spirit, y: spirit.y - 4, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    if (speak) await this.hud.dialogue.play(info.freedLines);
    else await wait(this, 800);
    this.tweens.killTweensOf(spirit);
    for (let i = 0; i < 5; i++) {
      const w = this.add.sprite(spirit.x + Phaser.Math.Between(-12, 12), spirit.y, 'fx_spirit_wisp').setDepth(15).play('fx_spirit_wisp');
      this.tweens.add({ targets: w, y: w.y - 120, alpha: 0, delay: i * 120, duration: 1400, onComplete: () => w.destroy() });
    }
    await tweenTo(this, { targets: spirit, y: spirit.y - 90, alpha: 0, duration: 1400, ease: 'Sine.easeIn' });
    spirit.destroy();
    if (speak) this.game.events.emit(GameEvents.Banner, info.freedGift);
  }

  /** The Bulwark comes apart into red-violet wisps that pour into the hero. */
  private async showConsumed(info: (typeof HOLLOWS)['kael'], speak: boolean): Promise<void> {
    const boss = this.boss;
    const hero = this.hero;
    this.cameras.main.shake(500, 0.006);
    for (let i = 0; i < 10; i++) {
      const w = this.add
        .sprite(boss.x + Phaser.Math.Between(-16, 16), boss.y + Phaser.Math.Between(-20, 16), 'fx_dark_wisp')
        .setDepth(15)
        .play('fx_dark_wisp');
      this.tweens.add({
        targets: w,
        x: hero.x,
        y: hero.y,
        delay: i * 80,
        duration: 700,
        ease: 'Quad.easeIn',
        onComplete: () => w.destroy(),
      });
    }
    void tweenTo(this, { targets: boss, alpha: 0, duration: 900 });
    await wait(this, 1300);
    hero.setTintFill(0xb03aff);
    await wait(this, 120);
    hero.clearTint();
    if (speak) await this.hud.dialogue.play(info.consumedLines);
    if (speak) this.game.events.emit(GameEvents.Banner, `${info.consumedPower}
${info.consumedDesc}`);
  }

  private showLevelComplete(name: string, fate: Fate): void {
    const line =
      fate === 'freed' ? `${name} is free. One of three.` : `${name} is consumed. The Fallen will not answer.`;
    const t = this.add
      .text(VIEW.width / 2, 92, `LEVEL 2 COMPLETE

${line}

R  replay the level
N  new run (forget your choices)`, {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: fate === 'freed' ? '#f2c14e' : '#ff8fb1',
        align: 'center',
        lineSpacing: 2,
        resolution: 4,
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(50)
      .setAlpha(0);
    this.tweens.add({ targets: t, alpha: 1, duration: 700, delay: 600 });
    this.input.keyboard!.once('keydown-N', () => {
      Karma.newRun();
      this.game.events.emit(GameEvents.KarmaChanged);
      this.scene.restart({});
    });
  }


  // =====================================================================
  // Atmosphere

  private scheduleTremor(): void {
    this.time.delayedCall(Phaser.Math.Between(WORLD.tremorMinMs, WORLD.tremorMaxMs), () => {
      if (!this.cutscene && !this.arenaStarted) {
        const cam = this.cameras.main;
        cam.shake(WORLD.tremorShake.ms, WORLD.tremorShake.intensity);
        for (let i = 0; i < 10; i++) {
          const p = this.add
            .image(cam.scrollX + Phaser.Math.Between(0, VIEW.width), cam.scrollY - 4, 'pixel')
            .setTint(0x6b6475)
            .setDepth(6);
          this.tweens.add({
            targets: p,
            y: p.y + Phaser.Math.Between(120, 260),
            alpha: 0,
            duration: Phaser.Math.Between(700, 1200),
            delay: Phaser.Math.Between(0, 300),
            ease: 'Quad.easeIn',
            onComplete: () => p.destroy(),
          });
        }
      }
      this.scheduleTremor();
    });
  }

  /** Distant violet energy flickering behind the mountains. */
  private scheduleLightning(): void {
    const flash = this.add.rectangle(0, 0, VIEW.width, VIEW.height, 0xb03aff, 0).setOrigin(0).setScrollFactor(0).setDepth(-25);
    const strike = () => {
      this.tweens.chain({
        targets: flash,
        tweens: [
          { alpha: 0.12, duration: 60 },
          { alpha: 0.02, duration: 80 },
          { alpha: 0.09, duration: 50 },
          { alpha: 0, duration: 400 },
        ],
      });
      this.time.delayedCall(Phaser.Math.Between(4000, 9000), strike);
    };
    this.time.delayedCall(Phaser.Math.Between(2000, 5000), strike);
  }

  private listen(event: string, fn: () => void): void {
    this.game.events.on(event, fn);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.off(event, fn));
  }

  // =====================================================================
  // Boss arena

  /** Seal the arena behind the hero. `instant` skips the slam animation (restart). */
  private closeGate(instant: boolean): void {
    const x = this.arenaX0;
    const height = this.groundY;
    const wall = this.add.tileSprite(x, 0, T, height, 'tiles', TILE.FILL).setOrigin(0).setDepth(3);
    const addBody = () => {
      this.gate.add(wall);
      (wall.body as Phaser.Physics.Arcade.StaticBody).updateFromGameObject();
    };
    if (instant) {
      addBody();
      return;
    }
    wall.y = -height;
    this.tweens.add({
      targets: wall,
      y: 0,
      duration: 260,
      ease: 'Quad.easeIn',
      onComplete: () => {
        addBody();
        this.cameras.main.shake(250, 0.01);
      },
    });
  }

  private lockCameraToArena(): void {
    const cam = this.cameras.main;
    cam.setBounds(this.arenaX0, 0, this.arenaX1 - this.arenaX0, this.mapH);
  }

  /** Restart after dying in the boss fight: skip the cutscene. */
  private resumeArena(): void {
    this.arenaStarted = true;
    this.closeGate(true);
    this.lockCameraToArena();
    this.boss.setVisible(true);
    this.boss.arcadeBody.enable = true;
    this.darkness.setAlpha(WORLD.maxDarkness);
    this.time.delayedCall(800, () => this.boss.begin());
  }

  /** Vael's first appearance. Reads top-to-bottom like a script. */
  private async playVaelArrival(): Promise<void> {
    this.cutscene = true;
    this.arenaStarted = true;
    const hero = this.hero;
    const cam = this.cameras.main;
    hero.controlsLocked = true;
    // safety net: anything that slipped into the arena dissolves as Vael arrives
    for (const e of [...this.enemies.getChildren()] as Enemy[]) {
      if (!e.dead && e.x > this.arenaX0 - T) e.stomp();
      e.arcadeBody.setVelocity(0, e.arcadeBody.velocity.y);
    }
    const cx = (this.arenaX0 + this.arenaX1) / 2;
    const gy = this.groundY;

    // 1. the world reacts: gate slams, ground shakes, sky darkens
    this.closeGate(false);
    cam.stopFollow();
    this.lockCameraToArena();
    cam.shake(1400, 0.005);
    void tweenTo(this, { targets: this.darkness, alpha: 0.6, duration: 1400 });
    await panTo(cam, cx, this.mapH / 2, 1200);

    // 2. darkness gathers into a point in the air
    // Vael hovers just above the ground (his feet stop ~16px up), below the dialogue box
    const vx = cx + 50;
    const vy = gy - 80;
    for (let i = 0; i < 40; i++) {
      const a = Phaser.Math.FloatBetween(0, Math.PI * 2);
      const r = Phaser.Math.Between(60, 140);
      const p = this.add
        .image(vx + Math.cos(a) * r, vy + Math.sin(a) * r, 'pixel')
        .setTint(Phaser.Utils.Array.GetRandom([0xb03aff, 0x2a1638, 0xff2e6e]))
        .setDepth(15);
      this.tweens.add({
        targets: p,
        x: vx,
        y: vy + 20,
        alpha: 0.2,
        duration: Phaser.Math.Between(600, 1000),
        delay: Phaser.Math.Between(0, 300),
        ease: 'Quad.easeIn',
        onComplete: () => p.destroy(),
      });
    }
    await wait(this, 1100);

    // 3. Vael forms out of the dark (drift strip played backwards = reappearing)
    const vael = this.add.sprite(vx, vy, 'vael_drift', 3).setDepth(14).setFlipX(true);
    cam.flash(200, 40, 10, 60);
    await playAnim(vael, 'vael_drift', true);
    vael.play('vael_idle');
    this.tweens.add({ targets: vael, y: vy - 3, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    await wait(this, 600);

    // 4. he speaks; on "Rise, my Hollows" three shapes climb out of the ground
    const shades: Phaser.GameObjects.Sprite[] = [];
    let summoned = false;
    const summon = () => {
      if (summoned) return;
      summoned = true;
      void playAnim(vael, 'vael_cast').then(() => vael.active && vael.play('vael_idle'));
      cam.shake(500, 0.006);
      const rise = (s: Phaser.GameObjects.Sprite, delay: number) => {
        s.setAlpha(0).setTint(0x2a1638).setDepth(13);
        const y0 = s.y;
        s.y += 14;
        this.tweens.add({ targets: s, y: y0, alpha: 1, duration: 900, delay, ease: 'Quad.easeOut' });
      };
      const choir = this.add.sprite(cx - 70, gy - 34, 'choir_idle').play('choir_idle').setFlipX(true);
      const unseen = this.add.sprite(cx - 10, gy - 30, 'unseen_idle').play('unseen_idle').setFlipX(true);
      shades.push(choir, unseen);
      rise(choir, 0);
      rise(unseen, 250);
      this.boss.setVisible(true).setFlipX(true);
      rise(this.boss, 500);
    };
    await this.hud.dialogue.play(VAEL_ARRIVAL, (cue) => cue === 'summon' && summon());
    summon(); // in case the line was skipped before the cue fired

    // 5. two Hollows dissolve away to wait for later; the Bulwark stays
    for (const s of shades) {
      const wisp = this.add.sprite(s.x, s.y, 'fx_dark_wisp').setDepth(16).play('fx_dark_wisp');
      this.tweens.add({ targets: wisp, y: wisp.y - 60, alpha: 0, duration: 1200, onComplete: () => wisp.destroy() });
      this.tweens.add({ targets: s, alpha: 0, y: s.y - 10, duration: 700, onComplete: () => s.destroy() });
    }
    await wait(this, 500);

    // 6. Vael leaves
    this.tweens.killTweensOf(vael);
    await playAnim(vael, 'vael_drift');
    vael.destroy();
    await tweenTo(this, { targets: this.darkness, alpha: WORLD.maxDarkness, duration: 600 });

    // 7. the Bulwark awakens: his true colours return, the fight begins
    this.tweens.killTweensOf(this.boss);
    this.boss.setAlpha(1).clearTint();
    this.boss.setTintFill(0xffffff);
    await wait(this, 80);
    this.boss.clearTint();
    this.boss.arcadeBody.enable = true;
    cam.startFollow(hero, true, 0.12, 0.12, 0, 20);
    hero.controlsLocked = false;
    this.cutscene = false;
    this.game.events.emit(GameEvents.Banner, 'THE BULWARK\nonce Kael of the Bright Wall');
    await wait(this, 700);
    this.boss.begin();
  }
}
