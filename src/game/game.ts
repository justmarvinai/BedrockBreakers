import {
  CLICK_MIN_INTERVAL,
  HOLD_HITS_PER_SEC,
  METERS_PER_TILE,
  TICK_DT,
  TILE,
  VIEW_H,
  VIEW_W,
  VIEW_X,
  WORLD_COLS,
} from '../config';
import { Darkness } from '../engine/darkness';
import type { Gfx } from '../engine/gfx';
import type { Input } from '../engine/input';
import { randomSeed } from '../engine/rng';
import { C } from '../palette';
import { renderDepthMeter } from '../ui/depthMeter';
import { renderHud } from '../ui/hud';
import { Panel } from '../ui/panel';
import { BASE_PICK_POWER, BASE_PICK_RADIUS, darknessBelowFront } from './balance';
import { biomeForRow, type BiomeDef } from './biomes';
import { Camera } from './camera';
import { digTargets, type DigTarget } from './digging';
import { renderTiles } from './render';
import { World } from './world';

const FLASH_TICKS = 3;

/** The running game: owns the world and steps / draws every system. */
export class Game {
  world: World;
  camera: Camera;
  readonly panel: Panel;
  private readonly darkness = new Darkness();

  /** Pick stats. Fixed (plus dev keys) until upgrades arrive in milestone 3. */
  pickPower = BASE_PICK_POWER;
  pickRadius = BASE_PICK_RADIUS;

  ticks = 0;
  /** Cell under the pointer, or null when the pointer is outside the view. */
  hover: { col: number; row: number } | null = null;
  /** Tiles the next pick hit would damage. */
  targets: DigTarget[] = [];
  /** Tile index -> ticks left of the white hit flash. */
  private readonly flashes = new Map<number, number>();
  private digging = false;
  private holdTimer = 0;
  private clickCooldown = 0;

  constructor(
    private readonly input: Input,
    readonly cols: number = WORLD_COLS,
    seed: number = randomSeed(),
  ) {
    this.world = new World(seed, cols);
    this.camera = new Camera(this.world);
    this.panel = new Panel(this);
  }

  /** Depth of the dig front in meters. */
  get depth(): number {
    return (this.world.deepestDug + 1) * METERS_PER_TILE;
  }

  get biome(): BiomeDef {
    return biomeForRow(Math.max(0, this.world.deepestDug));
  }

  newWorld(seed: number = randomSeed()): void {
    this.world = new World(seed, this.cols);
    this.camera = new Camera(this.world);
    this.flashes.clear();
  }

  /** One fixed simulation step (1/60 s). */
  update(): void {
    this.ticks++;
    const input = this.input;
    const inView = input.over(VIEW_X, 0, VIEW_W, VIEW_H);

    this.panel.update(input);
    this.devKeys();
    this.camera.update(input, inView);

    if (inView) {
      const col = Math.floor((input.x - VIEW_X + this.camera.px) / TILE);
      const row = Math.floor((input.y + this.camera.py) / TILE);
      this.hover = { col, row };
      this.targets = digTargets(this.world, col, row, this.pickRadius);
    } else {
      this.hover = null;
      this.targets = [];
    }

    // click = instant hit, hold = repeated hits
    this.clickCooldown -= TICK_DT;
    if (input.pressed) this.digging = inView;
    if (!input.down && !input.pressed) this.digging = false;
    if (this.digging && inView) {
      if (input.pressed) {
        if (this.clickCooldown <= 0) {
          this.swing();
          this.clickCooldown = CLICK_MIN_INTERVAL;
        }
        this.holdTimer = 0;
      } else {
        this.holdTimer += TICK_DT;
        if (this.holdTimer >= 1 / HOLD_HITS_PER_SEC) {
          this.holdTimer -= 1 / HOLD_HITS_PER_SEC;
          this.swing();
        }
      }
    } else {
      this.holdTimer = 0;
    }

    for (const [i, t] of this.flashes) {
      if (t <= 1) this.flashes.delete(i);
      else this.flashes.set(i, t - 1);
    }
  }

  /** Applies one pick hit to the current targets. */
  private swing(): void {
    if (this.targets.length === 0) return;
    this.camera.resetLook();
    for (const t of this.targets) {
      const res = this.world.damage(t.col, t.row, this.pickPower * t.power);
      if (res.hit && !res.broken) this.flashes.set(t.row * this.world.cols + t.col, FLASH_TICKS);
    }
  }

  /** Temporary tuning keys until the upgrade shop exists (milestone 3). */
  private devKeys(): void {
    const input = this.input;
    if (input.keyPressed('BracketRight')) this.pickPower *= 2;
    if (input.keyPressed('BracketLeft')) this.pickPower = Math.max(1, this.pickPower / 2);
    if (input.keyPressed('Equal')) this.pickRadius = Math.min(6, this.pickRadius + 0.5);
    if (input.keyPressed('Minus')) this.pickRadius = Math.max(0, this.pickRadius - 0.5);
  }

  render(g: Gfx): void {
    const camX = this.camera.px;
    const camY = this.camera.py;
    g.clear(C.black);

    renderTiles(
      g,
      this.world,
      { x: VIEW_X, y: 0, w: VIEW_W, h: VIEW_H, camX, camY },
      this.ticks * TICK_DT,
      this.flashes,
    );

    // the unexplored rock below the dig front fades into darkness
    const frontY = (this.world.deepestDug + 1) * TILE;
    const depth = this.depth;
    this.darkness.apply(g.ctx, VIEW_X, 0, VIEW_W, VIEW_H, camX, camY, (wy) =>
      darknessBelowFront((wy - frontY) / TILE, depth),
    );

    // what the next hit will damage
    if (this.hover) {
      const { col, row } = this.hover;
      for (const t of this.targets) {
        const center = t.col === col && t.row === row;
        g.spr(center ? 'sel' : 'sel_dot', VIEW_X + t.col * TILE - camX, t.row * TILE - camY);
      }
    }

    renderHud(g, this);
    renderDepthMeter(g, this.world);
    this.panel.render(g);

    // software cursor, drawn inside the low-res buffer so it matches the art
    const input = this.input;
    if (input.inside) {
      // the pick's head sits on the pointer; the handle sticks out up and right
      if (input.over(VIEW_X, 0, VIEW_W, VIEW_H)) g.spr('cursor_pick', input.x - 1, input.y - 8);
      else g.spr('cursor_arrow', input.x, input.y);
    }
  }
}
