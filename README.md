# Decodify: To Me, My Fallen

A story-driven pixel-art platformer built with **Phaser 3 + TypeScript + Vite**.

A stranded explorer crash-lands on a world being unwritten by **Vael, the Long Dark**, an ancient entity who erases names so the world is forgotten. Vael has bound three fallen heroes, the **Hollows**, as his servants. Free them, or consume their power.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:5180.

| Command | What it does |
| :--- | :--- |
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Type-check and build to `dist/` |
| `npm run typecheck` | `tsc --noEmit` |

## Controls

| Action | Keys |
| :--- | :--- |
| Move | `A` / `D` or Left / Right |
| Jump (press again mid-air with the boots) | `Space`, `W`, `Z`, or Up |
| Back to last checkpoint | `R` |
| Advance dialogue | `Enter` / `Space` |
| Skip cutscene | `Esc` |

## What is playable now

**Level 2: The Disturbance**
- A side-scrolling level with Husks (patrol and lunge) and Shade wisps (float and chase); stomp to defeat them.
- Spikes, pits, crumbling rocks, one-way ledges, checkpoints.
- **Antigravity boots:** a floaty double jump, required to cross the gap after the shrine.
- Atmosphere: parallax layers, a sky that darkens as you go, tremors, distant violet lightning.
- **Vael's entrance cutscene** with dialogue and portraits; the three Hollows rise, two vanish.
- **Boss: The Bulwark** (once Kael of the Bright Wall). He telegraphs a Shield Charge (stunned if he hits a wall) and a Ground Slam (shockwaves). Stomp him while stunned. Phase 2 at half health.

## Project layout

```text
src/
  main.ts                 Phaser config + scene list
  config/tuning.ts        every gameplay number (speeds, timings, HP)
  assets/                 sprite manifest loader + procedural placeholder art
  levels/                 level data (level2.ts) and the grid builder
  entities/               Hero, Bulwark, enemies, crumbling rocks
  scenes/                 Boot/Preload, LevelScene, HudScene
  story/dialogue.ts       all dialogue text
  ui/DialogueBox.ts       typewriter dialogue panel
public/assets/sprites/    Vael, Hollow, spirit, portrait and effect sprites + manifest.json
```

Sprites load automatically from `public/assets/sprites/manifest.json`. The hero, terrain and basic enemies are still procedural placeholders.

## Next up

- Free / Consume karma choice after each Hollow
- Levels 1, 3, 4, the Hollow Archive and the final battle with Vael
- Spelling abilities, audio, title screen
