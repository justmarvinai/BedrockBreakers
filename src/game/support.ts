import { ANCHOR, LOOSE, RIGID } from './tiles';
import type { World } from './world';

/**
 * What holds the rock up.
 *
 * The rule: a rock tile is supported if an unbroken chain of rock tiles
 * connects it to solid ground. Solid ground is everything below the deepest
 * dug row, rock that rests directly on a rubble pile, and the Heart (an
 * anchor: it holds wherever it is). The shaft walls do not count: rock
 * cannot hang from them. Rubble never needs support (it just
 * falls and pours), and it only carries what stands on top of it, never
 * sideways and never from above.
 *
 * Three questions are answered here, all by walking the grid:
 *   analyze()      which rock tiles have nothing under them right now
 *   whatFalls()    which would lose their support if one tile were removed
 *   stress()       for every tile at once: how much would fall without it
 * Pure logic; the collapse code and the views read the results.
 */
export class Support {
  private readonly mark: Uint8Array;
  private readonly queue: Int32Array;

  /** analyze(): cells of unsupported rock, top row first. Valid up to `looseCount`. */
  readonly loose: Int32Array;
  looseCount = 0;

  /** whatFalls(): the cells, how many, and their total HP. */
  readonly falls: Int32Array;
  fallCount = 0;
  fallMass = 0;
  /** 1 for every cell in `falls` (for drawing the outline). */
  readonly fallMask: Uint8Array;

  /** stress(): tiles that would fall if this one were removed (0 = it holds nothing alone). */
  readonly load: Int32Array;
  /** stress(): 1 for rock that hangs on a single tile somewhere. */
  readonly risk: Uint8Array;
  private stressVersion = -1;
  private disc: Int32Array | null = null;
  private low: Int32Array | null = null;
  private parent: Int32Array | null = null;
  private size: Int32Array | null = null;
  private order: Int32Array | null = null;
  private stackK: Uint8Array | null = null;
  private cut: Uint8Array | null = null;

  constructor(private readonly world: World) {
    const n = world.cols * world.rows;
    this.mark = new Uint8Array(n);
    this.queue = new Int32Array(n);
    this.loose = new Int32Array(n);
    this.falls = new Int32Array(n);
    this.fallMask = new Uint8Array(n);
    this.load = new Int32Array(n);
    this.risk = new Uint8Array(n);
  }

  /** The last row that has to be looked at: one below the deepest dug row. All of it is solid ground. */
  private limit(): number {
    return Math.min(this.world.rows - 1, this.world.deepestDug + 1);
  }

  /** Does rock at cell `i` stand on a rubble pile? `skip`: a cell to treat as already gone. */
  private onRubble(i: number, skip: number): boolean {
    const { tiles, cols } = this.world;
    let below = i + cols;
    if (!LOOSE[tiles[below]] || below === skip) return false;
    if (skip < 0 || skip % cols !== i % cols || skip < below) return true;
    // the removed cell may be further down the same pile: then the pile sinks and carries nothing
    while (LOOSE[tiles[below]]) {
      if (below === skip) return false;
      below += cols;
    }
    return true;
  }

  /** Marks every supported rock cell. `skip`: a cell to treat as open (-1 for none). */
  private flood(skip: number): number {
    const { tiles, cols } = this.world;
    const { mark, queue } = this;
    const last = this.limit();
    mark.fill(0, 0, (last + 1) * cols);
    let tail = 0;
    // solid ground: the row below everything that was ever dug
    for (let i = last * cols; i < (last + 1) * cols; i++) {
      if (RIGID[tiles[i]] && i !== skip) {
        mark[i] = 1;
        queue[tail++] = i;
      }
    }
    // rock standing on rubble, and anchors
    for (let i = 0; i < last * cols; i++) {
      if (RIGID[tiles[i]] && i !== skip && (ANCHOR[tiles[i]] || this.onRubble(i, skip))) {
        mark[i] = 1;
        queue[tail++] = i;
      }
    }
    for (let head = 0; head < tail; head++) {
      const i = queue[head];
      const col = i % cols;
      const up = i - cols;
      const down = i + cols;
      if (up >= 0 && !mark[up] && RIGID[tiles[up]] && up !== skip) {
        mark[up] = 1;
        queue[tail++] = up;
      }
      if (down < (last + 1) * cols && !mark[down] && RIGID[tiles[down]] && down !== skip) {
        mark[down] = 1;
        queue[tail++] = down;
      }
      if (col > 0 && !mark[i - 1] && RIGID[tiles[i - 1]] && i - 1 !== skip) {
        mark[i - 1] = 1;
        queue[tail++] = i - 1;
      }
      if (col < cols - 1 && !mark[i + 1] && RIGID[tiles[i + 1]] && i + 1 !== skip) {
        mark[i + 1] = 1;
        queue[tail++] = i + 1;
      }
    }
    return last;
  }

