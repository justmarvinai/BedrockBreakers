import { Mat } from '../art/materials';
import { ihash } from '../art/noise';
import { BIOME_LOOKS, COLORS } from '../art/ramps';
import { CRACK_VARIANTS } from '../art/sprites';
import { CLICK_MIN_INTERVAL, HOLD_HITS_PER_SEC, METERS_PER_TILE, SHAFT_W, SURFACE_AT, TICK_DT, TILE } from '../config';
import { Audio } from '../engine/audio';
import type { Display } from '../engine/display';
import type { Device } from '../engine/gl/device';
import { createTexture, updateTexture } from '../engine/gl/target';
import type { Input } from '../engine/input';
import type { LoopHandle } from '../engine/loop';
import { randomSeed } from '../engine/rng';
import { BASE_PICK_POWER, BASE_PICK_RADIUS } from '../game/balance';
import { biomeForRow, biomeIndexForRow, type BiomeDef } from '../game/biomes';
import { digTargets, type DigTarget } from '../game/digging';
import { LightGrid } from '../game/lightGrid';
import { tileDef } from '../game/tiles';
import { World } from '../game/world';
import { Frame, type Environment, type GridInfo, type Light } from '../render/frame';
import { QUALITY_ORDER, type QualityName } from '../render/quality';
import { UICanvas } from '../ui/canvas';
import { Interface } from '../ui/interface';
import { computeLayout, inside, type Layout } from '../ui/layout';
import { Assets } from '../view/assets';
import { Backdrop } from '../view/backdrop';
import { Camera } from '../view/camera';
import { dustColor, Fx } from '../view/fx';
import { TerrainView } from '../view/terrain';

export interface Settings {
  quality: QualityName | 'auto';
  banded: boolean;
  softGlow: boolean;
  /** Forced pixel scale, 0 = automatic. */
  scale: number;
  /** 0..1 */
  shake: number;
  muted: boolean;
}

/**
 * One running game: owns the world and everything that shows it, steps the
 * simulation and draws a frame. (From milestone 2 the rules move behind
 * `sim.step()`; for now the only rule is digging.)
 */
export class Session {
  world: World;
  camera: Camera;
  terrain: TerrainView;
  grid: LightGrid;
  readonly frame: Frame;
  readonly assets: Assets;
  readonly fx: Fx;
  readonly audio = new Audio();
  readonly ui = new Interface();
  private readonly canvas: UICanvas;
  private readonly backdrop: Backdrop;
  layout: Layout;
  private gridTex: WebGLTexture;
  private gridDirty = true;

  readonly settings: Settings = { quality: 'auto', banded: false, softGlow: false, scale: 0, shake: 1, muted: false };
  /** Set by boot; lets effects freeze the simulation for a moment. */
  loop: LoopHandle | null = null;

  pickPower = BASE_PICK_POWER;
  pickRadius = BASE_PICK_RADIUS;
  ticks = 0;
  /** Cell under the pointer, or null when the pointer is not over the shaft. */
  hover: { col: number; row: number } | null = null;
  targets: DigTarget[] = [];
  private digging = false;
  private holdTimer = 0;
  private clickCooldown = 0;

  /** Smoothed time between rendered frames, in milliseconds. */
  frameMs = 16.7;
  showOverlay = false;
  private autoWindow = 0;
  private autoFrames = 0;
  private autoGood = 0;
  private seconds = 0;

  constructor(
    readonly display: Display,
    readonly device: Device,
    readonly input: Input,
    seed: number = randomSeed(),
    world?: World,
  ) {
    this.frame = new Frame(device);
    this.assets = new Assets(device.gl);
    this.canvas = new UICanvas(this.frame, this.assets);
    this.backdrop = new Backdrop(this.assets);
    this.fx = new Fx(this.frame);
    this.layout = computeLayout(display.w, display.h);
    this.world = world ?? new World(seed);
    this.camera = new Camera(this.world);
    this.terrain = new TerrainView(device.gl, this.world);
    this.grid = new LightGrid(this.world);
    this.gridTex = createTexture(device.gl, 'rg8', this.grid.w, this.grid.h, true);
    this.resize();
    display.onResize = () => this.resize();
  }

  // ------------------------------------------------------------ settings

  setQuality(q: QualityName | 'auto'): void {
    this.settings.quality = q;
    this.frame.setQuality(q === 'auto' ? 'high' : q);
    this.autoWindow = 0;
    this.autoFrames = 0;
    this.autoGood = 0;
  }

  setBanded(on: boolean): void {
    this.settings.banded = on;
    this.frame.banded = on;
  }

  setSoftGlow(on: boolean): void {
    this.settings.softGlow = on;
    this.frame.softGlow = on;
  }

