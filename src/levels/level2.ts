import type { LevelDef } from './types';

/**
 * LEVEL 2 — THE DISTURBANCE
 *
 * Beats, left to right:
 *  A  (0–44)    Fractured plain. First Husk, a practice ledge, a small pit.
 *  B  (44–70)   Step up, spikes. Tougher enemies start.
 *  C  (70–82)   Shrine: checkpoint + ANTIGRAVITY BOOTS.
 *  D  (82–124)  A gap only the double jump clears, then crumbling rocks over a void.
 *  E  (124–150) Spike field crossed on floating ledges, wisps above.
 *  F  (150–162) Quiet approach. "Something vast is watching."
 *  G  (162–191) Boss arena: Vael appears, the gate slams, THE BULWARK.
 *
 * Ground surface is row 14 unless noted (rows 14–16 solid). Height 17 rows = 272 px.
 */
export const LEVEL_2: LevelDef = {
  id: 'level2',
  title: 'LEVEL 2 — THE DISTURBANCE',
  widthTiles: 192,
  heightTiles: 17,
  spawn: { tx: 3, ty: 13 },

  build(b) {
    // A — fractured plain
    b.ground(0, 40, 14);
    b.ledge(11, 11, 4);
    // small pit 40–44
    b.ground(44, 56, 14);
    // B — step up two rows
    b.ground(56, 70, 12);
    // C — shrine
    b.ground(70, 82, 12);
    // D — double-jump gap 82–90, then ground, then void with crumbling rocks 100–113
    b.ground(90, 100, 12);
    b.ground(113, 124, 12);
    // E — drop down to the spike field
    b.ground(124, 150, 14);
    b.ledge(128, 11, 3);
    b.ledge(133, 9, 3);
    b.ledge(138, 11, 3);
    b.ledge(142, 9, 3);
    // F + G — approach and arena floor
    b.ground(150, 192, 14);
    // arena right wall
    b.fill(191, 192, 0, 14);
    // arena ledges (escape routes from the charge and shockwaves)
    b.ledge(167, 10, 4);
    b.ledge(183, 10, 4);
    b.ledge(175, 7, 3);
  },

  entities: [
    { type: 'hint', tx: 5, ty: 9, text: 'The ground hums.\nSomething beneath it is waking.' },
    { type: 'husk', tx: 24, ty: 13 },
    { type: 'husk', tx: 50, ty: 13 },
    { type: 'spikes', tx: 61, ty: 11, len: 3 },

    { type: 'checkpoint', tx: 72, ty: 11 },
    { type: 'boots', tx: 77, ty: 10 },
    { type: 'hint', tx: 84, ty: 6, text: 'Too far to jump...\nunless you jump again in the air.' },

    { type: 'husk', tx: 95, ty: 11 },
    { type: 'crumble', tx: 102, ty: 11, len: 3 },
    { type: 'crumble', tx: 107, ty: 10, len: 3 },
    { type: 'wisp', tx: 105, ty: 6 },

    { type: 'checkpoint', tx: 126, ty: 13 },
    { type: 'spikes', tx: 129, ty: 13, len: 15 },
    { type: 'wisp', tx: 135, ty: 6 },
    { type: 'wisp', tx: 141, ty: 6 },
    { type: 'husk', tx: 147, ty: 13 },

    { type: 'checkpoint', tx: 153, ty: 13 },
    { type: 'hint', tx: 155, ty: 8, text: 'The sky is too close.\nSomething vast is watching.' },
  ],

  arena: {
    gateTx: 162,
    endTx: 190,
    triggerTx: 166,
    bossTx: 184,
    bossTy: 13,
  },
};