  /** Finds the rock that nothing holds up right now. Returns how many tiles. */
  analyze(): number {
    const { tiles, cols } = this.world;
    const last = this.flood(-1);
    let n = 0;
    for (let i = 0; i < (last + 1) * cols; i++) if (RIGID[tiles[i]] && !this.mark[i]) this.loose[n++] = i;
    this.looseCount = n;
    return n;
  }

  /**
   * What would come down if the tile at (col, row) were removed. Fills
   * `falls`, `fallCount`, `fallMass` and `fallMask`; returns the count. Rock
   * that is already unsupported is included: it is about to fall anyway.
   */
  whatFalls(col: number, row: number): number {
    const w = this.world;
    for (let k = 0; k < this.fallCount; k++) this.fallMask[this.falls[k]] = 0;
    this.fallCount = 0;
    this.fallMass = 0;
    if (!w.inBounds(col, row) || row > this.limit()) return 0;
    const skip = row * w.cols + col;
    if (w.tiles[skip] === 0) return 0;
    const last = this.flood(skip);
    let n = 0;
    let mass = 0;
    for (let i = 0; i < (last + 1) * w.cols; i++) {
      if (!RIGID[w.tiles[i]] || this.mark[i] || i === skip) continue;
      this.falls[n++] = i;
      this.fallMask[i] = 1;
      mass += w.hpOf(w.tiles[i], Math.floor(i / w.cols));
    }
    this.fallCount = n;
    this.fallMass = mass;
    return n;
  }

  /** Forgets the last whatFalls() answer (nothing is hovered). */
  clearFalls(): void {
    for (let k = 0; k < this.fallCount; k++) this.fallMask[this.falls[k]] = 0;
    this.fallCount = 0;
    this.fallMass = 0;
  }

  /**
   * The stress view: for every rock tile, how many others hang on it alone
   * (`load`), and whether it hangs on a single tile itself (`risk`). One
   * depth-first walk finds all of these "keystones" at once: they are the
   * articulation points of the graph of touching rock tiles, seen from the
   * ground. Cached until the world changes.
   */
  stress(): void {
    const w = this.world;
    if (this.stressVersion === w.version) return;
    this.stressVersion = w.version;
    const { tiles, cols } = w;
    const n = cols * w.rows;
    const disc = (this.disc ??= new Int32Array(n));
    const low = (this.low ??= new Int32Array(n));
    const parent = (this.parent ??= new Int32Array(n));
    const size = (this.size ??= new Int32Array(n));
    const order = (this.order ??= new Int32Array(n));
    const stackK = (this.stackK ??= new Uint8Array(n));
    const cut = (this.cut ??= new Uint8Array(n));
    const stack = this.queue;
    const { load, risk } = this;
    const last = this.limit();
    const end = (last + 1) * cols;
    disc.fill(0, 0, end);
    load.fill(0, 0, end);
    risk.fill(0, 0, end);
    cut.fill(0, 0, end);

    const anchored = (i: number): boolean => i >= last * cols || ANCHOR[tiles[i]] === 1 || this.onRubble(i, -1);
    let time = 0;
    let count = 0;
    for (let root = 0; root < end; root++) {
      if (disc[root] !== 0 || !RIGID[tiles[root]] || !anchored(root)) continue;
      // every anchor touches the ground, which is "discovered at time 0"
      disc[root] = ++time;
      low[root] = 0;
      parent[root] = -1;
      size[root] = 1;
      stackK[root] = 0;
      order[count++] = root;
      let top = 0;
      stack[0] = root;
      while (top >= 0) {
        const v = stack[top];
        const k = stackK[v]++;
        if (k < 4) {
          const col = v % cols;
          let u = -1;
          if (k === 0) u = v - cols;
          else if (k === 1) u = v + cols < end ? v + cols : -1;
          else if (k === 2) u = col > 0 ? v - 1 : -1;
          else u = col < cols - 1 ? v + 1 : -1;
          if (u < 0 || !RIGID[tiles[u]]) continue;
          if (disc[u] === 0) {
            parent[u] = v;
            disc[u] = ++time;
            low[u] = anchored(u) ? 0 : time;
            size[u] = 1;
            stackK[u] = 0;
            order[count++] = u;
            stack[++top] = u;
          } else if (u !== parent[v] && disc[u] < low[v]) {
            low[v] = disc[u];
          }
          continue;
        }
        top--;
        const p = parent[v];
        if (p < 0) continue;
        if (low[v] < low[p]) low[p] = low[v];
        size[p] += size[v];
        if (low[v] >= disc[p]) {
          // nothing in v's branch reaches around p: without p, all of it falls
          load[p] += size[v];
          cut[v] = 1;
        }
      }
    }
    // a tile is at risk if its branch was cut off, or its parent's was
    for (let k = 0; k < count; k++) {
      const v = order[k];
      const p = parent[v];
      risk[v] = cut[v] || (p >= 0 && risk[p]) ? 1 : 0;
    }
  }
}
