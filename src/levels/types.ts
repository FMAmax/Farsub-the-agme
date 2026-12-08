/** Tile size in pixels. All level coordinates below are in tiles unless noted. */
export const TILE_SIZE = 16;

/** Grid cell codes produced by the builder (not tilemap indices). */
export const Cell = {
  Empty: 0,
  Solid: 1,
  Ledge: 2,
} as const;
export type Cell = (typeof Cell)[keyof typeof Cell];

/**
 * Things placed in the level. `tx`/`ty` are tile coordinates; for anything that
 * stands on the ground, `ty` is the empty row directly above the surface.
 */
export type EntityDef =
  | { type: 'husk'; tx: number; ty: number }
  | { type: 'wisp'; tx: number; ty: number }
  | { type: 'boots'; tx: number; ty: number }
  | { type: 'checkpoint'; tx: number; ty: number }
  | { type: 'spikes'; tx: number; ty: number; len: number }
  | { type: 'crumble'; tx: number; ty: number; len: number }
  | { type: 'hint'; tx: number; ty: number; text: string };

export interface ArenaDef {
  /** Column of the gate that slams shut behind the hero. */
  gateTx: number;
  /** Last interior column (a solid wall stands right of it). */
  endTx: number;
  /** Walking past this column starts Vael's cutscene. */
  triggerTx: number;
  /** Where the Bulwark stands (tile column, standing row). */
  bossTx: number;
  bossTy: number;
}

export interface LevelDef {
  id: string;
  title: string;
  widthTiles: number;
  heightTiles: number;
  spawn: { tx: number; ty: number };
  /** Paint the terrain. */
  build(b: GridBuilder): void;
  entities: EntityDef[];
  arena: ArenaDef;
}

/** Small helper for describing terrain as ranges instead of giant ASCII maps. */
export class GridBuilder {
  readonly cells: Cell[][];

  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.cells = Array.from({ length: height }, () => new Array<Cell>(width).fill(Cell.Empty));
  }

  /** Fill a rectangle [x0, x1) × [y0, y1). */
  fill(x0: number, x1: number, y0: number, y1: number, cell: Cell = Cell.Solid): this {
    for (let y = Math.max(0, y0); y < Math.min(this.height, y1); y++) {
      for (let x = Math.max(0, x0); x < Math.min(this.width, x1); x++) this.cells[y][x] = cell;
    }
    return this;
  }

  /** Solid ground from `surfaceRow` down to the bottom, columns [x0, x1). */
  ground(x0: number, x1: number, surfaceRow: number): this {
    return this.fill(x0, x1, surfaceRow, this.height);
  }

  /** A thin one-way ledge (jump up through it, land on top). */
  ledge(x: number, row: number, len: number): this {
    return this.fill(x, x + len, row, row + 1, Cell.Ledge);
  }
}