  setScale(scale: number): void {
    this.settings.scale = scale;
    this.display.setForcedScale(scale);
  }

  setShake(amount: number): void {
    this.settings.shake = amount;
    this.fx.shakeScale = amount;
    this.fx.flashScale = 0.4 + amount * 0.6;
  }

  setMuted(muted: boolean): void {
    this.settings.muted = muted;
    this.audio.setMuted(muted);
  }

  /** Lowers or raises the quality level when "Auto" is selected, from measured frame times. */
  private autoQuality(frameSeconds: number): void {
    if (this.settings.quality !== 'auto') return;
    this.autoWindow += frameSeconds;
    this.autoFrames++;
    if (this.autoFrames < 90) return;
    const avg = (this.autoWindow / this.autoFrames) * 1000;
    this.autoWindow = 0;
    this.autoFrames = 0;
    const i = QUALITY_ORDER.indexOf(this.frame.quality.name);
    if (avg > 22 && i > 0) {
      this.frame.setQuality(QUALITY_ORDER[i - 1]);
      this.autoGood = 0;
    } else if (avg < 12 && i < QUALITY_ORDER.indexOf('high')) {
      // only step back up after it has been comfortably fast for a while
      if (++this.autoGood >= 4) {
        this.frame.setQuality(QUALITY_ORDER[i + 1]);
        this.autoGood = 0;
      }
    } else {
      this.autoGood = 0;
    }
  }

  // ------------------------------------------------------------ state

  resize(): void {
    const d = this.display;
    this.layout = computeLayout(d.w, d.h);
    this.frame.resize(d.w, d.h, d.scale, d.deviceW, d.deviceH);
    this.syncColumns();
    this.camera.snap(d.h);
  }

  /** Only the ground that can be seen between the rail and the dock is baked. */
  private syncColumns(): void {
    const { play, shaftX } = this.layout;
    const c0 = Math.floor((play.x - shaftX) / TILE) - 2;
    const c1 = Math.floor((play.x + play.w - shaftX) / TILE) + 2;
    this.terrain.setColumns(c0, c1);
  }

  /** Depth of the dig front in meters. */
  get depth(): number {
    return (this.world.deepestDug + 1) * METERS_PER_TILE;
  }

  get biome(): BiomeDef {
    return biomeForRow(Math.max(0, this.world.deepestDug));
  }

  /** World pixel shown at the left edge of the view. */
  get camX(): number {
    return -this.layout.shaftX;
  }

  newWorld(seed: number = randomSeed()): void {
    this.world = new World(seed);
    this.camera = new Camera(this.world);
    this.terrain.reset();
    this.terrain = new TerrainView(this.device.gl, this.world);
    this.syncColumns();
    this.grid = new LightGrid(this.world);
    this.gridDirty = true;
    this.camera.snap(this.display.h);
  }

  /** Rebuilds everything derived from the tiles (after debug edits). */
  refresh(): void {
    this.terrain.reset();
    this.gridDirty = true;
    this.camera.snap(this.display.h);
  }

  // ------------------------------------------------------------ update

