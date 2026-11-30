import { TerrainBaker, type BakeSource } from '../art/bake';
import { CHUNK_ROWS, OUTER_COLS, TILE, WORLD_COLS } from '../config';
import { createTexture, updateTexture } from '../engine/gl/target';
import { biomeForRow } from '../game/biomes';
import { oreDef } from '../game/ores';
import { Tile, tileDef } from '../game/tiles';
import type { World } from '../game/world';
import { generateTile } from '../game/worldgen';
import type { Frame } from '../render/frame';

const CHUNK_W = (WORLD_COLS + OUTER_COLS * 2) * TILE;
const CHUNK_H = CHUNK_ROWS * TILE;
const LEFT = -OUTER_COLS * TILE;

interface Chunk {
  index: number;
  color: WebGLTexture;
  aux: WebGLTexture;
  /** Which tile rows of the chunk have been baked. */
  baked: boolean[];
  lastUsed: number;
}

/** How the baker sees the world: every cell answers, also outside the shaft. */
export function bakeSource(world: World): BakeSource {
  return {
    seed: world.seed,
    solid(col, row) {
      if (row < 0) return false;
      if (col < 0 || col >= world.cols || row >= world.rows) return true;
      return world.tiles[row * world.cols + col] !== Tile.Air;
    },
    ground(col, row) {
      if (col >= 0 && col < world.cols && row >= 0 && row < world.rows) {
        const t = world.tiles[row * world.cols + col];
        if (t !== Tile.Air) return tileDef(t).material;
      }
      return tileDef(generateTile(world.seed, col, Math.max(0, row))).material;
    },
    wall(row) {
      return biomeForRow(row).wall;
    },
    ore(col, row) {
      if (col < 0 || col >= world.cols || row < 0 || row >= world.rows) return null;
      const id = tileDef(world.tiles[row * world.cols + col]).ore;
      return id ? oreDef(id) : null;
    },
  };
}

/**
 * Terrain on the GPU: the world is baked on the CPU in chunks of CHUNK_ROWS
 * tile rows (see art/bake.ts) and kept as texture pairs. Visible chunks are
 * baked at once, the ones just below the view a strip per frame, and a
 * broken tile only re-bakes the pixels around it.
 */
export class TerrainView {
  private readonly chunks = new Map<number, Chunk>();
  private readonly baker: TerrainBaker;
  private frameNo = 0;
  /** Strips baked since the counter was last read (debug overlay). */
  stripsBaked = 0;
  /** Texture-space pixel columns that are kept baked (what the view can show). */
  private x0 = 0;
  private x1 = CHUNK_W;

  constructor(
    private readonly gl: WebGL2RenderingContext,
    world: World,
  ) {
    this.baker = new TerrainBaker(bakeSource(world));
  }

  private chunk(index: number): Chunk {
    let c = this.chunks.get(index);
    if (!c) {
      const gl = this.gl;
      const empty = new Uint8Array(CHUNK_W * CHUNK_H * 4);
      c = {
        index,
        color: createTexture(gl, 'rgba8', CHUNK_W, CHUNK_H, false, empty),
        aux: createTexture(gl, 'rgba8', CHUNK_W, CHUNK_H, false, empty),
        baked: new Array<boolean>(CHUNK_ROWS).fill(false),
        lastUsed: this.frameNo,
      };
      this.chunks.set(index, c);
    }
    return c;
  }

  private upload(c: Chunk, x: number, y: number, w: number, h: number): void {
    const out = this.baker.bake(LEFT + x, c.index * CHUNK_H + y, w, h);
    updateTexture(this.gl, c.color, 'rgba8', x, y, w, h, out.color);
    updateTexture(this.gl, c.aux, 'rgba8', x, y, w, h, out.aux);
  }

  /**
   * Tells the view which world columns can be on screen. Only those are
   * baked; a wider window re-bakes everything once.
   */
  setColumns(col0: number, col1: number): void {
    const x0 = Math.max(0, (col0 + OUTER_COLS) * TILE);
    const x1 = Math.min(CHUNK_W, (col1 + 1 + OUTER_COLS) * TILE);
    if (x0 === this.x0 && x1 === this.x1) return;
    this.x0 = x0;
    this.x1 = x1;
    this.reset();
  }

