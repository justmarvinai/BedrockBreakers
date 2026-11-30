import type { AtlasRect } from '../art/atlas';
import { Mat, isStone } from '../art/materials';
import { STREAK_VARIANTS } from '../art/sprites';
import { TILE } from '../config';
import { biomeForRow } from '../game/biomes';
import type { Collapse } from '../game/collapse';
import type { Sim } from '../game/sim';
import { tileDef } from '../game/tiles';
import type { Frame } from '../render/frame';
import type { Assets } from './assets';
import type { TerrainView } from './terrain';

/** Where the picture of a piece of rock is on the terrain texture. */
interface Piece {
  col: number;
  row: number;
  /** `terrain.stampOf(row)` when the piece came loose: the picture is gone once the row is re-baked. */
  stamp: number;
  tile: number;
}

/**
 * Draws rock on the move: trembling, falling, and lying where it landed
 * until the terrain underneath is redrawn.
 *
 * Baking terrain is slow, so a falling mass is never re-baked. Instead the
 * pixels it already has on the terrain texture are drawn again at the place
 * each piece has reached, and the rows they came from are re-baked only
 * afterwards (TerrainView keeps them "stale" until then). Three things keep
 * the illusion together while a row is stale:
 *
 *   holes     where a piece left, a square of back wall hides the old rock
 *   pieces    every body in the air, drawn from its old place
 *   resting   a piece that landed and stayed, until its row is redrawn as rubble
 *
 * A piece that lands and moves on (rubble sliding off a ledge) keeps the
 * picture it had, so it never shows a hole. If a picture is not available
 * (the row was off screen), a plain block of the material is drawn instead.
 */
export class DebrisView {
  private readonly flying = new Map<number, Piece>();
  private readonly resting = new Map<number, Piece>();
  private readonly holes = new Set<number>();
  /** Per world row: how many bodies in the air still need its old picture. */
  private readonly locks: Int32Array;
  private readonly fallback: { x: number; y: number; stone: boolean }[] = [];
  private readonly topY: Float32Array;
  private readonly topSpeed: Float32Array;
  private readonly holeSoil: AtlasRect;
  private readonly holeRock: AtlasRect;
  private readonly blockSoil: AtlasRect;
  private readonly blockRock: AtlasRect;
  private readonly streak: AtlasRect;
  private frameNo = 0;

  constructor(
    private readonly assets: Assets,
    private readonly cols: number,
    rows: number,
  ) {
    this.locks = new Int32Array(rows);
    this.topY = new Float32Array(cols);
    this.topSpeed = new Float32Array(cols);
    this.holeSoil = assets.rect('hole_soil');
    this.holeRock = assets.rect('hole_rock');
    this.blockSoil = assets.rect('block_soil');
    this.blockRock = assets.rect('block_rock');
    this.streak = assets.rect('streak');
  }

  /** May this row's terrain be redrawn? Not while something in the air is still drawn from it. */
  readonly locked = (row: number): boolean => row >= 0 && row < this.locks.length && this.locks[row] > 0;

  /** Number of pieces being drawn by hand right now (debug overlay). */
  get count(): number {
    return this.flying.size + this.resting.size;
  }

  /** Takes in what happened to the bodies this tick. Call once per simulation step. */
  track(collapse: Collapse, terrain: TerrainView): void {
    const cols = this.cols;
    for (let k = 0; k < collapse.releasedCount; k++) {
      const uid = collapse.released[k * 3];
      const cell = collapse.released[k * 3 + 1];
      const tile = collapse.released[k * 3 + 2];
      const row = Math.floor(cell / cols);
      // rubble that moves on before its row was redrawn keeps the picture it arrived with
      let piece = this.resting.get(cell);
      if (piece) this.resting.delete(cell);
      else piece = { col: cell - row * cols, row, stamp: terrain.stampOf(row), tile };
      this.flying.set(uid, piece);
      this.locks[piece.row]++;
      if (terrain.stampOf(row) !== 0) this.holes.add(cell);
    }
    for (let k = 0; k < collapse.landedCount; k++) {
      const uid = collapse.landed[k * 3];
      const cell = collapse.landed[k * 3 + 1];
      const piece = this.flying.get(uid);
      if (!piece) continue;
      this.flying.delete(uid);
      this.locks[piece.row]--;
      if (collapse.landed[k * 3 + 2] === 1) {
        this.resting.set(cell, piece);
        this.holes.delete(cell);
      }
    }
  }

  private piece(frame: Frame, terrain: TerrainView, p: Piece, x: number, y: number, flash: number): void {
    if (terrain.blit(frame, p.col, p.row, p.stamp, x, y, flash)) return;
    this.fallback.push({ x, y, stone: isStone(tileDef(p.tile).material) });
  }