  /** One fixed simulation step (1/60 s). */
  update(): void {
    this.ticks++;
    this.seconds += TICK_DT;
    const input = this.input;
    if (input.gesture) this.audio.unlock();
    const inPlay = input.inside && inside(this.layout.play, input.x, input.y);

    this.keys();
    this.ui.build(this);
    this.camera.update(this.display.h, inPlay ? input.wheel : 0);

    if (inPlay) {
      const col = Math.floor((input.x + this.camX) / TILE);
      const row = Math.floor((input.y + this.camera.y) / TILE);
      this.hover = { col, row };
      this.targets = digTargets(this.world, col, row, this.pickRadius);
    } else {
      this.hover = null;
      this.targets = [];
    }

    // click = instant hit, hold = repeated hits
    this.clickCooldown -= TICK_DT;
    if (input.pressed) this.digging = inPlay;
    if (!input.down && !input.pressed) this.digging = false;
    if (this.digging && inPlay) {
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

    this.fx.update(this.world);
    this.ambientMotes();
  }

  private keys(): void {
    const input = this.input;
    if (input.keyPressed('KeyM')) this.setMuted(!this.settings.muted);
    if (input.keyPressed('F3')) this.showOverlay = !this.showOverlay;
    if (input.keyPressed('F4')) this.frame.debugView = (this.frame.debugView + 1) % Frame.DEBUG_VIEWS.length;
    // temporary test keys until the shop exists (milestone 2)
    if (input.keyPressed('BracketRight')) this.pickPower *= 2;
    if (input.keyPressed('BracketLeft')) this.pickPower = Math.max(1, this.pickPower / 2);
    if (input.keyPressed('Equal')) this.pickRadius = Math.min(6, this.pickRadius + 0.5);
    if (input.keyPressed('Minus')) this.pickRadius = Math.max(0, this.pickRadius - 0.5);
  }

  /** Applies one pick hit to the current targets. */
  private swing(): void {
    if (this.targets.length === 0 || !this.hover) return;
    this.camera.resetLook();
    let hardest = -1;
    let broke = false;
    for (const t of this.targets) {
      const mat = tileDef(this.world.tileAt(t.col, t.row)).material;
      const res = this.world.damage(t.col, t.row, this.pickPower * t.power);
      if (!res.hit) continue;
      const center = t.col === this.hover.col && t.row === this.hover.row;
      const cx = t.col * TILE + TILE / 2;
      const cy = t.row * TILE + TILE / 2;
      hardest = Math.max(hardest, mat === Mat.Rock ? 1 : 0.15);
      if (res.broken) {
        broke = true;
        this.terrain.dirtyTile(t.col, t.row);
        this.gridDirty = true;
        this.fx.breakTile(cx, cy, mat);
      } else if (center) {
        // sparks fly from where the pick actually landed
        this.fx.hit(this.input.x + this.camX, this.input.y + this.camera.y, mat);
      } else {
        this.fx.hit(cx, cy, mat);
      }
    }
    if (hardest >= 0) this.audio.dig(hardest);
    if (broke) this.audio.crumble(hardest);
  }

  /** A few drifting motes in open space near the view, so light has something to catch. */
  private ambientMotes(): void {
    if (this.ticks % 5 !== 0) return;
    const { play } = this.layout;
    const x = play.x + Math.random() * play.w + this.camX;
    const y = Math.random() * this.display.h + this.camera.y;
    const col = Math.floor(x / TILE);
    const row = Math.floor(y / TILE);
    if (row >= 0 && col >= 0 && col < this.world.cols && this.world.isOpen(col, row)) this.fx.motes(x, y);
  }

  // ------------------------------------------------------------ render

  private gridInfo(): GridInfo {
    return {
      texture: this.gridTex,
      originX: this.grid.originCol * TILE,
      originY: this.grid.originRow * TILE,
      widthPx: this.grid.w * TILE,
      heightPx: this.grid.h * TILE,
    };
  }

  render(alpha: number, frameSeconds: number): void {
    const { frame, display, device, assets, fx, input } = this;
    const gl = device.gl;
    this.frameMs += (frameSeconds * 1000 - this.frameMs) * 0.08;
    this.autoQuality(frameSeconds);

    const camY = this.camera.at(alpha);
    const camX = this.camX;
    const surfaceCamY = -Math.round(display.h * SURFACE_AT);

    const row0 = Math.floor(camY / TILE) - 1;
    const row1 = Math.floor((camY + display.h) / TILE) + 1;
    this.terrain.prepare(row0, row1, 1);
    if (this.gridDirty) {
      this.grid.compute();
      updateTexture(gl, this.gridTex, 'rg8', 0, 0, this.grid.w, this.grid.h, this.grid.data);
      this.gridDirty = false;
    }

    // ---- world
    frame.beginWorld(camX, camY, fx.shakeX, fx.shakeY);
    this.backdrop.draw(frame, camY, surfaceCamY, this.seconds, this.layout.play.x + this.layout.play.w * 0.8);
    this.terrain.draw(frame);
    frame.useTextures(assets.color, assets.aux, assets.w, assets.h);
    this.drawWorldSprites(alpha);
    frame.endWorld();

    // ---- light
    const lights: Light[] = [];
    const inPlay = input.inside && inside(this.layout.play, input.x, input.y);
    if (inPlay) {
      const flicker = 1 + Math.sin(this.seconds * 13) * 0.025 + Math.sin(this.seconds * 31) * 0.015;
      lights.push({ x: input.x + camX, y: input.y + camY, radius: 132, r: 1.0, g: 0.82, b: 0.56, intensity: 0.95 * flicker, height: 30, shadow: true });
    }
    // the work lamp on the headframe
    lights.push({ x: SHAFT_W / 2 - 17, y: -44, radius: 64, r: 1, g: 0.8, b: 0.5, intensity: 0.5, height: 24, shadow: false });
    fx.emit(lights);
    frame.lights(lights);

    const midRow = Math.floor((camY + display.h * 0.5) / TILE);
    const look = BIOME_LOOKS[biomeIndexForRow(midRow)];
    // the floor ambient fades toward the Crystal Caves, where darkness is the mechanic
    const dim = Math.min(1, Math.max(0.15, 1 - (midRow - 250) / 80));
    const env: Environment = { day: look.day, cave: look.cave, ambient: [0.25 * dim, 0.26 * dim, 0.33 * dim] };
    const grid = this.gridInfo();
    frame.resolve(grid, env);

    // ---- effects on top of the lit scene
    fx.dust.step(frameSeconds, this.seconds);
    frame.beginEffects();
    frame.external(() => fx.dust.draw(grid, env, dustColor(this.biome.wall), frame.banded));
    frame.external(() => fx.particles.draw(frame));
    this.drawSelection();
    frame.endEffects();
    frame.finish({ flash: fx.flash, chroma: fx.chroma, vignette: 0.5, grade: look.grade });

    // ---- interface
    frame.beginUI();
    this.canvas.begin();
    this.ui.draw(this.canvas, input.x, input.y, display.w, display.h);
    if (this.showOverlay) this.drawOverlay();
    if (input.inside) {
      // the pick's head sits on the pointer; the handle sticks out up and right
      if (inPlay) this.canvas.sprite('cursor_pick', input.x - 1, input.y - 10);
      else this.canvas.sprite('cursor_arrow', input.x, input.y);
    }
    frame.endUI();
  }

  /** Lit things that are not terrain: the headframe, tile damage, rock chips. */
  private drawWorldSprites(alpha: number): void {
    const { frame, assets, world } = this;
    const b = frame.batch;
    const ox = frame.originX;
    const oy = frame.originY;

    const hf = assets.rect('headframe');
    b.quad(Math.floor(SHAFT_W / 2 - hf.w / 2) - ox, -hf.h + 2 - oy, hf.w, hf.h, hf.x, hf.y, hf.x + hf.w, hf.y + hf.h, 1, 1, 1, 1, 0, 1, 1, 0);

    const r0 = Math.max(0, Math.floor(oy / TILE));
    const r1 = Math.min(world.rows - 1, Math.floor((oy + frame.th) / TILE));
    for (let r = r0; r <= r1; r++) {
      for (let c = 0; c < world.cols; c++) {
        const stage = world.crackStage(c, r);
        if (stage === 0) continue;
        const s = assets.rect(`crack_${stage - 1}_${ihash(c, r, world.seed) % CRACK_VARIANTS}`);
        b.quad(c * TILE - ox, r * TILE - oy, TILE, TILE, s.x, s.y, s.x + s.w, s.y + s.h, 1, 1, 1, 1, 0, 0, 1, 2);
      }
    }
    this.fx.chips.draw(frame, assets.rect('white'), alpha);
  }

  /** Brackets on what the next hit will damage. Drawn over the lit scene so they always read. */
  private drawSelection(): void {
    if (!this.hover || this.targets.length === 0) return;
    const { frame, assets } = this;
    frame.effectSprites('alpha');
    frame.useTextures(assets.color, null, assets.w, assets.h);
    const pulse = 0.75 + Math.sin(this.seconds * 6) * 0.2;
    for (const t of this.targets) {
      const center = t.col === this.hover.col && t.row === this.hover.row;
      const s = assets.rect(center ? 'select' : 'select_dot');
      const off = center ? -1 : 6;
      frame.batch.quad(t.col * TILE + off - frame.originX, t.row * TILE + off - frame.originY, s.w, s.h, s.x, s.y, s.x + s.w, s.y + s.h, 1, 1, 1, center ? pulse : 0.6, 0, 0.3, 0, 0);
    }
  }

  /** F3: numbers for developers and for judging performance on real hardware. */
  private drawOverlay(): void {
    const c = this.canvas;
    const { play } = this.layout;
    const d = this.display;
    const lines = [
      `${Math.round(1000 / Math.max(1, this.frameMs))} fps  ${this.frameMs.toFixed(1)} ms`,
      `view ${d.w}x${d.h} at ${d.scale}x`,
      `quality ${this.frame.quality.name}${this.settings.quality === 'auto' ? ' (auto)' : ''}`,
      `draw calls ${this.frame.batch.calls}  quads ${this.frame.batch.drawn}`,
      `chips ${this.fx.chips.count}  strips baked ${this.terrain.stripsBaked}`,
      `showing: ${Frame.DEBUG_VIEWS[this.frame.debugView]} (F4)`,
      this.device.caps.renderer.slice(0, 44),
    ];
    this.frame.batch.calls = 0;
    this.frame.batch.drawn = 0;
    const x = play.x + play.w - 8;
    lines.forEach((line, i) => c.text(line, x, 34 + i * 10, { outline: true, align: 'right', color: COLORS.cyan }));
  }
}
