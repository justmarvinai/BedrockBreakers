import { Mat } from '../art/materials';
import { ihash } from '../art/noise';
import { oreAt } from '../art/ore';
import { BIOME_LOOKS, COLORS } from '../art/ramps';
import { CRACK_VARIANTS, PICK_ANGLES, PICK_PIVOT, PICK_TIP } from '../art/sprites';
import { METERS_PER_TILE, SHAFT_W, SURFACE_AT, TICK_DT, TICK_HZ, TILE } from '../config';
import { Audio } from '../engine/audio';
import type { Display } from '../engine/display';
import type { Device } from '../engine/gl/device';
import { createTexture, updateTexture } from '../engine/gl/target';
import type { Input } from '../engine/input';
import type { LoopHandle } from '../engine/loop';
import { randomSeed } from '../engine/rng';
import { FLAG_EVERY_M, flagReward } from '../game/balance';
import { biomeForRow, biomeIndexForRow, type BiomeDef } from '../game/biomes';
import type { DigTarget } from '../game/digging';
import { formatCash } from '../game/format';
import { GemState } from '../game/gems';
import { LightGrid } from '../game/lightGrid';
import { oreDef } from '../game/ores';
import { clearSave, serialize, writeSave } from '../game/save';
import type { UpgradeId } from '../game/shop';
import { Sim } from '../game/sim';
import { tileDef } from '../game/tiles';
import type { World } from '../game/world';
import type { KeyValueStore } from '../platform/storage';
import { Frame, type Environment, type GridInfo, type Light } from '../render/frame';
import { QUALITY_ORDER, type QualityName } from '../render/quality';
import { UICanvas } from '../ui/canvas';
import { Floaters } from '../ui/floaters';
import { Interface } from '../ui/interface';
import { t } from '../ui/strings';
import { computeLayout, inside, type Layout } from '../ui/layout';
import { Assets } from '../view/assets';
import { Backdrop } from '../view/backdrop';
import { Camera } from '../view/camera';
import { EntityView } from '../view/entities';
import { dustColor, Fx } from '../view/fx';
import { TerrainView } from '../view/terrain';

const AUTOSAVE_TICKS = 10 * TICK_HZ;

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
 * One running game on screen. The rules live in `Sim`; this class feeds it
 * the player's input once per tick, turns the events it reports into effects
 * and sound, and draws a frame.
 */
export class Session {
  sim: Sim;
  camera: Camera;
  terrain: TerrainView;
  grid: LightGrid;
  readonly frame: Frame;
  readonly assets: Assets;
  readonly fx: Fx;
  readonly audio = new Audio();
  readonly ui = new Interface();
  readonly floaters = new Floaters();
  private readonly canvas: UICanvas;
  private readonly backdrop: Backdrop;
  private readonly entities: EntityView;
  layout: Layout;
  private gridTex: WebGLTexture;
  private gridDirty = true;

  readonly settings: Settings = { quality: 'auto', banded: false, softGlow: false, scale: 0, shake: 1, muted: false };
  /** Set by boot; lets effects freeze the simulation for a moment. */
  loop: LoopHandle | null = null;
  /** Where the game is saved. Null: this run is not saved (seeded runs, the effects lab). */
  store: KeyValueStore | null = null;
  /** Developer keys (`?debug`). */
  debug = false;