  /**
   * Draws everything into the world pass, on top of the terrain.
   * `alpha`: how far the frame is between two ticks.
   */
  draw(frame: Frame, sim: Sim, terrain: TerrainView, alpha: number): void {
    const { assets, cols } = this;
    const collapse = sim.collapse;
    const top = frame.originY - TILE;
    const bottom = frame.originY + frame.th;
    const row0 = Math.max(0, Math.floor(top / TILE));
    const row1 = Math.min(sim.world.rows - 1, Math.floor(bottom / TILE));
    this.frameNo++;
    this.fallback.length = 0;

    // ---- back wall where pieces left, until the terrain shows it by itself
    if (this.holes.size > 0) {
      frame.useTextures(assets.color, assets.aux, assets.w, assets.h);
      for (const cell of this.holes) {
        const row = Math.floor(cell / cols);
        if (!terrain.isStale(row)) {
          this.holes.delete(cell);
          continue;
        }
        if (row < row0 || row > row1) continue;
        const s = biomeForRow(row).wall === Mat.Rock ? this.holeRock : this.holeSoil;
        const x = (cell - row * cols) * TILE - frame.originX;
        frame.batch.quad(x, row * TILE - frame.originY, TILE, TILE, s.x, s.y, s.x + s.w, s.y + s.h, 1, 1, 1, 1, 0, 0, 1, 1);
      }
    }

    // ---- rubble that landed, until its row is redrawn
    for (const [cell, p] of this.resting) {
      const row = Math.floor(cell / cols);
      if (!terrain.isStale(row)) {
        this.resting.delete(cell);
        continue;
      }
      if (row < row0 || row > row1) continue;
      this.piece(frame, terrain, p, (cell - row * cols) * TILE, row * TILE, 0);
    }

    // ---- rock that is about to go: the whole mass shivers, harder as its time runs out
    if (collapse.unstableCount > 0) {
      const step = this.frameNo >> 1;
      for (let row = row0; row <= row1; row++) {
        const stamp = terrain.stampOf(row);
        if (stamp === 0) continue;
        for (let col = 0; col < cols; col++) {
          const left = collapse.unstable[row * cols + col];
          if (left === 0) continue;
          const hard = left < 14;
          const jx = ((step + row) % 3) - 1;
          const jy = hard ? ((step * 7 + col) % 3) - 1 : 0;
          terrain.blit(frame, col, row, stamp, col * TILE + jx, row * TILE + jy, hard ? 0.06 : 0);
        }
      }
    }

    // ---- bodies in the air
    const b = collapse.bodies;
    this.topY.fill(1e9);
    for (let i = 0; i < b.count; i++) {
      const y = b.py[i] + (b.y[i] - b.py[i]) * alpha;
      if (y < top - TILE || y > bottom) continue;
      const p = this.flying.get(b.uid[i]);
      if (!p) continue;
      const x = b.px[i] + (b.x[i] - b.px[i]) * alpha;
      this.piece(frame, terrain, p, Math.round(x), Math.round(y), 0);
      const col = b.col[i];
      if (y < this.topY[col]) {
        this.topY[col] = y;
        this.topSpeed[col] = b.vy[i];
      }
    }

    // ---- pieces without a picture
    if (this.fallback.length > 0) {
      frame.useTextures(assets.color, assets.aux, assets.w, assets.h);
      for (const f of this.fallback) {
        const s = f.stone ? this.blockRock : this.blockSoil;
        frame.batch.quad(f.x - frame.originX, f.y - frame.originY, TILE, TILE, s.x, s.y, s.x + s.w, s.y + s.h, 1, 1, 1, 1, 0, 0, 1, 0);
      }
    }
  }

  /**
   * Speed blur above the top of every falling column. Call in the effects
   * pass with alpha blending and the atlas bound; uses what `draw` found.
   */
  streaks(frame: Frame, r: number, g: number, b: number): void {
    const s = this.streak;
    for (let col = 0; col < this.cols; col++) {
      if (this.topY[col] > 1e8) continue;
      const strength = Math.min(1, (this.topSpeed[col] - 120) / 380);
      if (strength <= 0) continue;
      const h = Math.round(s.h * (0.5 + strength * 0.5));
      const sx = s.x + (col % STREAK_VARIANTS) * TILE;
      frame.batch.quad(
        col * TILE - frame.originX, Math.round(this.topY[col]) - h - frame.originY, TILE, h,
        sx, s.y + s.h - h, sx + TILE, s.y + s.h,
        r, g, b, 0.4 * strength,
        0, 0, 0, 0,
      );
    }
  }
}
