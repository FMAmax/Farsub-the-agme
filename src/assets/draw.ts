/** Tiny helpers for drawing pixel-art placeholders onto canvas textures. */
export type Ctx = CanvasRenderingContext2D;

export const px = (ctx: Ctx, color: string, x: number, y: number, w = 1, h = 1): void => {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
};