  ticks = 0;
  /** Upgrade lines the interface asked for this tick. */
  readonly buyQueue: UpgradeId[] = [];
  /** Cash as the HUD shows it: it rolls up to the real amount. */
  cashShown = 0;
  /** 1 right after money came in, fading to 0. */
  cashPulse = 0;
  /** Tick of the last save, for the "saved" note. */
  savedAtTick = 0;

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
    sim: Sim,
  ) {
    this.frame = new Frame(device);
    this.assets = new Assets(device.gl);
    this.canvas = new UICanvas(this.frame, this.assets);
    this.backdrop = new Backdrop(this.assets);
    this.entities = new EntityView(this.assets);
    this.fx = new Fx(this.frame);
    this.layout = computeLayout(display.w, display.h);
    this.sim = sim;
    this.cashShown = sim.cash;
    this.camera = new Camera(sim.world);
    this.terrain = new TerrainView(device.gl, sim.world);
    this.grid = new LightGrid(sim.world);
    this.gridTex = createTexture(device.gl, 'rg8', this.grid.w, this.grid.h, true);
    this.resize();
    display.onResize = () => this.resize();
  }

  get world(): World {
    return this.sim.world;
  }

  /** Cell under the pointer, or null when the pointer is not over the shaft. */
  get hover(): { col: number; row: number } | null {
    return this.sim.hover;
  }

  get targets(): DigTarget[] {
    return this.sim.targets;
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
    return this.sim.depth;
  }

  get biome(): BiomeDef {
    return biomeForRow(Math.max(0, this.world.deepestDug));
  }

  /** World pixel shown at the left edge of the view. */
  get camX(): number {
    return -this.layout.shaftX;
  }

  /** Throws the running game away and starts a new one. */
  newWorld(seed: number = randomSeed()): void {
    this.sim = new Sim(seed);
    this.cashShown = 0;
    this.entities.emptied();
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
    this.sim.lift.park(this.world);
    this.entities.emptied();
    this.camera.snap(this.display.h);
  }

  // ------------------------------------------------------------ saving

  /** Writes the save. Returns false when this run is not saved or storage refused. */
  save(): boolean {
    if (!this.store) return false;
    this.savedAtTick = this.ticks;
    return writeSave(this.store, serialize(this.sim, { ...this.settings }, Date.now()));
  }

  /** Erases the saved game and starts over. */
  resetGame(): void {
    if (this.store) clearSave(this.store);
    this.newWorld();
    this.savedAtTick = this.ticks;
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
    this.buyQueue.length = 0;
    this.ui.build(this);
    this.camera.update(this.display.h, inPlay ? input.wheel : 0);

    const sim = this.sim;
    sim.step({
      pointer: inPlay ? { x: input.x + this.camX, y: input.y + this.camera.y } : null,
      pressed: input.pressed,
      down: input.down,
      buy: this.buyQueue,
    });
    this.react();

    const gap = sim.cash - this.cashShown;
    this.cashShown = Math.abs(gap) < 0.5 ? sim.cash : this.cashShown + gap * 0.14;
    this.cashPulse = Math.max(0, this.cashPulse - TICK_DT * 3);

    this.floaters.update();
    this.fx.update(this.world);
    this.ambient();
    if (this.ticks - this.savedAtTick >= AUTOSAVE_TICKS) this.save();
  }

  private keys(): void {
    const input = this.input;
    if (input.keyPressed('KeyM')) this.setMuted(!this.settings.muted);
    if (input.keyPressed('F3')) this.showOverlay = !this.showOverlay;
    if (input.keyPressed('F4')) this.frame.debugView = (this.frame.debugView + 1) % Frame.DEBUG_VIEWS.length;
    if (!this.debug) return;
    const sim = this.sim;
    if (input.keyPressed('BracketRight')) sim.cheatPower *= 2;
    if (input.keyPressed('BracketLeft')) sim.cheatPower = Math.max(1, sim.cheatPower / 2);
    if (input.keyPressed('Equal')) sim.cash += Math.max(100, sim.cash);
  }

  /** Turns what the simulation reported this tick into effects, sound and interface feedback. */
  private react(): void {
    const { sim, fx, audio } = this;
    const lift = sim.lift;
    let hardest = -1;
    let broke = false;
    for (const e of sim.events) {
      switch (e.type) {
        case 'hit':
          fx.hit(e.x, e.y, e.mat);
          hardest = Math.max(hardest, e.mat === Mat.Rock ? 1 : 0.15);
          break;
        case 'break':
          broke = true;
          hardest = Math.max(hardest, e.mat === Mat.Rock ? 1 : 0.15);
          this.terrain.dirtyTile(e.col, e.row);
          this.gridDirty = true;
          fx.breakTile(e.x, e.y, e.mat);
          if (e.ore) {
            const ore = oreDef(e.ore);
            fx.oreBurst(e.x, e.y, ore.light, ore.rare ? 1 : 0.3);
          }
          break;
        case 'gem':
          this.entities.loaded(e.ore);
          fx.catch(lift.centerX, lift.y - 9, oreDef(e.ore).light);
          audio.pickup(e.streak);
          break;
        case 'depart':
          audio.clunk();
          break;
        case 'dock':
          audio.clunk();
          fx.shake(0.05);
          break;
        case 'sale': {
          this.entities.emptied();
          const text = t('hud.gain', formatCash(e.amount));
          fx.coins(lift.centerX, -14, e.amount);
          audio.sale();
          if (-70 - this.camera.y > 30) {
            this.floaters.add(text, lift.centerX, -40, COLORS.gold, true, true);
          } else {
            // the surface is out of view: show the number under the cash counter instead
            const { play } = this.layout;
            this.floaters.add(text, play.x + Math.floor(play.w / 2), 50, COLORS.gold, false);
          }
          this.cashPulse = 1;
          break;
        }
        case 'buy':
          audio.buy();
          this.ui.pulse(e.id);
          break;
        case 'denied':
          audio.deny();
          break;
        case 'flag':
          audio.flag();
          this.floaters.showBanner(t('hud.meters', e.depth), t('flag.reached', formatCash(e.reward)));
          fx.coins(10, (e.depth / METERS_PER_TILE) * TILE - 8, e.reward);
          this.cashPulse = 1;
          break;
      }
    }
    if (hardest >= 0) audio.dig(hardest);
    if (broke) audio.crumble(hardest);
    if (sim.sinceSwing === 0) this.camera.resetLook();
    for (let i = 0; i < sim.gems.count; i++) {
      if (sim.gems.state[i] === GemState.Flying) fx.trail(sim.gems.x[i], sim.gems.y[i] - 4, oreDef(sim.gems.ore[i]).light);
    }
  }

  /** Small things that are always going on: motes in the air and glints on ore. */
  private ambient(): void {
    const { play } = this.layout;
    const world = this.world;
    if (this.ticks % 5 === 0) {
      const x = play.x + Math.random() * play.w + this.camX;
      const y = Math.random() * this.display.h + this.camera.y;
      const col = Math.floor(x / TILE);
      const row = Math.floor(y / TILE);
      if (row >= 0 && col >= 0 && col < world.cols && world.isOpen(col, row)) this.fx.motes(x, y);
    }
    for (let k = 0; k < 2; k++) {
      const col = Math.floor(Math.random() * world.cols);
      const row = Math.floor((this.camera.y + Math.random() * this.display.h) / TILE);
      if (row < 0 || row >= world.rows) continue;
      const id = tileDef(world.tileAt(col, row)).ore;
      if (!id) continue;
      const ore = oreDef(id);
      // find a pixel that really is ore, so the glint sits on a nugget and not on bare rock
      for (let tries = 0; tries < 8; tries++) {
        const lx = Math.floor(Math.random() * TILE);
        const ly = Math.floor(Math.random() * TILE);
        if (!oreAt(ore, world.seed, col, row, lx, ly)) continue;
        this.fx.twinkle(col * TILE + lx + 0.5, row * TILE + ly + 0.5, ore.light, ore.glow);
        break;
      }
    }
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
    const { frame, display, device, assets, fx, input, sim } = this;
    const gl = device.gl;
    this.frameMs += (frameSeconds * 1000 - this.frameMs) * 0.08;
    this.autoQuality(frameSeconds);

    const camY = this.camera.at(alpha);
    const camX = this.camX;
    const surfaceCamY = -Math.round(display.h * SURFACE_AT);
    const lift = sim.lift;
    const liftY = Math.round(lift.prevY + (lift.y - lift.prevY) * alpha);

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
    this.drawWorldSprites(alpha, liftY);
    frame.endWorld();

    // ---- light
    const lights: Light[] = [];
    const inPlay = input.inside && inside(this.layout.play, input.x, input.y);
    if (inPlay) {
      const flicker = 1 + Math.sin(this.seconds * 13) * 0.025 + Math.sin(this.seconds * 31) * 0.015;
      lights.push({ x: input.x + camX, y: input.y + camY, radius: 132, r: 1.0, g: 0.82, b: 0.56, intensity: 0.95 * flicker, height: 30, shadow: true });
    }
    // the lamp in the lift cage: the second light that is always there, and it travels
    this.entities.light(frame, sim, alpha, liftY, lights);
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
    this.drawFlags(camY);
    this.ui.draw(this.canvas, input.x, input.y, display.w, display.h);
    this.drawLiftArrow(liftY - camY);
    this.floaters.draw(this.canvas, camX, camY, this.layout.play.x + Math.floor(this.layout.play.w / 2));
    if (this.showOverlay) this.drawOverlay();
    if (input.inside) {
      if (inPlay) this.drawPick(input.x, input.y);
      else this.canvas.sprite('cursor_arrow', input.x, input.y);
    }
    frame.endUI();
  }

  /** Lit things that are not terrain: headframe, lift, tile damage, loose ore, rock chips. */
  private drawWorldSprites(alpha: number, liftY: number): void {
    const { frame, assets, world } = this;
    const b = frame.batch;
    const ox = frame.originX;
    const oy = frame.originY;

    this.entities.drawLift(frame, this.sim, liftY);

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

    this.entities.drawGems(frame, this.sim, alpha, this.seconds);
    this.fx.chips.draw(frame, assets.rect('white'), alpha);
  }

  /**
   * Depth flags, on the left edge of the shaft: every one that has been
   * reached, and the next one as a goal with its reward. They are interface,
   * not world, so they read the same in any light.
   */
  private drawFlags(camY: number): void {
    const c = this.canvas;
    const x = this.layout.play.x + 3;
    const next = this.sim.nextFlag;
    const first = Math.max(1, Math.floor(camY / TILE / FLAG_EVERY_M));
    for (let d = first * FLAG_EVERY_M; d <= next; d += FLAG_EVERY_M) {
      const y = Math.round((d / METERS_PER_TILE) * TILE - camY);
      if (y > this.display.h + 20) break;
      if (y < 62) continue; // keep clear of the HUD
      const reached = d < next;
      c.rect(x - 3, y, 26, 1, reached ? COLORS.gold : COLORS.dim, reached ? 0.55 : 0.3);
      c.sprite('flag', x, y - 17, COLORS.white, reached ? 1 : 0.5);
      c.text(t('hud.meters', d), x + 14, y - 15, { outline: true, color: reached ? COLORS.gold : COLORS.dim });
      if (!reached) c.text(t('hud.gain', formatCash(flagReward(d))), x + 14, y - 5, { outline: true, color: COLORS.faint });
    }
  }

  /** Points at the cage when it is out of view, with how full it is. `cageY`: screen y of its floor. */
  private drawLiftArrow(cageY: number): void {
    const up = cageY < 2;
    if (!up && cageY - 26 < this.display.h) return;
    const c = this.canvas;
    const lift = this.sim.lift;
    const x = lift.centerX - this.camX;
    const bob = Math.round(Math.sin(this.seconds * 5));
    const y = up ? 62 + bob : this.display.h - 12 - bob;
    c.sprite(up ? 'arrow_up' : 'arrow_down', x - 5, y);
    c.text(t('hud.load', lift.load, this.sim.capacity), x, up ? y + 11 : y - 11, { outline: true, align: 'center', color: COLORS.gold });
  }

  /**
   * The pickaxe that follows the pointer. Its tip lands on the pointer when
   * it strikes; between strikes it is raised, so the tile under the pointer
   * stays visible. One strike: bite into the rock, pull out, swing back up,
   * settle. The down-swing itself is one smear frame, which is what makes a
   * hit feel instant.
   */
  private drawPick(x: number, y: number): void {
    const sim = this.sim;
    // faster swing upgrades play the same motion faster
    const t = sim.sinceSwing * Math.max(1, sim.rate / 6);
    let angle = 32;
    if (t < 0.045) angle = -6;
    else if (t < 0.08) angle = 0;
    else if (t < 0.2) {
      const k = (t - 0.08) / 0.12;
      angle = 58 * (1 - (1 - k) * (1 - k));
    } else if (t < 0.5) {
      const k = (t - 0.2) / 0.3;
      angle = 58 - 26 * k * k * (3 - 2 * k);
    }
    let best = 0;
    for (let i = 1; i < PICK_ANGLES.length; i++) {
      if (Math.abs(PICK_ANGLES[i] - angle) < Math.abs(PICK_ANGLES[best] - angle)) best = i;
    }
    const sx = x - (PICK_PIVOT.x + PICK_TIP.x);
    const sy = y - (PICK_PIVOT.y + PICK_TIP.y) + (t >= 0.5 ? Math.round(Math.sin(this.seconds * 2.6) * 0.8) : 0);
    if (t < 0.075) this.canvas.sprite('pick_swoosh', sx, sy, COLORS.white, 1 - t / 0.075);
    this.canvas.sprite(`pick_${best}`, sx, sy);
  }

  /** Brackets on what the next hit will damage. Drawn over the lit scene so they always read. */
  private drawSelection(): void {
    const hover = this.hover;
    if (!hover || this.targets.length === 0) return;
    const { frame, assets } = this;
    frame.effectSprites('alpha');
    frame.useTextures(assets.color, null, assets.w, assets.h);
    const pulse = 0.75 + Math.sin(this.seconds * 6) * 0.2;
    for (const t of this.targets) {
      const center = t.col === hover.col && t.row === hover.row;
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
      `chips ${this.fx.chips.count}  gems ${this.sim.gems.count}  strips baked ${this.terrain.stripsBaked}`,
      `tiles ${this.world.tilesBroken}  lift ${this.sim.lift.phase} ${this.sim.lift.load}/${this.sim.capacity}`,
      `showing: ${Frame.DEBUG_VIEWS[this.frame.debugView]} (F4)`,
      this.device.caps.renderer.slice(0, 44),
    ];
    this.frame.batch.calls = 0;
    this.frame.batch.drawn = 0;
    const x = play.x + play.w - 8;
    lines.forEach((line, i) => c.text(line, x, 34 + i * 10, { outline: true, align: 'right', color: COLORS.cyan }));
  }
}