  private bakeStrip(c: Chunk, strip: number): void {
    this.upload(c, this.x0, strip * TILE, this.x1 - this.x0, TILE);
    c.baked[strip] = true;
    this.stripsBaked++;
  }

  /**
   * Ensures everything between two world rows is baked. Rows inside
   * [row0, row1] are done immediately; up to `budget` strips of the rows
   * below are prepared ahead so scrolling never waits.
   */
  prepare(row0: number, row1: number, budget: number): void {
    this.frameNo++;
    const first = Math.floor(row0 / CHUNK_ROWS);
    const last = Math.floor(row1 / CHUNK_ROWS);
    for (let i = first; i <= last; i++) {
      const c = this.chunk(i);
      c.lastUsed = this.frameNo;
      for (let s = 0; s < CHUNK_ROWS; s++) {
        const row = i * CHUNK_ROWS + s;
        if (!c.baked[s] && row >= row0 - 1 && row <= row1 + 1) this.bakeStrip(c, s);
      }
    }
    // look ahead: finish the visible chunks, then the next two below
    for (let i = first; i <= last + 2 && budget > 0; i++) {
      const c = this.chunk(i);
      c.lastUsed = this.frameNo;
      for (let s = 0; s < CHUNK_ROWS && budget > 0; s++) {
        if (!c.baked[s]) {
          this.bakeStrip(c, s);
          budget--;
        }
      }
    }
    // drop chunks that have not been near the view for a while
    for (const [index, c] of this.chunks) {
      if (this.frameNo - c.lastUsed > 600) {
        this.gl.deleteTexture(c.color);
        this.gl.deleteTexture(c.aux);
        this.chunks.delete(index);
      }
    }
  }

  /** A tile changed: re-bake it and its neighbors (edges depend on them). */
  dirtyTile(col: number, row: number): void {
    const x0 = Math.max(this.x0, (col - 1 + OUTER_COLS) * TILE);
    const xw = Math.min(this.x1, (col + 2 + OUTER_COLS) * TILE) - x0;
    if (xw <= 0) return;
    const y0 = (row - 1) * TILE;
    const size = TILE * 3;
    const first = Math.floor(y0 / CHUNK_H);
    const last = Math.floor((y0 + size - 1) / CHUNK_H);
    for (let i = first; i <= last; i++) {
      const c = this.chunks.get(i);
      if (!c) continue;
      const top = Math.max(y0, i * CHUNK_H);
      const bottom = Math.min(y0 + size, (i + 1) * CHUNK_H);
      // only touch strips that are already baked; the rest will bake fresh later
      const s0 = Math.floor((top - i * CHUNK_H) / TILE);
      const s1 = Math.floor((bottom - 1 - i * CHUNK_H) / TILE);
      for (let s = s0; s <= s1; s++) {
        if (!c.baked[s]) continue;
        const yy = Math.max(top, i * CHUNK_H + s * TILE) - i * CHUNK_H;
        const hh = Math.min(bottom, i * CHUNK_H + (s + 1) * TILE) - i * CHUNK_H - yy;
        this.upload(c, x0, yy, xw, hh);
      }
    }
  }

  /** Forgets everything (new world, context restored). */
  reset(): void {
    for (const c of this.chunks.values()) {
      this.gl.deleteTexture(c.color);
      this.gl.deleteTexture(c.aux);
    }
    this.chunks.clear();
  }

  /** Draws the chunks that intersect the frame's world target. Call inside the world pass. */
  draw(frame: Frame): void {
    const top = frame.originY;
    const bottom = frame.originY + frame.th;
    const first = Math.floor(top / CHUNK_H);
    const last = Math.floor((bottom - 1) / CHUNK_H);
    for (let i = first; i <= last; i++) {
      const c = this.chunks.get(i);
      if (!c) continue;
      frame.useTextures(c.color, c.aux, CHUNK_W, CHUNK_H);
      frame.batch.quad(LEFT - frame.originX, i * CHUNK_H - frame.originY, CHUNK_W, CHUNK_H, 0, 0, CHUNK_W, CHUNK_H, 1, 1, 1, 1, 0, 1, 1, 0);
    }
  }
}
