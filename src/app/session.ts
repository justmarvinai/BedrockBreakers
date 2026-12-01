import { Find, crystalIsMagenta } from '../art/finds';
import { isStone } from '../art/materials';
import { ihash } from '../art/noise';
import { oreAt } from '../art/ore';
import { ABYSS_LOOK, BIOME_LOOKS, COLORS, RAMPS, RARITY_COLORS, rgb01, type BiomeLook } from '../art/ramps';
import { CRACK_VARIANTS, PICK_ANGLES, PICK_PIVOT, PICK_STYLES, PICK_TIP } from '../art/sprites';
import { ABYSS_TOP, BIOME_COUNT, FACTORY_X, FLOOR_H, FLOOR_W, METERS_PER_TILE, SHAFT_W, SLAB_ROWS, SURFACE_AT, TICK_DT, TICK_HZ, TILE } from '../config';
import { Audio, type Bus } from '../engine/audio';
import { GpuTimer } from '../engine/gl/timer';
import { FrameTimes } from '../engine/perf';
import type { Bench } from '../debug/bench';
import type { Display } from '../engine/display';
import type { Device } from '../engine/gl/device';
import { createTexture, updateTexture } from '../engine/gl/target';
import type { Input } from '../engine/input';
import type { LoopHandle } from '../engine/loop';
import { randomSeed } from '../engine/rng';
import {
  BUFF_SECONDS,
  CAVE_IN_MIN_TILES,
  CRYSTAL_LIGHT,
  DYNAMITE_FUSE,
  FLAG_EVERY_M,
  FLARE_LIGHT_RADIUS,
  GOLDEN_SECONDS,
  PILLAR_REACH,
  SLAB_LIT_SHARE,
  SLAB_REGROW_AFTER,
  flagReward,
  lanternRadius,
  magnitude,
} from '../game/balance';
import { BIOMES, Biome, biomeForRow, biomeIndexForRow, type BiomeDef } from '../game/biomes';
import { FLOOR_IDS, type FloorId } from '../game/factory';
import { COLLECTION_SETS, setOf } from '../game/finds';
import type { Contract } from '../game/contracts';
import { setComplete } from '../game/museum';
import type { DigTarget } from '../game/digging';
import { formatCash, formatNumber, setNotation } from '../game/format';
import { GemState } from '../game/gems';
import { MoleAct } from '../game/moles';
import { LightGrid } from '../game/lightGrid';
import { oreDef } from '../game/ores';
import { applyOffline, offlineGain, type OfflineGain } from '../game/offline';
import type { CardId } from '../game/prestige';
import { clearSave, readSave, restore, serialize, setLastSlot, writeSave } from '../game/save';
import { shiftOffer, tectonicShift } from '../game/shift';
import { treeNode, type NodeId } from '../game/tree';
import { UPGRADES, upgradeDef, type UpgradeGroup, type UpgradeId } from '../game/shop';
import type { DroneJob } from '../game/drones';
import { Sim, type AbilityId, type BuyOrder, type SimEvent } from '../game/sim';
import { SLAB_DEFS, SlabRule } from '../game/slabs';
import { FIND, RIGID, SLAB_TILES, tileDef } from '../game/tiles';
import { CRIT_FLASH_RADIUS, CRIT_FLASH_SECONDS, type BlueprintId } from '../game/workshop';
import { HEART_CHAMBER_TOP, slabTopRow } from '../game/worldgen';
import type { World } from '../game/world';
import { NULL_HOST, type Host } from '../platform/host';
import type { KeyValueStore } from '../platform/storage';
import { Frame, type Environment, type GridInfo, type Light } from '../render/frame';
import { QUALITY_ORDER, type QualityName } from '../render/quality';
import { copyKeys, defaultSettings, rebind, saveSettings, DEFAULT_KEYS, type ActionId, type Notation, type Settings } from './settings';
import { UICanvas } from '../ui/canvas';
import { Floaters, type NumberSize } from '../ui/floaters';
import { Menus } from '../ui/menus';
import { BOSS_ROOM, Interface } from '../ui/interface';
import {
  biomeName,
  biomeText,
  blueprintName,
  blueprintText,
  buffName,
  buffText,
  cardName,
  extraName,
  extraText,
  floorEffect,
  keyLabel,
  perkEffect,
  nodeName,
  perkName,
  phaseName,
  pieceName,
  rarityName,
  setBonus,
  setName,
  slabName,
  slabRule,
  t,
  upgradeName,
} from '../ui/strings';
import { Tutorial } from '../ui/tutorial';
import { computeLayout, dockWidth, inside, type Layout } from '../ui/layout';
import { Assets } from '../view/assets';
import { Backdrop } from '../view/backdrop';
import { FactoryView } from '../view/factory';
import { Camera, ROWS_PER_NOTCH } from '../view/camera';
import { DebrisView } from '../view/debris';
import { EntityView } from '../view/entities';
import { dustColor, Fx } from '../view/fx';
import { DeepView } from '../view/deep';
import { MachineView } from '../view/machines';
import { MetaView } from '../view/meta';
import { TerrainView } from '../view/terrain';

const AUTOSAVE_TICKS = 10 * TICK_HZ;
/** Rows a second the view moves while an arrow key (or W / S) is held. */
const KEY_SCROLL_ROWS = 20;
/**
 * Tiles broken by the pick, a machine or a spark that are redrawn at once in
 * one tick. Re-baking is slow, so the rest wait a few frames as stale rows.
 */
const IMMEDIATE_REDRAWS = 6;
/** What a break of each cause looks like: redrawn at once, or left to the deferred re-bake with the cave-ins. */
const DEFERRED = new Set(['shatter', 'impact', 'blast', 'arch']);

/** Abilities that are aimed at a point, and their keys. */
export type Aimed = 'dynamite' | 'flare' | 'pillar';
const AIMED: readonly Aimed[] = ['dynamite', 'flare', 'pillar'];
/** The slab whose rule each of The Bedrock's phases borrows. */
const PHASE_SLABS: readonly number[] = [1, 2, 3, 4, 5];
/** World x of the museum on the surface, left of the headframe. */
const MUSEUM_X = 44;
/** Ticks between a level-up's burst and the perk cards. */
const PERK_DELAY = 36;
/** The ground heaves this long before the Shift's cards are dealt. */
const SHIFT_HEAVE_SECONDS = 1.6;
/** Room above the factory's roof when the view is as high as it goes: the HUD at the top stays clear of it. */
const SKY_ROOM = 72;
/** How fast the music's sense of a busy mine fades (per tick: about 4 s to fall by two thirds). */
const ACTIVITY_FADE = Math.exp(-TICK_DT / 4);
/** Ticks between the Heart breaking and the credits. */
const CREDITS_DELAY = Math.round(3.2 * TICK_HZ);

export type { Settings } from './settings';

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
  /** The shell: title, save slots, pause menu, settings. */
  menus = new Menus();
  readonly floaters = new Floaters();
  private readonly canvas: UICanvas;
  private readonly backdrop: Backdrop;
  private readonly entities: EntityView;
  private readonly machines: MachineView;
  private readonly deep: DeepView;
  private readonly meta: MetaView;
  private readonly factory: FactoryView;
  private debris: DebrisView;
  readonly tutorial = new Tutorial();
  layout: Layout;
  private gridTex: WebGLTexture;
  private gridDirty = true;

  readonly settings: Settings = defaultSettings();
  /** The save slot this run lives in (1-3). */
  slot = 1;
  /**
   * The run on screen is not the player's yet (nothing was saved at boot,
   * or its slot was just erased): it is not written until a game is
   * started, or it would fill the slot again.
   */
  unsaved = false;
  /** What the program around the game can do: fullscreen, files, quitting, achievements. */
  host: Host = NULL_HOST;
  /** While settings are applied in a batch (boot, URL options), they are not written back. */
  private applying = false;
  /** Settings a URL option changed for this visit: what to write instead, while they still hold the URL's value. */
  private readonly visit = new Map<string, { was: unknown; now: unknown }>();
  /** How far the shaft is moved right of its place between the panels (under the title, to the middle). */
  private titleX = 0;
  private wideColumns = false;
  /** How many pixels of the dock are slid off the right edge (it slides away while `settings.dockHidden`). */
  private dockSlide = 0;
  /** Set by boot; lets effects freeze the simulation for a moment. */
  loop: LoopHandle | null = null;
  /** Where the game is saved. Null: this run is not saved (seeded runs, the effects lab). */
  store: KeyValueStore | null = null;
  /** Developer keys (`?debug`). */
  debug = false;

  ticks = 0;
  /** Upgrade lines the interface asked for this tick. */
  readonly buyQueue: BuyOrder[] = [];
  /** Shop lines the player has seen: the others carry a NEW mark. Saved with the game. */
  readonly seen = new Set<UpgradeId>();
  /** Crack level each slab is baked with (0..4); the plate is re-baked when it changes. */
  private readonly slabLevels = new Uint8Array(BIOME_COUNT);
  private readonly slabCrackOf = (b: number): number => this.slabLevels[b];
  /** A blueprint the Workshop tab asked to build this tick. */
  blueprintQueue: BlueprintId | null = null;
  /** The perk card taken this tick, and the contract to swap. */
  perkQueue: number | null = null;
  swapQueue: number | null = null;
  /** A node of the Tectonic Tree the interface asked to buy this tick. */
  treeQueue: NodeId | null = null;
  /** A floor of the factory the interface asked to build or upgrade this tick. */
  floorQueue: FloorId | null = null;
  /** A drone moved between mining and a job (the Factory tab's - and +). */
  droneJobQueue: { job: DroneJob; delta: 1 | -1 } | null = null;
  /**
   * A Tectonic Shift under way: the ground heaves, then a card is chosen.
   * The run is paused meanwhile, and nothing is saved until a card is taken.
   */
  shiftStage: 'heave' | 'cards' | null = null;
  private shiftAge = 0;
  /** The three cards this run's Shift offers. */
  shiftCards: CardId[] = [];
  /** What the mine earned while the game was closed, until the player has seen it (the run waits). */
  welcome: OfflineGain | null = null;
  /** Seconds the credits have been rolling (null: they are not). The run waits under them. */
  credits: number | null = null;
  private creditsDelay = 0;
  /** Ticks until the perk cards come up after a level-up (0: none waiting). */
  private perkDelay = 0;
  private lastClack = 0;
  private lastDroneSound = 0;
  private lastHaulSound = 0;
  /** A running average of sales: the yardstick for how big a cash number is drawn. */
  private usualSale = 0;
  /** How busy the mine is, 0..1: the music's layers come in with it. */
  private activity = 0;
  private lastSlabNumber = 0;
  private lastSlabSound = 0;
  private lastBlockNote = 0;
  /** Aiming a throw: the next click on the shaft throws dynamite there. */
  aim: Aimed | null = null;
  /** The Seismic Hammer was asked for (its button or key 5), and the Auto-Buyer group to switch this tick. */
  private hammerQueued = false;
  autoBuyQueue: UpgradeGroup | null = null;
  private lastSizzle = 0;
  private lastSteam = 0;
  private lastGrow = 0;
  private lastChute = 0;
  /** The cell a pillar charge would blow, while one is aimed (-1: none). */
  private pillarAim = -1;
  /** The press that threw is still held: it must not start digging. */
  private holdOff = false;
  /** The interface or a key asked for an Overdrive this tick. */
  private overdriveQueued = false;
  /** Visible keystones this frame (cells), so their numbers can be written on the interface layer. */
  private readonly keystones: number[] = [];
  private lastCrit = 0;
  private lastScratch = 0;
  private lastStep = 0;
  /** Cash as the HUD shows it: it rolls up to the real amount. */
  cashShown = 0;
  /** 1 right after money came in, fading to 0. */
  cashPulse = 0;
  /** Tick of the last save, for the "saved" note. */
  savedAtTick = 0;
  /** The seismograph needle: recent ground shake, -1..1, a ring with the newest at traceHead - 1. */
  readonly trace = new Float32Array(48);
  traceHead = 0;
  /** The stress key is held: every tile is tinted by what it holds up. */
  stressView = false;
  /** A cave-in is in the air: its crash plays when the first rock lands. */
  private falling: { size: number; big: boolean } | null = null;
  /** Cells that were broken directly this tick (redrawn at once, not deferred). */
  private readonly byHand: number[] = [];
  private lastThud = 0;
  private lastRumble = 0;

  /** Smoothed time between rendered frames, in milliseconds. */
  frameMs = 16.7;
  showOverlay = false;
  /** Frame times of the last five seconds and the GPU's time per frame (F3, `?bench`). */
  private readonly frameTimes = new FrameTimes(300);
  private readonly gpu: GpuTimer;
  private lightsDrawn = 0;
  /** `?bench`: the scripted stress scene, while it runs and with its result after. */
  bench: Bench | null = null;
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
    this.gpu = new GpuTimer(device.gl);
    this.assets = new Assets(device.gl);
    this.canvas = new UICanvas(this.frame, this.assets);
    this.backdrop = new Backdrop(this.assets);
    this.entities = new EntityView(this.assets);
    this.machines = new MachineView(this.assets);
    this.deep = new DeepView(this.assets);
    this.meta = new MetaView(this.assets);
    this.factory = new FactoryView(this.assets);
    this.debris = new DebrisView(this.assets, sim.world.cols, sim.world.rows);
    this.fx = new Fx(this.frame);
    this.setShake(this.settings.shake);
    this.layout = computeLayout(display.w, display.h);
    this.sim = sim;
    this.cashShown = sim.cash;
    this.camera = new Camera(sim.world);
    this.terrain = new TerrainView(device.gl, sim.world, this.slabCrackOf);
    this.grid = new LightGrid(sim.world);
    this.gridTex = createTexture(device.gl, 'rg8', this.grid.w, this.grid.h, true);
    this.resize();
    display.onResize = () => this.resize();
    this.seeOpenLines();
  }

  /** Counts every line that is open now as seen (a new game: the first lines carry no NEW mark). */
  seeOpenLines(): void {
    this.seen.clear();
    for (const u of UPGRADES) if (this.sim.unlocked(u.id)) this.seen.add(u.id);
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

  /**
   * Writes the settings: they are the player's, kept apart from the save
   * slots. A setting a URL option changed for this visit is written as it
   * was before, until the player changes it themselves.
   */
  private storeSettings(): void {
    if (!this.store || this.applying) return;
    const out: Record<string, unknown> = { ...this.settings };
    for (const [key, v] of this.visit) {
      if ((this.settings as unknown as Record<string, unknown>)[key] !== v.now) this.visit.delete(key);
      else out[key] = v.was;
    }
    saveSettings(this.store, out as unknown as Settings);
  }

  /** Applies a whole set of settings (boot, a restored context) without writing them back. */
  applySettings(s: Settings): void {
    const was = this.applying;
    this.applying = true;
    try {
      this.setQuality(s.quality);
      this.setBanded(s.banded);
      this.setSoftGlow(s.softGlow);
      this.setScale(s.scale);
      this.setShake(s.shake);
      this.setFlash(s.flash);
      this.setDistortion(s.distortion);
      this.setMuted(s.muted);
      this.setMaster(s.master);
      for (const bus of ['effects', 'music', 'ambience'] as const) this.setVolume(bus, s[bus]);
      this.setNotation(s.notation);
      this.settings.pauseInMenus = s.pauseInMenus;
      this.settings.prompts = s.prompts;
      this.settings.dockHidden = s.dockHidden;
      this.slideDock(true);
      this.settings.keys = copyKeys(s.keys);
      this.settings.tips = [...s.tips];
    } finally {
      this.applying = was;
    }
  }

  /** Runs `fn`, and what it changes in the settings holds for this visit only (the URL options). */
  forThisVisit(fn: () => void): void {
    const before: Record<string, unknown> = { ...this.settings };
    const was = this.applying;
    this.applying = true;
    try {
      fn();
    } finally {
      this.applying = was;
    }
    const now = this.settings as unknown as Record<string, unknown>;
    for (const key of Object.keys(before)) {
      if (now[key] === before[key] || this.visit.has(key)) continue;
      this.visit.set(key, { was: before[key], now: now[key] });
    }
  }

  setQuality(q: QualityName | 'auto'): void {
    this.settings.quality = q;
    this.frame.setQuality(q === 'auto' ? 'high' : q);
    this.autoWindow = 0;
    this.autoFrames = 0;
    this.autoGood = 0;
    this.storeSettings();
  }

  setBanded(on: boolean): void {
    this.settings.banded = on;
    this.frame.banded = on;
    this.storeSettings();
  }

  setSoftGlow(on: boolean): void {
    this.settings.softGlow = on;
    this.frame.softGlow = on;
    this.storeSettings();
  }

  setScale(scale: number): void {
    this.settings.scale = scale;
    this.display.setForcedScale(scale);
    this.storeSettings();
  }

  setShake(amount: number): void {
    this.settings.shake = amount;
    this.fx.shakeScale = amount;
    this.storeSettings();
  }

  /** Flashes and the chromatic split of big moments, 0..1. */
  setFlash(amount: number): void {
    this.settings.flash = amount;
    this.fx.flashScale = amount;
    this.storeSettings();
  }

  /** Heat haze, shock rings and ripples. */
  setDistortion(on: boolean): void {
    this.settings.distortion = on;
    this.frame.distortion = on;
    this.storeSettings();
  }

  /** The level of one mix (effects, music, ambience), 0..1. */
  setVolume(bus: Bus, level: number): void {
    this.settings[bus] = level;
    this.audio.setLevel(bus, level);
    this.storeSettings();
  }

  setMaster(level: number): void {
    this.settings.master = level;
    this.audio.setMaster(level);
    this.storeSettings();
  }

  setMuted(muted: boolean): void {
    this.settings.muted = muted;
    this.audio.setMuted(muted);
    this.storeSettings();
  }

  setNotation(n: Notation): void {
    this.settings.notation = n;
    setNotation(n);
    this.storeSettings();
  }

  setPauseInMenus(on: boolean): void {
    this.settings.pauseInMenus = on;
    this.storeSettings();
  }

  /** The guided start's prompts on or off. */
  setPrompts(on: boolean): void {
    this.settings.prompts = on;
    this.storeSettings();
  }

  /** Starts the guided start over (for this run). */
  restartPrompts(): void {
    this.sim.onboarding = 0;
    this.sim.tutorial = 0;
    this.settings.prompts = true;
    this.settings.tips = [];
    this.storeSettings();
  }

  /** Binds a key to an action (taking it from any other action). Returns the action that lost it. */
  bindKey(action: ActionId, code: string): ActionId | null {
    const took = rebind(this.settings.keys, action, code);
    this.storeSettings();
    return took;
  }

  resetKeys(): void {
    this.settings.keys = copyKeys(DEFAULT_KEYS);
    this.storeSettings();
  }

  /** A first-time tip was shown: it is not shown again. */
  tipSeen(id: string): void {
    if (this.settings.tips.includes(id)) return;
    this.settings.tips.push(id);
    this.storeSettings();
  }

  /** Was one of an action's keys pressed this tick? */
  pressedKey(action: ActionId): boolean {
    return this.settings.keys[action].some((k) => this.input.keyPressed(k));
  }

  /** Is one of an action's keys held? */
  heldKey(action: ActionId): boolean {
    return this.settings.keys[action].some((k) => this.input.keyDown(k));
  }

  /** The first key of an action, as the ability bar writes it in a corner ('1', 'Q', 'Sp'); empty when it has none. */
  keyShort(action: ActionId): string {
    const code = this.settings.keys[action][0];
    if (!code) return '';
    if (code.startsWith('Numpad')) return code.slice(6);
    const label = keyLabel(code).replace(/^[LR]-/, '');
    return label.length <= 3 ? label : label.slice(0, 2);
  }

  /** An action's first key in words, for tips and hints ('1', 'L-Shift'). */
  keyName(action: ActionId): string {
    const code = this.settings.keys[action][0];
    return code ? keyLabel(code) : t('settings.keys.none');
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
    // a hidden dock stays hidden at any size (its width depends on the window's)
    if (this.settings.dockHidden) this.dockSlide = dockWidth(d.w);
    this.layout = computeLayout(d.w, d.h, this.dockSlide);
    this.frame.resize(d.w, d.h, d.scale, d.deviceW, d.deviceH);
    this.syncColumns();
    this.camera.snap(d.h);
  }

  /**
   * Only the ground that can be seen between the rail and the dock is baked.
   * Under the title, with the dock slid away and while either slides, more
   * of the width shows: the ground beside the shaft too. One range covers
   * every place the shaft can stand (between the panels, in the middle of
   * the play area, in the middle of the screen), so sliding re-bakes once.
   */
  private syncColumns(): void {
    if (this.wideColumns) {
      const d = this.display;
      const places = [computeLayout(d.w, d.h).shaftX, computeLayout(d.w, d.h, d.w).shaftX, Math.floor((d.w - SHAFT_W) / 2)];
      const lo = Math.min(...places);
      const hi = Math.max(...places);
      this.terrain.setColumns(Math.floor(-hi / TILE) - 1, Math.floor((d.w - lo) / TILE) + 1);
      return;
    }
    const { play, shaftX } = this.layout;
    const c0 = Math.floor((play.x - shaftX) / TILE) - 2;
    const c1 = Math.floor((play.x + play.w - shaftX) / TILE) + 2;
    this.terrain.setColumns(c0, c1);
  }

  /** Is the dock slid away (the mine fills the screen)? */
  get dockHidden(): boolean {
    return this.settings.dockHidden;
  }

  /** Is the dock off the screen right now (hidden and done sliding)? */
  get dockGone(): boolean {
    return this.layout.hidden >= this.layout.dock.w;
  }

  /** Slides the dock away or brings it back (Tab, or the handle on its edge). The choice is the player's: it is kept. */
  toggleDock(): void {
    this.settings.dockHidden = !this.settings.dockHidden;
    this.storeSettings();
    this.audio.click();
    this.tipSeen('dock');
  }

  /**
   * Moves the dock toward where the setting wants it, easing out, in whole
   * pixels; the play area grows into its place and the shaft stays in the
   * middle of the play area.
   */
  private slideDock(instant: boolean): void {
    const d = this.display;
    const want = this.settings.dockHidden ? dockWidth(d.w) : 0;
    const gap = want - this.dockSlide;
    if (gap === 0 && this.layout.hidden === want) return;
    this.dockSlide = instant || Math.abs(gap) <= 1 ? want : this.dockSlide + (Math.round(gap * 0.3) || Math.sign(gap));
    this.layout = computeLayout(d.w, d.h, this.dockSlide);
    this.syncWide();
  }

  /** The whole width is baked while the title is up, while the dock is away, and while either slides. */
  private syncWide(): void {
    const wide = this.menus.hidesInterface || this.titleX !== 0 || this.dockSlide > 0;
    if (wide === this.wideColumns) return;
    this.wideColumns = wide;
    this.syncColumns();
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
    return -(this.layout.shaftX + this.titleX);
  }

  /** Throws the running game away and starts a new one. */
  newWorld(seed: number = randomSeed()): void {
    this.adopt(new Sim(seed));
    this.seeOpenLines();
  }

  /** Puts a new run on screen (a new game, or the run after a Tectonic Shift): every view is rebuilt around it. */
  private adopt(sim: Sim): void {
    this.sim = sim;
    this.cashShown = sim.cash;
    this.floaters.clear();
    this.perkDelay = 0;
    this.creditsDelay = 0;
    this.entities.emptied();
    this.machines.clear();
    this.factory.clear();
    this.usualSale = 0;
    this.aim = null;
    this.camera = new Camera(this.world);
    this.terrain.reset();
    this.slabLevels.fill(0);
    this.terrain = new TerrainView(this.device.gl, this.world, this.slabCrackOf);
    this.debris = new DebrisView(this.assets, this.world.cols, this.world.rows);
    this.falling = null;
    this.syncColumns();
    this.grid = new LightGrid(this.world);
    this.gridDirty = true;
    this.camera.snap(this.display.h);
  }

  /** Rebuilds everything derived from the tiles (after debug edits). */
  refresh(): void {
    this.world.changes.length = 0;
    this.world.changesLost = false;
    this.terrain.reset();
    this.gridDirty = true;
    this.sim.lift.park(this.world);
    this.sim.drill.park(this.world, this.sim.lift);
    this.entities.emptied();
    this.camera.snap(this.display.h);
  }

  // ------------------------------------------------------------ the Tectonic Shift

  /** The Shift was confirmed: the ground heaves, then the cards are dealt. */
  beginShift(): void {
    if (!this.sim.shiftOpen || this.shiftStage) return;
    this.shiftStage = 'heave';
    this.shiftAge = 0;
    this.shiftCards = shiftOffer(this.sim);
    this.aim = null;
    this.ui.treeOpen = false;
    this.audio.shiftRumble();
  }

  /** Back out of the card choice: the run goes on as it was. */
  cancelShift(): void {
    this.shiftStage = null;
  }

  /** A card was taken: the Shift happens and the new run begins (saved at once). */
  chooseCard(card: CardId): void {
    if (this.shiftStage !== 'cards') return;
    const next = tectonicShift(this.sim, card, randomSeed());
    this.shiftStage = null;
    if (!next) return;
    this.adopt(next);
    const lg = next.legacy;
    const { play } = this.layout;
    this.fx.shiftFlash(play.x + play.w / 2 + this.camX, this.camera.y + this.display.h / 2);
    this.audio.card();
    this.audio.shift();
    this.floaters.showBanner(t('shift.banner', lg.shifts), t('shift.banner.sub', lg.shards), RAMPS.corePink[4], 4.5);
    this.floaters.add(cardName(card), play.x + Math.floor(play.w / 2), 96, RAMPS.corePink[4], false, true);
    // the shards want spending: the tree opens on the new run
    this.ui.openTree();
    this.save();
  }

  /** The player has seen what the mine earned while away. */
  collectWelcome(): void {
    if (!this.welcome) return;
    this.welcome = null;
    this.cashPulse = 1;
    this.audio.welcome();
  }

  /** The credits are over (or skipped): the Abyss waits. */
  endCredits(): void {
    if (this.credits === null) return;
    this.credits = null;
    // credits rolled from the title go back to it; after the Heart, the Abyss is named
    if (this.menus.titleAfterCredits) {
      this.menus.titleAfterCredits = false;
      this.menus.toTitle(this);
      return;
    }
    this.floaters.showBanner(t('abyss.name'), t('heart.break.sub'), RAMPS.abyssGlow[4], 3.5);
  }

  /**
   * A tick in which the run waits: the Shift's heave and its cards, the
   * welcome back, the credits. The views and the interface go on.
   */
  private pausedTick(): void {
    if (this.shiftStage === 'heave') {
      this.shiftAge += TICK_DT;
      const { play } = this.layout;
      const x0 = play.x + this.camX;
      const y0 = this.camera.y;
      this.fx.shiftHeave(x0, x0 + play.w, y0, y0 + this.display.h, Math.min(1, this.shiftAge / SHIFT_HEAVE_SECONDS));
      if (this.shiftAge >= SHIFT_HEAVE_SECONDS) {
        this.shiftStage = 'cards';
        this.fx.flash = Math.max(this.fx.flash, 0.5 * this.fx.flashScale);
      }
    }
    if (this.credits !== null) this.credits += TICK_DT;
    this.floaters.update();
    this.fx.update(this.world);
    this.machines.update();
    this.factory.update(this.sim, this.fx, this.camera.y, this.display.h);
    this.camera.update(this.display.h, 0);
    this.musicTick();
  }

  /** The view to the surface (the title stands over it), with the shaft in the middle of the screen. */
  cameraToSurface(instant = false): void {
    this.camera.title(this.display.h, instant);
    if (instant) this.slideTitle(true);
  }

  /**
   * Under the title the panels are gone and the shaft stands in the middle
   * of the screen; when the title closes it slides back between them. The
   * offset stays whole pixels: the world is drawn on the art grid.
   */
  private slideTitle(instant: boolean): void {
    const title = this.menus.hidesInterface;
    const want = title ? Math.floor((this.display.w - SHAFT_W) / 2) - this.layout.shaftX : 0;
    const d = want - this.titleX;
    this.titleX = instant || Math.abs(d) <= 1 ? want : this.titleX + (Math.round(d * 0.2) || Math.sign(d));
    // the whole width is baked from the moment the title opens until the shaft is back between the panels
    this.syncWide();
  }

  /** Rolls the credits (from the title; after the Heart they come by themselves). */
  rollCredits(): void {
    this.credits = 0;
    this.creditsDelay = 0;
    this.audio.credits();
  }

  /** The run on screen lost its save (its slot was erased): a fresh run, unsaved until it is played, takes its place. */
  discardRun(): void {
    this.welcome = null;
    this.newWorld();
    this.ui.forget();
    this.unsaved = true;
  }

  // ------------------------------------------------------------ saving

  /** Writes the run into its slot. Returns false when this run is not saved or storage refused. */
  save(): boolean {
    if (!this.store || this.unsaved) return false;
    this.savedAtTick = this.ticks;
    setLastSlot(this.store, this.slot);
    return writeSave(this.store, serialize(this.sim, undefined, Date.now(), [...this.seen]), this.slot);
  }

  /** Erases this slot's saved game and starts over in it. */
  resetGame(): void {
    this.newGame(this.slot);
  }

  /** A new game in a slot: what was there is gone, and the new run is saved at once. */
  newGame(slot: number): void {
    if (this.store) clearSave(this.store, slot);
    this.slot = slot;
    this.unsaved = false;
    this.welcome = null;
    this.newWorld();
    this.ui.forget();
    this.save();
  }

  /**
   * Opens a save slot: its run (with what the mine earned while nobody
   * played), or a new game when the slot is empty. The slots are opened
   * from the title, and the run on screen was saved when the title came
   * up (or is the one read at boot, which is still in its slot).
   */
  openSlot(slot: number): void {
    const saved = this.store ? readSave(this.store, slot) : null;
    const restored = saved ? restore(saved) : null;
    if (!saved || !restored) {
      this.newGame(slot);
      return;
    }
    this.slot = slot;
    this.unsaved = false;
    const gain = offlineGain(restored, (Date.now() - saved.savedAt) / 1000);
    if (gain) applyOffline(restored, gain);
    this.adopt(restored);
    this.ui.forget();
    this.seen.clear();
    for (const id of saved.seen) if (UPGRADES.some((u) => u.id === id)) this.seen.add(id as UpgradeId);
    this.welcome = gain;
    if (gain) this.cashShown = restored.cash - gain.cash;
    this.save();
  }

  // ------------------------------------------------------------ update

  /** One fixed simulation step (1/60 s). */
  update(): void {
    this.ticks++;
    this.seconds += TICK_DT;
    const input = this.input;
    if (input.gesture) this.audio.unlock();
    this.slideTitle(false);
    this.slideDock(false);

    if (!this.menus.listening) this.keys();
    // Escape: back in a menu, or the pause menu, unless something else takes it (aiming, a panel)
    const canPause = this.aim === null && !this.ui.panelOpen && this.shiftStage === null && this.welcome === null && this.credits === null;
    this.menus.keys(this, canPause);
    this.buyQueue.length = 0;
    this.overdriveQueued = false;
    this.hammerQueued = false;
    this.blueprintQueue = null;
    this.autoBuyQueue = null;
    this.perkQueue = null;
    this.swapQueue = null;
    this.treeQueue = null;
    this.floorQueue = null;
    this.droneJobQueue = null;
    if (this.perkDelay > 0 && --this.perkDelay === 0) this.ui.openPerks();
    if (this.creditsDelay > 0 && --this.creditsDelay === 0) {
      this.credits = 0;
      this.audio.credits();
    }
    this.ui.build(this);
    this.menus.build(this, this.ui.rects);
    if (this.menus.pauses(this.settings) || this.shiftStage !== null || this.welcome !== null || this.credits !== null) {
      this.pausedTick();
      return;
    }
    // the ability bar lies on the play area: the pointer over it is not over the ground;
    // under a menu (the pause menu, while the mine keeps working) nothing reaches the mine
    const shell = this.menus.isOpen;
    const inPlay = !shell && input.inside && inside(this.layout.play, input.x, input.y) && !this.ui.blocksPointer;
    const pointer = inPlay ? { x: input.x + this.camX, y: input.y + this.camera.y } : null;
    const aimed = shell ? { dynamite: null, flare: null, pillar: null } : this.abilityKeys(pointer);
    this.stressView = inPlay && this.heldKey('stress');
    // (the hint about the stress view goes for good once it has been used)
    if (this.stressView) this.tipSeen('stress');
    // the camera may rise above the surface view as far as the factory's tower reaches (its roof clear of the HUD)
    this.camera.sky = Math.max(0, SKY_ROOM - this.factory.top(this.sim) - Math.round(this.display.h * SURFACE_AT));
    this.camera.update(this.display.h, shell ? 0 : this.scrollRows(inPlay));

    // a press that threw dynamite does not dig, even while it is held
    if (this.holdOff && !input.down) this.holdOff = false;
    const digs = !shell && !this.holdOff && this.aim === null;
    const sim = this.sim;
    sim.step({
      pointer,
      pressed: digs && input.pressed,
      down: digs && input.down,
      buy: this.buyQueue,
      throwAt: aimed.dynamite,
      overdrive: this.overdriveQueued,
      blueprint: this.blueprintQueue,
      flareAt: aimed.flare,
      pillarAt: aimed.pillar,
      hammer: this.hammerQueued,
      autoBuy: this.autoBuyQueue,
      perk: this.perkQueue,
      swapContract: this.swapQueue,
      treeNode: this.treeQueue,
      floor: this.floorQueue,
      droneJob: this.droneJobQueue,
      ...(this.bench ? this.bench.input() : {}),
    });
    this.react();
    if (this.deep.update(sim, this.fx, this.camera.y, this.display.h)) {
      // the heart of the world beats: louder and a wider ripple the deeper the view
      const depth = Math.min(1, Math.max(0.3, (this.camera.y / TILE - Biome.Core * 100) / 90));
      this.audio.heartbeat(depth);
      this.fx.ripple(this.layout.play.x + this.layout.play.w / 2 + this.camX, this.camera.y + this.display.h, this.display.h * 0.9, 1.6 * depth);
    }
    this.tutorial.update(sim, this.ui.tab, this.settings.prompts);
    if (this.stressView || sim.stressRange > 0 || sim.extras.has('fallNumbers')) sim.collapse.support.stress();

    const gap = sim.cash - this.cashShown;
    this.cashShown = Math.abs(gap) < 0.5 ? sim.cash : this.cashShown + gap * 0.14;
    this.cashPulse = Math.max(0, this.cashPulse - TICK_DT * 3);

    this.floaters.update();
    this.fx.pickTint = sim.pickTier > 0 ? rgb01(PICK_STYLES[sim.pickTier].head[2]) : null;
    this.slabCracks();
    this.fx.update(this.world);
    this.meta.update(sim, this.fx, this.camera.y, this.display.h);
    // the lost cart rattles while it rolls in view
    const cart = sim.randomEvents.cart;
    if (cart && this.inView(cart.y) && this.ticks - this.lastClack > 16) {
      this.lastClack = this.ticks;
      this.audio.cartClack();
    }
    this.machines.update();
    if (this.factory.update(sim, this.fx, this.camera.y, this.display.h)) this.audio.forgeClank();
    this.ambient();
    this.machineFx();
    this.musicTick();
    if (this.ticks - this.savedAtTick >= AUTOSAVE_TICKS) this.save();
  }

  /**
   * How far the player moves the view this tick, in rows: the wheel over the
   * play area, the arrow keys or W and S held, Page Up and Down; Home eases
   * back to the dig front.
   */
  private scrollRows(inPlay: boolean): number {
    const input = this.input;
    let rows = inPlay ? input.wheel * ROWS_PER_NOTCH : 0;
    if (this.heldKey('lookUp')) rows -= KEY_SCROLL_ROWS * TICK_DT;
    if (this.heldKey('lookDown')) rows += KEY_SCROLL_ROWS * TICK_DT;
    const page = Math.floor((this.display.h / TILE) * 0.75);
    if (this.pressedKey('pageUp')) rows -= page;
    if (this.pressedKey('pageDown')) rows += page;
    if (this.pressedKey('home')) this.camera.home(this.display.h);
    return rows;
  }

  /**
   * The abilities from the keyboard, and aimed ones. Keys 1 (dynamite), 3
   * (flare) and 4 (pillar charge) act straight at the pointer when it is
   * over the shaft; anywhere else they start aiming, like their buttons.
   * Key 2 is Overdrive, key 5 the Seismic Hammer. Returns where each aimed
   * ability goes off this tick.
   */
  private abilityKeys(pointer: { x: number; y: number } | null): Record<Aimed, { x: number; y: number } | null> {
    const input = this.input;
    const out: Record<Aimed, { x: number; y: number } | null> = { dynamite: null, flare: null, pillar: null };
    if (this.aim && !this.owns(this.aim)) this.aim = null;
    if (this.pressedKey('overdrive')) this.requestOverdrive();
    if (this.pressedKey('hammer')) this.requestHammer();
    for (const kind of AIMED) {
      if (!this.pressedKey(kind)) continue;
      if (!this.owns(kind)) continue;
      if (!pointer) {
        this.toggleAim(kind);
        continue;
      }
      this.aim = null;
      if (this.abilityReady(kind)) out[kind] = pointer;
      else this.audio.deny();
    }
    if (!this.aim) return out;
    if (input.rightPressed || input.keyPressed('Escape')) {
      this.aim = null;
      return out;
    }
    if (input.pressed && pointer) {
      out[this.aim] = pointer;
      this.aim = null;
      this.holdOff = true;
    }
    return out;
  }

  /** Does the player have this aimed ability? */
  owns(kind: Aimed): boolean {
    const sim = this.sim;
    if (kind === 'dynamite') return sim.hasDynamite;
    return sim.blueprints.has(kind === 'flare' ? 'flare' : 'pillarCharges');
  }

  /** Can it be used right now? */
  abilityReady(kind: Aimed): boolean {
    const sim = this.sim;
    if (kind === 'dynamite') return sim.explosives.ready;
    return sim.cooldowns[kind as AbilityId] === 0;
  }

  /** Starts or stops aiming (an ability's button, or its key with the pointer away from the shaft). */
  toggleAim(kind: Aimed = 'dynamite'): void {
    if (this.aim === kind) this.aim = null;
    else if (this.owns(kind) && this.abilityReady(kind)) this.aim = kind;
    else this.audio.deny();
  }

  /** Asks for the Seismic Hammer (its button or key 5). */
  requestHammer(): void {
    const sim = this.sim;
    if (!sim.blueprints.has('seismicHammer')) return;
    if (sim.cooldowns.hammer === 0) this.hammerQueued = true;
    else this.audio.deny();
  }

  /** Asks for an Overdrive (the button or key 2). */
  requestOverdrive(): void {
    const d = this.sim.drill;
    if (!d.installed) return;
    if (d.cooldown === 0) this.overdriveQueued = true;
    else this.audio.deny();
  }

  private keys(): void {
    const input = this.input;
    if (this.pressedKey('mute')) this.setMuted(!this.settings.muted);
    // (under a menu the dock is not on screen to slide)
    if (this.pressedKey('dock') && !this.menus.isOpen) this.toggleDock();
    if (input.keyPressed('F3')) this.showOverlay = !this.showOverlay;
    if (input.keyPressed('F4')) this.frame.debugView = (this.frame.debugView + 1) % Frame.DEBUG_VIEWS.length;
    if (!this.debug) return;
    const sim = this.sim;
    if (input.keyPressed('BracketRight')) sim.cheatPower *= 2;
    if (input.keyPressed('BracketLeft')) sim.cheatPower = Math.max(1, sim.cheatPower / 2);
    if (input.keyPressed('Equal')) sim.cash += Math.max(100, sim.cash);
    // a Plate Core, so the Workshop can be tried without breaking slabs first
    if (input.keyPressed('KeyC')) {
      sim.cores++;
      sim.stats.cores++;
    }
    if (input.keyPressed('KeyJ')) this.jumpDown();
  }

  /**
   * Debug (J): digs the lift's columns down to the next slab, so the deep
   * biomes can be tried without a long run; standing on a slab, breaks it
   * first. Under The Bedrock it stops at the Heart's chamber, and in the
   * Abyss it goes a hundred meters at a time. Nothing is paid for what this
   * digs.
   */
  private jumpDown(): void {
    const sim = this.sim;
    const w = this.world;
    let b = sim.slabs.current;
    if (b >= 0 && w.deepestDug >= slabTopRow(b) - 1) {
      sim.slabs.breakSlab(b);
      b = sim.slabs.current;
    }
    const to = b >= 0 ? slabTopRow(b) - 1 : sim.heart.alive ? HEART_CHAMBER_TOP - 1 : Math.min(w.rows - 1, w.deepestDug + 100);
    const c0 = sim.lift.col0;
    for (let r = 0; r <= to; r++) for (let c = c0 - 1; c <= c0 + 2; c++) if (w.isSolid(c, r) && r <= w.lockedBelow) w.damage(c, r, Infinity);
    sim.nextFlag = Math.max(sim.nextFlag, (Math.floor(sim.depth / FLAG_EVERY_M) + 1) * FLAG_EVERY_M);
    this.refresh();
  }

  /** Is world y within the view, give or take a margin? Sounds far off screen are not played. */
  private inView(y: number, margin = 48): boolean {
    return y > this.camera.y - margin && y < this.camera.y + this.display.h + margin;
  }

  /** Turns what the simulation reported this tick into effects, sound and interface feedback. */
  private react(): void {
    const { sim, fx, audio } = this;
    const cols = sim.world.cols;
    const lift = sim.lift;
    let hardest = -1;
    let broke = false;
    let pickRow = -1;
    // machines and sparks break tiles too; their crumble is quieter and only heard nearby
    let worked = -1;
    let cracked = false;
    // a cave-in can destroy hundreds of tiles in one tick: only the first few get the full show
    let shown = 0;
    let slams = 0;
    let impacts = 0;
    let impactX = 0;
    let impactY = 0;
    const opened: UpgradeId[] = [];
    // slab hits come in bursts (the drill grinds every tick): summed, and only a few get effects
    let slabFx = 0;
    let slabDamage = 0;
    let slabX = 0;
    let slabY = 0;
    let slabHeavy = false;
    let blocked: 'armor' | 'unlit' | 'sealed' | null = null;
    let steam = 0;
    let trophies = 0;
    // the Heart's hits, summed like a slab's
    let heartFx = 0;
    let heartDamage = 0;
    let heartX = 0;
    let heartY = 0;
    let heartHeavy = false;
    this.byHand.length = 0;
    for (const e of sim.events) {
      switch (e.type) {
        case 'hit':
          fx.hit(e.x, e.y, e.mat);
          hardest = Math.max(hardest, isStone(e.mat) ? 1 : 0.15);
          break;
        case 'break': {
          const hard = isStone(e.mat) ? 1 : 0.15;
          if (e.by === 'pick') {
            broke = true;
            pickRow = Math.max(pickRow, e.row);
            hardest = Math.max(hardest, hard);
            this.byHand.push(e.row * cols + e.col);
            fx.breakTile(e.x, e.y, e.mat);
          } else if (e.by === 'quake') {
            this.byHand.push(e.row * cols + e.col);
            fx.breakTile(e.x, e.y, e.mat);
            if (shown === 0) audio.crumble(hard);
            shown++;
          } else if (DEFERRED.has(e.by)) {
            if (shown < 12) fx.shatter(e.x, e.y, e.mat);
            shown++;
          } else {
            // drill, moles, splinters, sparks, burning ground, the magnet
            if (this.byHand.length < IMMEDIATE_REDRAWS) this.byHand.push(e.row * cols + e.col);
            if (shown < 12) fx.breakTile(e.x, e.y, e.mat);
            if (this.inView(e.y)) worked = Math.max(worked, hard);
            shown++;
          }
          if (e.ore && shown < 24) {
            const ore = oreDef(e.ore);
            fx.oreBurst(e.x, e.y, ore.light, ore.rare ? 1 : 0.3);
          }
          break;
        }
        case 'crit': {
          fx.crit(e.x, e.y, e.double);
          audio.crit(e.double);
          const text = t(e.double ? 'crit.double' : 'crit.text', formatNumber(Math.round(e.damage)));
          this.floaters.add(text, e.x, e.y - 10, e.double ? COLORS.white : COLORS.gold, true, e.double);
          // a short freeze sells the hit; not on every one, or fast picks would stutter
          if (e.double || this.ticks - this.lastCrit > 30) {
            this.lastCrit = this.ticks;
            this.loop?.hitStop(e.double ? 0.06 : 0.03);
          }
          break;
        }
        case 'spark':
          fx.sparkJump(e.x, e.y, e.toX, e.toY);
          cracked = true;
          break;
        case 'splinter':
          fx.splinter(e.x, e.y, e.mat);
          cracked = true;
          break;
        case 'lucky':
          fx.lucky(e.x, e.y);
          audio.lucky();
          this.floaters.add(t('lucky.text', e.mult), e.x, e.y - 12, COLORS.gold, true);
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
          break;
        case 'sale': {
          this.entities.emptied();
          this.factory.sold(sim, e.gems);
          const text = t('hud.gain', formatCash(e.amount));
          // a sale far above the usual is a big moment: a huge number and a punch of the counter
          const size = this.numberSize(e.amount);
          this.usualSale = this.usualSale > 0 ? this.usualSale * 0.85 + e.amount * 0.15 : e.amount;
          if (size === 3) this.cashPulse = 1;
          fx.coins(lift.centerX, e.y - 14, e.amount);
          audio.sale();
          if (e.y - 70 - this.camera.y > 30 && this.inView(e.y, 0)) {
            this.floaters.add(text, lift.centerX, e.y - 40, COLORS.gold, true, Math.max(1, size) as NumberSize);
            if (e.bonus) this.floaters.add(t('sale.bonus'), lift.centerX, e.y - 62, COLORS.good, true);
          } else {
            // where it sold is out of view: show the number under the cash counter instead
            const { play } = this.layout;
            this.floaters.add(text, play.x + Math.floor(play.w / 2), 50, COLORS.gold, false, Math.min(2, size) as NumberSize);
            if (e.bonus) this.floaters.add(t('sale.bonus'), play.x + Math.floor(play.w / 2), 64, COLORS.good, false);
          }
          if (e.bonus) audio.lucky();
          this.cashPulse = 1;
          break;
        }
        case 'buy':
          audio.buy();
          this.ui.pulse(e.id);
          break;
        case 'milestone':
          audio.milestone();
          this.ui.pulse(e.id);
          this.floaters.showBanner(extraName(e.extra), extraText(e.extra));
          break;
        case 'unlock':
          opened.push(e.id);
          break;
        case 'denied':
          audio.deny();
          break;
        case 'floor': {
          this.factory.built(e.id, fx);
          this.ui.pulse(`floor:${e.id}`);
          audio.build();
          const name = t(`floor.${e.id}`);
          if (e.level === 1) this.floaters.showBanner(t('factory.built', name), floorEffect(e.id, e.level), RAMPS.ingot[4], 3);
          else this.floaters.add(t('factory.upgraded', name, e.level), FACTORY_X + FLOOR_W / 2, -FLOOR_H * (FLOOR_IDS.indexOf(e.id) + 1), RAMPS.ingot[5], true);
          break;
        }
        case 'ingot':
          this.factory.pour();
          if (this.inView(-FLOOR_H, 0)) {
            audio.ingot();
            this.floaters.add(t('factory.ingot', e.count), FACTORY_X + 100, -FLOOR_H + 20, RAMPS.ingot[5], true);
          }
          break;
        case 'droneHit':
          if (this.inView(e.y)) {
            if (e.sapper) fx.sapperHit(e.x, e.y, e.mat);
            else fx.droneHit(e.x, e.y, e.mat);
            // (a swarm strikes many times a second: one sound now and then is enough)
            if (this.ticks - this.lastDroneSound > 9) {
              this.lastDroneSound = this.ticks;
              if (e.sapper) audio.sapperHit();
              else audio.droneHit();
            }
          }
          break;
        case 'droneBreak':
          if (this.inView(e.y)) {
            fx.droneBreak(e.x, e.y);
            if (this.ticks - this.lastDroneSound > 9) {
              this.lastDroneSound = this.ticks;
              audio.ram();
            }
          }
          break;
        case 'haul':
          if (this.inView(e.y)) {
            fx.haul(e.x, e.y, e.count);
            if (this.ticks - this.lastHaulSound > 12) {
              this.lastHaulSound = this.ticks;
              audio.haul();
            }
          }
          break;
        case 'flag':
          audio.flag();
          this.floaters.showBanner(t('hud.meters', e.depth), t('flag.reached', formatCash(e.reward)));
          fx.coins(10, (e.depth / METERS_PER_TILE) * TILE - 8, e.reward);
          this.cashPulse = 1;
          break;
        case 'tremble': {
          const size = Math.min(1, Math.log10(e.tiles + 1) / 3);
          // a quake or a chain sets off many small ones: do not groan for each
          if (e.tiles >= 3 && this.ticks - this.lastRumble > 18) {
            this.lastRumble = this.ticks;
            audio.rumble(size);
          }
          break;
        }
        case 'cavein':
          this.caveIn(e);
          this.activity = Math.min(1, this.activity + 0.25 + Math.min(0.4, e.tiles / 200));
          break;
        case 'impact':
          impacts++;
          impactX += e.x;
          impactY += e.y;
          if (slams++ < 14) fx.slam(e.x, e.y, e.mat, Math.min(1, Math.log10(1 + e.count) / 1.4 + e.energy / 400), e.shattered);
          break;
        case 'quake':
          if (e.on) {
            audio.quake();
            this.floaters.showBanner(t('quake.title'), t('quake.sub'));
          }
          break;
        case 'drillDown': {
          const x = (sim.drill.lane(lift.col0) + 1) * TILE;
          const y = (e.row + 1) * TILE;
          fx.drillStep(x, y);
          if (this.ticks - this.lastStep > 20 && this.inView(y)) {
            this.lastStep = this.ticks;
            audio.thud();
          }
          break;
        }
        case 'overdrive':
          audio.overdrive(e.on);
          if (e.on) {
            const y = sim.drill.y;
            this.floaters.add(t('overdrive.on'), (sim.drill.lane(lift.col0) + 1) * TILE, y - 6, COLORS.gold, true, true);
          }
          break;
        case 'throw':
          audio.whoosh();
          audio.hiss(DYNAMITE_FUSE);
          break;
        case 'blast':
          fx.dynamite(e.x, e.y, e.radius, e.second);
          if (!e.second) this.machines.scorch(e.x, e.y);
          audio.boom();
          if (!e.second) this.loop?.hitStop(0.05);
          break;
        case 'chargeReady': {
          audio.ding();
          const r = this.ui.rects.get('ability:dynamite');
          if (r) this.floaters.add(t('charge.ready'), r.x + Math.floor(r.w / 2), r.y - 6, COLORS.gold, false);
          break;
        }
        case 'magnetPull':
          fx.magnetBeam(lift.centerX, lift.y - 10, e.x, e.y);
          if (this.inView(e.y)) audio.zap();
          break;
        case 'molePlant':
          if (this.inView(e.y)) audio.tick();
          break;
        case 'slabMet': {
          const def = SLAB_DEFS[e.biome];
          this.floaters.showBanner(slabName(def.id), t('slab.met'), BIOMES[e.biome].color, 3.4);
          audio.slabMet();
          break;
        }
        case 'slabHit': {
          const heavy = e.cause === 'impact' || e.cause === 'blast';
          if (e.blocked === 'unlit' || e.blocked === 'sealed') {
            if (slabFx++ < 4) fx.deflect(e.x, e.y, e.blocked === 'unlit');
            blocked = e.blocked;
            slabX = e.x;
            slabY = e.y;
            break;
          }
          if (slabFx++ < 6) {
            fx.slabHit(e.x, e.y, tileDef(SLAB_TILES[e.biome]).material, heavy);
            if (e.blocked === 'armor') fx.deflect(e.x, e.y, false);
          }
          if (e.blocked === 'armor') blocked = 'armor';
          slabDamage += e.damage;
          slabX = e.x;
          slabY = e.y;
          slabHeavy = slabHeavy || heavy;
          break;
        }
        case 'slabBreak': {
          const def = SLAB_DEFS[e.biome];
          // the last plate: what lies under it is for a later day, but it can be heard
          if (e.biome === BIOME_COUNT - 1) this.floaters.showBanner(t('finale.title'), t('finale.sub'), RAMPS.corePink[4], 4);
          const top = slabTopRow(e.biome);
          const x0 = (e.cols[0] ?? sim.lift.col0) * TILE;
          const x1 = ((e.cols[e.cols.length - 1] ?? sim.lift.col0 + 1) + 1) * TILE;
          fx.slabBreak(x0, x1, (top + 1.5) * TILE, tileDef(SLAB_TILES[e.biome]).material);
          fx.coins(e.x, e.y - 8, e.cash);
          fx.cores(e.x, e.y, e.cores);
          audio.slabBreak();
          this.floaters.shout(t('slab.broken', slabName(def.id).toUpperCase()), t('slab.reward', formatCash(e.cash + 1e-6), e.cores), COLORS.gold);
          this.loop?.hitStop(0.15);
          this.cashPulse = 1;
          break;
        }
        case 'find':
          this.found(e);
          break;
        case 'blueprint':
          audio.anvil();
          this.floaters.showBanner(t('blueprint.built', blueprintName(e.id)), blueprintText(e.id));
          break;
        case 'biome': {
          const b = BIOMES[e.biome];
          this.floaters.showBanner(biomeName(b.id), `${t('biome.depth', e.biome * 100)}   ${biomeText(b.id)}`, b.color, 3.8);
          audio.sting(e.biome);
          break;
        }
        case 'critFlash': {
          const [r, g, b] = rgb01(RAMPS.crystalCyan[4]);
          fx.lamp(e.x, e.y, CRIT_FLASH_RADIUS, r, g, b, 1.3, CRIT_FLASH_SECONDS);
          break;
        }
        case 'molePop':
          fx.pop(e.x, e.y);
          audio.pop();
          break;
        case 'moleDaze':
          if (this.inView(e.y)) audio.boing();
          break;
        case 'moleDeliver':
          if (this.inView(e.y)) audio.pickup(0);
          break;
        // ---- milestone 6
        case 'overheat': {
          const p = this.hover ? { x: this.hover.col * TILE + 8, y: this.hover.row * TILE + 8 } : { x: lift.centerX, y: lift.y };
          if (e.on) {
            fx.overheat(p.x, p.y);
            audio.overheat();
            this.floaters.add(t('heat.over'), p.x, p.y - 16, COLORS.bad, true, true);
          } else {
            audio.cooled();
            this.floaters.add(t('heat.cool'), p.x, p.y - 14, COLORS.cyan, true);
          }
          break;
        }
        case 'tooHot':
          if (this.ticks - this.lastSizzle > 20) {
            this.lastSizzle = this.ticks;
            fx.steam(e.x, e.y, 0.5);
            audio.sizzle();
          }
          break;
        case 'lavaSpill':
          fx.lavaSpill(e.x, e.y, e.seep);
          if (this.inView(e.y)) audio.lava();
          this.floaters.add(t(e.seep ? 'lava.seep' : 'lava.spill'), e.x, e.y - 14, RAMPS.lava[5], true);
          break;
        case 'lavaCool':
        case 'lavaQuench':
          if (steam++ < 4 && this.inView(e.row * TILE)) fx.steam(e.col * TILE + 8, e.row * TILE + 6, e.type === 'lavaQuench' ? 1 : 0.5);
          break;
        case 'archFall':
          fx.archFall(e.x, e.y, e.stones);
          audio.arch();
          this.floaters.add(t('arch.fall'), e.x, e.y - 14, COLORS.gold, true, true);
          break;
        case 'lockBroken':
          fx.lockBreak(e.x, e.y, e.left === 0);
          audio.lockBreak(e.left === 0);
          if (e.left > 0) this.floaters.add(t('lock.broken', e.left), e.x, e.y - 16, RAMPS.rune[4], true, true);
          else this.floaters.shout(t('lock.last').toUpperCase(), slabName(SLAB_DEFS[e.biome].id), RAMPS.rune[4]);
          break;
        case 'slabPhase': {
          const y = slabTopRow(e.biome) * TILE;
          fx.phase(lift.centerX, y);
          audio.phase();
          this.floaters.showBanner(t('slab.phase', phaseName(e.phase)), slabRule(SLAB_DEFS[PHASE_SLABS[e.phase] ?? 6].id), BIOMES[e.biome].color, 2.6);
          break;
        }
        case 'regrow':
          if (this.inView(e.row * TILE, 0)) {
            fx.coreGrow(e.col * TILE + 8, e.row * TILE + 8);
            if (this.ticks - this.lastGrow > 30) {
              this.lastGrow = this.ticks;
              audio.regrow();
            }
          }
          break;
        case 'deepCore':
          fx.cores(e.x, e.y, 1);
          audio.cores();
          this.floaters.add(t('deepCore.text', e.tiles, biomeName(BIOMES[e.biome].id)), e.x, e.y - 30, RAMPS.plateCore[4], true, true);
          break;
        case 'flare':
          fx.flareLit(e.x, e.y);
          audio.flare();
          break;
        case 'pillar':
          fx.pillar(e.x, e.y);
          audio.pillar();
          this.loop?.hitStop(0.04);
          break;
        case 'hammer':
          fx.hammer(e.x, e.y);
          audio.hammer();
          this.loop?.hitStop(0.1);
          if (e.free) this.floaters.add(t('breaker.text'), e.x, e.y - 24, COLORS.gold, true, true);
          break;
        case 'mortar':
          audio.mortar();
          break;
        case 'abilityReady': {
          audio.ding();
          const r = this.ui.rects.get(`ability:${e.id}`);
          if (r) this.floaters.add(t('ability.ready'), r.x + Math.floor(r.w / 2), r.y - 6, COLORS.gold, false);
          break;
        }
        case 'chute':
          if (this.ticks - this.lastChute > 8) {
            this.lastChute = this.ticks;
            fx.chute(e.x, e.y, tileDef(this.world.tileAt(Math.floor(e.x / TILE), Math.floor(e.y / TILE))).material);
            if (this.inView(e.y)) audio.chute();
          }
          break;
        // ---- milestone 7
        case 'levelUp':
          this.levelUp(e.level);
          break;
        case 'perk':
          audio.perk(e.rarity);
          this.floaters.showBanner(perkName(e.id), perkEffect(e.id, e.points), RARITY_COLORS[e.rarity] ?? COLORS.gold, 2.2);
          break;
        case 'piece':
          this.piece(e);
          break;
        case 'setComplete':
          this.setDone(e.set);
          break;
        case 'contractNew':
          // not for the slots filled in the first moment of a loaded game
          if (this.ticks > 30) audio.contractNew();
          break;
        case 'contractDone':
          this.contractDone(e.slot, e.contract);
          break;
        case 'buff':
          audio.buff(e.on);
          if (e.on) this.floaters.showBanner(buffName(e.id).toUpperCase(), t('buff.banner', buffText(e.id), Math.round(BUFF_SECONDS)), COLORS.gold, 2.4);
          break;
        case 'achievement':
          this.ui.achievement(e.id);
          this.host.unlockAchievement(e.id);
          trophies++;
          break;
        case 'event':
          this.randomEvent(e);
          break;
        case 'goldenHit':
          fx.goldenHit(e.x, e.y, e.value);
          audio.goldenHit();
          this.floaters.add(t('event.golden.hit', formatCash(e.value + 1e-6)), e.x, e.y - 16, COLORS.gold, true, true);
          this.loop?.hitStop(0.04);
          break;
        case 'cart':
          if (e.hit) {
            fx.cartHit(e.x, e.y);
            audio.cartHit();
            this.floaters.add(t('event.cartHit'), e.x, e.y - 30, COLORS.gold, true, true);
            this.loop?.hitStop(0.05);
          } else {
            audio.cartGone();
            if (this.inView(e.y)) this.floaters.add(t('event.cartGone'), e.x, e.y - 18, COLORS.dim, true);
          }
          break;
        case 'bonanza': {
          const { play } = this.layout;
          this.floaters.add(t('perk.bonanza.hit'), play.x + Math.floor(play.w / 2), 82, COLORS.gold, false, true);
          audio.lucky();
          break;
        }
        // ---- milestone 8
        case 'heartMet':
          this.floaters.showBanner(t('heart.met.title'), t('heart.met.sub'), RAMPS.heart[5], 4);
          audio.heartMet();
          break;
        case 'heartHit': {
          const heavy = e.cause === 'impact' || e.cause === 'blast';
          if (heartFx++ < 6) fx.heartHit(e.x, e.y, heavy);
          heartDamage += e.damage;
          heartX = e.x;
          heartY = e.y;
          heartHeavy = heartHeavy || heavy;
          break;
        }
        case 'heartBreak':
          fx.heartBreak(e.x, e.y);
          fx.coins(e.x, e.y - 8, e.cash);
          fx.cores(e.x, e.y, e.cores);
          audio.heartBreak();
          this.floaters.showBanner(t('heart.break.title'), t('heart.break.sub'), RAMPS.heart[5], 5);
          this.floaters.shout(t('heart.break.title').toUpperCase(), t('slab.reward', formatCash(e.cash + 1e-6), e.cores), RAMPS.corePink[4]);
          this.loop?.hitStop(0.3);
          this.cashPulse = 1;
          this.creditsDelay = CREDITS_DELAY;
          break;
        case 'shiftOpen':
          this.floaters.showBanner(t('shift.open.title'), t('shift.open.sub'), RAMPS.corePink[4], 4);
          this.ui.toast(t('shift.open.toast'), 'shard');
          this.ui.shiftOpened();
          audio.milestone();
          break;
        case 'node': {
          const node = treeNode(e.id);
          audio.node(node.keystone);
          this.ui.nodeTaken(e.id);
          if (node.keystone) this.floaters.showBanner(nodeName(e.id), t('tree.keystone'), RAMPS.corePink[4], 2.4);
          break;
        }
        case 'fragment':
          fx.fragment(e.x, e.y);
          audio.cores();
          this.floaters.add(t('fragment.text'), e.x, e.y - 30, RAMPS.plateCore[4], true, true);
          break;
      }
    }
    if (trophies > 0) audio.achievement();
    if (steam > 0 && this.ticks - this.lastSteam > 10) {
      this.lastSteam = this.ticks;
      audio.steam(Math.min(1, 0.3 + steam * 0.15));
    }
    if (hardest >= 0) audio.dig(hardest);
    if (broke) audio.crumble(hardest);
    else if (worked >= 0) audio.crumble(worked * 0.5);
    if (cracked) audio.splinter();
    if (slabDamage > 0) {
      if (slabHeavy || this.ticks - this.lastSlabSound > 4) {
        this.lastSlabSound = this.ticks;
        audio.slabHit(slabHeavy);
      }
      if (slabHeavy || this.ticks - this.lastSlabNumber > 12) {
        this.lastSlabNumber = this.ticks;
        this.floaters.add(formatNumber(Math.round(slabDamage)), slabX, slabY - 12, slabHeavy ? COLORS.gold : COLORS.cream, true, slabHeavy);
      }
    }
    if (heartDamage > 0) {
      if (heartHeavy || this.ticks - this.lastSlabSound > 4) {
        this.lastSlabSound = this.ticks;
        audio.heartHit(heartHeavy);
      }
      if (heartHeavy || this.ticks - this.lastSlabNumber > 12) {
        this.lastSlabNumber = this.ticks;
        this.floaters.add(formatNumber(Math.round(heartDamage)), heartX, heartY - 12, heartHeavy ? COLORS.gold : RAMPS.corePink[5], true, heartHeavy);
      }
    }
    if (blocked && this.ticks - this.lastBlockNote > 90) {
      this.lastBlockNote = this.ticks;
      audio.deflect(blocked === 'unlit');
      const note = blocked === 'unlit' ? 'slab.unlit' : blocked === 'sealed' ? 'lock.sealed' : 'slab.armor';
      this.floaters.add(t(note), slabX || sim.lift.centerX, (slabY || sim.lift.y) - 24, blocked === 'sealed' ? RAMPS.rune[4] : COLORS.cyan, true);
    }
    if (impacts > 0) this.crashed(impactX / impacts, impactY / impacts);
    if (opened.length > 0) this.opened(opened);
    // a dig at the bottom edge of the view brings the view down after it; nothing else moves it
    if (pickRow >= 0) this.camera.reveal(pickRow, this.display.h);
    for (let i = 0; i < sim.gems.count; i++) {
      if (sim.gems.state[i] === GemState.Flying) fx.trail(sim.gems.x[i], sim.gems.y[i] - 4, oreDef(sim.gems.ore[i]).light);
    }
    this.redraw();
    this.debris.track(sim.collapse, this.terrain);
  }

  /**
   * The slab in the fight shows its lost HP as cracks baked into the plate,
   * a level per fifth of the pool. A new level re-bakes its three rows (in
   * the background, like the rows of a cave-in); a regrowing Granite Shelf
   * heals the same way.
   */
  private slabCracks(): void {
    const b = this.sim.slabs.current;
    if (b < 0) return;
    const level = Math.min(4, Math.floor(this.sim.slabs.lost(b) * 5 + 1e-9));
    if (level === this.slabLevels[b]) return;
    this.slabLevels[b] = level;
    const top = slabTopRow(b);
    for (let r = top; r < top + SLAB_ROWS; r++) this.terrain.markStale(r);
  }

  /** A find opened: its show, its sound, its numbers. */
  private found(e: Extract<SimEvent, { type: 'find' }>): void {
    const { fx, audio } = this;
    const color = RARITY_COLORS[e.rarity] ?? RARITY_COLORS[0];
    switch (e.kind) {
      case Find.Cache:
        fx.chest(e.x, e.y, e.rarity);
        fx.coins(e.x, e.y - 6, e.cash);
        audio.chest(e.rarity);
        // three lines, stacked so the big one in the middle does not cover the others
        this.floaters.add(t('find.cache', rarityName(e.rarity)), e.x, e.y - 26, color, true, e.rarity >= 2);
        this.floaters.add(t('hud.gain', formatCash(e.cash + 1e-6)), e.x, e.y - 6, COLORS.gold, true, Math.min(2, this.numberSize(e.cash)) as NumberSize);
        if (e.cores > 0) {
          fx.cores(e.x, e.y, e.cores);
          audio.cores();
          this.floaters.add(t(e.cores === 1 ? 'find.core' : 'find.cores', e.cores), e.x, e.y - 46, RAMPS.plateCore[4], true);
        }
        this.cashPulse = 1;
        break;
      case Find.Geode:
        fx.geode(e.x, e.y, e.rarity);
        audio.geode(e.rarity);
        this.floaters.add(t('find.geode', rarityName(e.rarity)), e.x, e.y - 18, color, true, e.rarity >= 2);
        break;
      case Find.Fossil:
        if (e.piece && !e.duplicate) {
          fx.fossil(e.x, e.y);
          audio.fossil(true);
          const set = setOf(e.piece);
          const have = set.pieces.filter((id) => (this.sim.collection.get(id) ?? 0) > 0).length;
          this.floaters.showBanner(t('find.fossil', pieceName(e.piece)), t('find.fossil.set', setName(set.id), have, set.pieces.length), RAMPS.bone[4]);
        } else if (e.piece) {
          fx.fossil(e.x, e.y);
          audio.fossil(true);
          this.floaters.add(t('find.duplicate', pieceName(e.piece), formatCash(e.cash + 1e-6)), e.x, e.y - 14, COLORS.gold, true);
        } else {
          audio.fossil(false);
          this.floaters.add(t('find.dust'), e.x, e.y - 12, COLORS.dim, true);
        }
        break;
      case Find.Crystal: {
        const col = Math.floor(e.x / TILE);
        const row = Math.floor(e.y / TILE);
        fx.crystalBreak(e.x, e.y, crystalIsMagenta(this.world.seed, col, row));
        audio.crystal();
        break;
      }
      case Find.Rune:
        fx.rune(e.x, e.y);
        audio.rune();
        if (e.piece) this.pieceFound(e.piece, e.duplicate, e.cash, e.x, e.y, 'find.rune', RAMPS.rune[4]);
        break;
      case Find.Relic:
        fx.chest(e.x, e.y, e.rarity);
        fx.coins(e.x, e.y - 6, e.cash);
        fx.cores(e.x, e.y, e.cores);
        audio.relic();
        this.floaters.add(t('hud.gain', formatCash(e.cash + 1e-6)), e.x, e.y - 6, COLORS.gold, true);
        this.floaters.add(t(e.cores === 1 ? 'find.core' : 'find.cores', e.cores), e.x, e.y - 46, RAMPS.plateCore[4], true);
        if (e.piece) this.pieceFound(e.piece, e.duplicate, 0, e.x, e.y, 'find.relic', COLORS.gold);
        this.cashPulse = 1;
        break;
    }
  }

  /** A collection piece came out: a banner for a new one, a note for one that sold. */
  private pieceFound(piece: string, duplicate: boolean, cash: number, x: number, y: number, key: 'find.rune' | 'find.relic', color: number): void {
    if (duplicate) {
      if (cash > 0) this.floaters.add(t('find.duplicate', pieceName(piece), formatCash(cash + 1e-6)), x, y - 26, COLORS.gold, true);
      return;
    }
    const set = setOf(piece);
    const have = set.pieces.filter((id) => (this.sim.collection.get(id) ?? 0) > 0).length;
    this.floaters.showBanner(t(key, pieceName(piece)), t('find.fossil.set', setName(set.id), have, set.pieces.length), color);
  }

  /** New shop lines opened this tick: one toast for all of them. */
  private opened(ids: UpgradeId[]): void {
    const first = ids[0];
    const name = upgradeName(first);
    const text = ids.length === 1 ? t('unlock.toast', name) : t('unlock.toast.more', name, ids.length - 1);
    this.ui.toast(text, upgradeDef(first).icon);
    this.audio.chime();
  }

  /** Where a moment that belongs to the player happens: at the pointer if it is over the shaft, else at the cage. */
  private spot(): { x: number; y: number } {
    const h = this.hover;
    if (h) return { x: h.col * TILE + 8, y: h.row * TILE + 8 };
    return { x: this.sim.lift.centerX, y: this.sim.lift.y - 24 };
  }

  /** A level-up: a burst where the player is working, and the perk cards a moment later. */
  private levelUp(level: number): void {
    const p = this.spot();
    this.fx.levelUp(p.x, p.y);
    this.audio.levelUp();
    this.floaters.add(t('level.up', level), p.x, p.y - 22, COLORS.gold, true, true);
    if (!this.ui.perksOpen) this.perkDelay = PERK_DELAY;
  }

  /** A museum piece out of a cache, a geode, a crystal, a lava pocket or star diamond. */
  private piece(e: Extract<SimEvent, { type: 'piece' }>): void {
    if (e.duplicate) {
      if (e.cash > 0) this.floaters.add(t('find.duplicate', pieceName(e.piece), formatCash(e.cash + 1e-6)), e.x, e.y - 26, COLORS.gold, true);
      return;
    }
    this.fx.piece(e.x, e.y);
    this.audio.piece();
    const set = setOf(e.piece);
    const have = set.pieces.filter((id) => (this.sim.collection.get(id) ?? 0) > 0).length;
    this.floaters.showBanner(t('find.piece', pieceName(e.piece)), t('find.fossil.set', setName(set.id), have, set.pieces.length), COLORS.gold);
  }

  /** A museum set is whole: its bonus is on. */
  private setDone(id: string): void {
    const p = this.spot();
    this.fx.setComplete(p.x, p.y);
    this.audio.setComplete();
    this.floaters.showBanner(t('museum.setDone'), `${setName(id)}: ${setBonus(id)}`, COLORS.gold, 3.6);
    this.loop?.hitStop(0.08);
  }

  /** A contract paid: the till, coins out of the tracker, and its slot says what it paid. */
  private contractDone(slot: number, c: Contract): void {
    this.audio.contractDone();
    if (c.cores > 0) this.audio.cores();
    this.ui.contractPaid(slot, t('contract.hud.done', formatCash(c.cash + 1e-6)));
    const { play } = this.layout;
    this.fx.coins(play.x + play.w - 40 + this.camX, this.camera.y + 64 + slot * 17, c.cash);
    this.cashPulse = 1;
  }

  /** A random event begins (or one that lasts ends). */
  private randomEvent(e: Extract<SimEvent, { type: 'event' }>): void {
    if (!e.on) return;
    this.audio.event(e.kind);
    const { play } = this.layout;
    switch (e.kind) {
      case 'goldenVein':
        this.floaters.showBanner(t('event.goldenVein'), t('event.goldenVein.sub', GOLDEN_SECONDS), COLORS.gold, 3.2);
        this.fx.piece(e.x, e.y);
        break;
      case 'gemRain':
        this.floaters.showBanner(t('event.gemRain'), t('event.gemRain.sub'), COLORS.cyan, 2.8);
        break;
      case 'lostCart':
        this.floaters.showBanner(t('event.lostCart'), t('event.lostCart.sub'), COLORS.gold, 2.8);
        break;
      case 'tremor':
        this.floaters.showBanner(t('event.tremor'), t('event.tremor.sub'), COLORS.bad, 2.6);
        this.fx.tremorShake(play.x + this.camX, play.x + play.w + this.camX, this.camera.y, this.camera.y + this.display.h);
        this.audio.rumble(1);
        break;
    }
  }

  /**
   * Effects that run as long as a machine works: grit from the bit, chips
   * from moles' claws, sparks from burning fuses, embers on burning ground.
   * Also keeps the drill's own sound going.
   */
  private machineFx(): void {
    const { sim, fx } = this;
    const world = sim.world;
    const d = sim.drill;
    const col0 = sim.lift.col0;
    let drone = 0;
    if (d.installed && d.working) {
      const row = d.row + 1;
      const y = row * TILE;
      if (this.ticks % (d.overdriving ? 1 : 3) === 0) {
        const [c0, c1] = d.span(col0);
        const col = c0 + Math.floor(Math.random() * (c1 - c0 + 1));
        const mat = world.isSolid(col, row) ? tileDef(world.tileAt(col, row)).material : tileDef(world.tileAt(col0, row)).material;
        fx.grind(col * TILE + TILE / 2, y, mat, d.overdriving);
      }
      // the reamer cuts the cage's way beside the rig
      if (d.reamCol >= 0 && this.ticks % 4 === 0) fx.grind(d.reamCol * TILE + TILE / 2, (d.reamRow + 1) * TILE - 2, tileDef(world.tileAt(d.reamCol, d.reamRow)).material, false);
      // the drone fades with the distance from the middle of the view
      const mid = this.camera.y + this.display.h / 2;
      const near = Math.max(0, 1 - Math.abs(y - mid) / (this.display.h * 1.2));
      drone = (d.overdriving ? 1 : 0.5) * near;
    }
    this.audio.drill(drone);

    for (const m of sim.crew.moles) {
      if (m.act !== MoleAct.Dig || m.target < 0 || this.ticks % 6 !== m.index % 6) continue;
      const col = m.target % world.cols;
      const row = (m.target - col) / world.cols;
      if (!world.isSolid(col, row)) continue;
      // chips fly from the face of the tile the mole is working on
      const x = m.x + 8 + Math.sign(col * TILE + 8 - (m.x + 8)) * 6;
      const y = m.y + 8 + Math.sign(row * TILE + 8 - (m.y + 8)) * 6;
      fx.scrape(x, y, tileDef(world.tileAt(col, row)).material);
      if (this.ticks - this.lastScratch > 9 && this.inView(y, 0)) {
        this.lastScratch = this.ticks;
        this.audio.scratch();
      }
    }
    for (const st of sim.explosives.sticks) fx.fuse(st.x + 2, st.y - 6);
    for (const c of sim.crew.charges) {
      if (!c.armed || this.ticks % 2 !== 0) continue;
      const col = c.cell % world.cols;
      const row = (c.cell - col) / world.cols;
      fx.fuse(col * TILE + 12, row * TILE + 5);
    }
    const burning = sim.explosives.burning;
    for (let k = 0; k < burning.length && k < 24; k++) {
      if ((this.ticks + k) % 5 !== 0) continue;
      const col = burning[k].cell % world.cols;
      const row = (burning[k].cell - col) / world.cols;
      fx.embers(col * TILE + TILE / 2, row * TILE + TILE / 2);
    }
  }

  /** Rock let go. The noise and the ring come when it lands (see crashed). */
  private caveIn(e: Extract<SimEvent, { type: 'cavein' }>): void {
    const size = Math.min(1, Math.log10(e.tiles) / 3);
    this.falling = { size, big: e.big };
    this.fx.quakeHit(e.x, e.y, size * 0.4, false);
    if (!e.big) return;
    const cash = formatCash(e.bounty + 1e-6);
    let sub = e.chain > 0 ? t('cavein.chain', e.chain + 1, cash, e.tiles) : t('cavein.tiles', cash, e.tiles);
    if (e.jackpot) sub = t('cavein.jackpot', cash, e.tiles);
    this.cashPulse = 1;
    this.floaters.shout(t('cavein.magnitude', e.magnitude.toFixed(1)), sub, e.jackpot || e.chain > 0 ? COLORS.gold : COLORS.cream);
    if (e.chain > 0) this.audio.chain(e.chain);
    if (e.jackpot) this.audio.lucky();
  }

  /** Falling rock hit the ground this tick, around (x, y). */
  private crashed(x: number, y: number): void {
    const f = this.falling;
    this.falling = null;
    if (f?.big) {
      this.audio.crash(f.size);
      this.fx.quakeHit(x, y, f.size, true);
      // the biggest ones stop the world for a few frames
      if (f.size > 0.6) this.loop?.hitStop(0.02 + f.size * 0.05);
    } else if (this.ticks - this.lastThud > 5) {
      this.lastThud = this.ticks;
      this.audio.thud();
    }
  }

  /**
   * Passes changed cells on to the terrain. What the player broke directly
   * is redrawn at once. Everything a cave-in moves is only marked: those
   * rows are redrawn a little later, bottom-up, because the falling pieces
   * are drawn from the old picture until then (see view/debris.ts).
   */
  private redraw(): void {
    const w = this.world;
    if (w.changesLost) {
      w.changesLost = false;
      w.changes.length = 0;
      this.terrain.reset();
      this.gridDirty = true;
      return;
    }
    if (w.changes.length === 0) return;
    this.gridDirty = true;
    for (const i of w.changes) {
      const col = i % w.cols;
      const row = (i - col) / w.cols;
      if (this.byHand.includes(i)) this.terrain.dirtyTile(col, row);
      else this.terrain.markStale(row);
    }
    w.changes.length = 0;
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
      if (row >= 0 && col >= 0 && col < world.cols && world.isOpen(col, row)) this.fx.motes(x, y, biomeIndexForRow(row));
    }
    const viewRow = Math.floor((this.camera.y + this.display.h / 2) / TILE);
    const viewBiome = biomeIndexForRow(Math.max(0, viewRow));
    this.audio.ambience(viewBiome, Math.max(0, viewRow));
    // water drips from the ceilings of the Stone biome
    if (viewBiome === 1 && this.ticks % 11 === 0) {
      const col = Math.floor(Math.random() * world.cols);
      const row = Math.floor((this.camera.y + Math.random() * this.display.h) / TILE);
      if (row > 0 && world.isOpen(col, row) && world.isSolid(col, row - 1)) this.fx.drip(col * TILE + 2 + Math.random() * 12, row * TILE);
    }
    const slab = this.sim.slabs.current;
    // the Mirror Plate glints where light falls on it: that is where it can be hurt
    const rule = slab >= 0 ? this.sim.slabs.rule(slab) : -1;
    if (rule === SlabRule.Mirror && this.sim.slabs.met & (1 << slab)) {
      const top = slabTopRow(slab);
      for (let i = 0; i < 3; i++) {
        const x = Math.random() * world.cols * TILE;
        const y = (top + Math.random() * SLAB_ROWS) * TILE;
        if (this.inView(y, 0) && world.tileAt(Math.floor(x / TILE), Math.floor(y / TILE)) === SLAB_TILES[slab] && this.sim.litAt(x, y)) {
          this.fx.glint(Math.floor(x), Math.floor(y));
        }
      }
    }
    // a resting Granite Shelf grows back where you can see it
    if (rule === SlabRule.Regrows && this.ticks % 2 === 0) {
      const slabs = this.sim.slabs;
      if (slabs.idle[slab] * TICK_DT >= SLAB_REGROW_AFTER && slabs.hp[slab] < slabs.max[slab]) {
        this.fx.regrow(Math.random() * world.cols * TILE, slabTopRow(slab) * TILE + 2);
      }
    }
    // a venting plate breathes steam where it is open to the air
    if (rule === SlabRule.Vents && this.sim.slabs.met & (1 << slab) && this.ticks % 7 === 0) {
      const top = slabTopRow(slab);
      const col = Math.floor(Math.random() * world.cols);
      if (this.inView(top * TILE, 0) && world.isOpen(col, top - 1) && world.tileAt(col, top) === SLAB_TILES[slab]) {
        this.fx.steam(col * TILE + 4 + Math.random() * 8, top * TILE - 1, 0.4);
        if (Math.random() < 0.5) this.fx.embers(col * TILE + 8, top * TILE - 2);
      }
    }
    const sim = this.sim;
    // grit trickles from the underside of rock that is about to fall
    if (sim.collapse.unstableCount > 0) {
      for (let k = 0; k < 6; k++) {
        const col = Math.floor(Math.random() * world.cols);
        const row = Math.floor((this.camera.y + Math.random() * this.display.h) / TILE);
        if (row < 0 || row >= world.rows - 1) continue;
        if (sim.collapse.unstable[row * world.cols + col] === 0 || !world.isOpen(col, row + 1)) continue;
        this.fx.trickle(col * TILE + TILE / 2, (row + 1) * TILE, tileDef(world.tileAt(col, row)).material);
      }
    }
    if (sim.quaking && this.ticks % 2 === 0) {
      this.fx.quaking(play.x + Math.random() * play.w + this.camX, Math.random() * this.display.h + this.camera.y);
    }
    // the seismograph needle: swings with whatever shakes the screen
    if (this.ticks % 2 === 0) {
      const swing = Math.min(1, this.fx.tremor * 1.6 + (sim.quaking ? 0.55 : 0) + (sim.collapse.unstableCount > 0 ? 0.18 : 0));
      const sign = (this.ticks >> 1) % 2 === 0 ? 1 : -1;
      this.trace[this.traceHead] = sign * swing * (0.55 + Math.random() * 0.45) + (Math.random() - 0.5) * 0.06;
      this.traceHead = (this.traceHead + 1) % this.trace.length;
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
    this.frameTimes.add(frameSeconds * 1000);
    this.autoQuality(frameSeconds);
    this.gpu.begin();
    const quadsBefore = frame.batch.drawn;

    const camY = this.camera.at(alpha);
    const camX = this.camX;
    const surfaceCamY = -Math.round(display.h * SURFACE_AT);
    const lift = sim.lift;
    const liftY = Math.round(lift.prevY + (lift.y - lift.prevY) * alpha);

    const row0 = Math.floor(camY / TILE) - 1;
    const row1 = Math.floor((camY + display.h) / TILE) + 1;
    // a few rows above the view stay baked: rock that falls into view is drawn from them
    this.terrain.prepare(row0 - 3, row1, 1, this.debris.locked);
    // While rock is in the air the light map waits: the cells the rock left
    // already count as open, and lighting them now would make the falling
    // mass flare up as if it were lit from inside.
    if (this.gridDirty && sim.collapse.bodies.count === 0) {
      this.grid.compute();
      updateTexture(gl, this.gridTex, 'rg8', 0, 0, this.grid.w, this.grid.h, this.grid.data);
      this.gridDirty = false;
    }

    // ---- world
    frame.time = this.seconds;
    frame.beginWorld(camX, camY, fx.shakeX, fx.shakeY);
    let sets = 0;
    COLLECTION_SETS.forEach((set, i) => {
      if (setComplete(sim.collection, set)) sets |= 1 << i;
    });
    const museum = { x: this.layout.shaftX + this.titleX + MUSEUM_X, open: sim.collection.size > 0, sets };
    // (the sun keeps its place over the ground: under the title it moves aside with the shaft, clear of the logo)
    this.backdrop.draw(frame, camY, surfaceCamY, this.seconds, this.layout.play.x + this.layout.play.w * 0.8 + this.titleX, museum);
    this.terrain.draw(frame);
    this.debris.draw(frame, sim, this.terrain, alpha);
    frame.useTextures(assets.color, assets.aux, assets.w, assets.h);
    this.drawWorldSprites(alpha, liftY);
    frame.endWorld();

    // ---- light
    const lights: Light[] = [];
    const inPlay = input.inside && inside(this.layout.play, input.x, input.y);
    if (inPlay) {
      const flicker = 1 + Math.sin(this.seconds * 13) * 0.025 + Math.sin(this.seconds * 31) * 0.015;
      const radius = lanternRadius(sim.levels.lanternOil);
      lights.push({ x: input.x + camX, y: input.y + camY, radius, r: 1.0, g: 0.82, b: 0.56, intensity: 0.95 * flicker, height: 30, shadow: true });
      // Bright Lantern: a second, wide and soft light around the first
      if (sim.extras.has('brightLantern')) {
        lights.push({ x: input.x + camX, y: input.y + camY, radius: radius * 1.8, r: 1.0, g: 0.86, b: 0.66, intensity: 0.3 * flicker, height: 60, shadow: false });
      }
    }
    // the lamp in the lift cage: the second light that is always there, and it travels
    this.entities.light(frame, sim, alpha, liftY, lights);
    this.crystalLights(camY, lights);
    this.deep.lights(frame, sim, camY, display.h, lights);
    this.meta.lights(frame, sim, lights);
    this.machines.light(frame, sim, alpha, lights);
    this.factory.light(frame, sim, alpha, lights);
    // the work lamp on the headframe
    lights.push({ x: SHAFT_W / 2 - 17, y: -44, radius: 64, r: 1, g: 0.8, b: 0.5, intensity: 0.5, height: 24, shadow: false });
    fx.emit(lights);
    frame.lights(lights);
    this.lightsDrawn = lights.length;

    const midRow = Math.floor((camY + display.h * 0.5) / TILE);
    const look = this.lookAt((camY + display.h * 0.5) / TILE);
    // the floor ambient fades toward the Crystal Caves, where darkness is the mechanic, and partly returns below them
    const dim = midRow >= 395 ? Math.min(0.62, 0.35 + ((midRow - 395) / 20) * 0.27) : Math.min(1, Math.max(0.35, 1 - (midRow - 250) / 80));
    const env: Environment = { day: look.day, cave: look.cave, ambient: [0.25 * dim, 0.26 * dim, 0.33 * dim] };
    const grid = this.gridInfo();
    frame.resolve(grid, env);

    // ---- effects on top of the lit scene
    fx.dust.step(frameSeconds, this.seconds);
    frame.beginEffects();
    frame.effectSprites('alpha');
    frame.useTextures(assets.color, null, assets.w, assets.h);
    this.machines.drawScorch(frame);
    frame.external(() => fx.dust.draw(grid, env, dustColor(this.biome.wall), frame.banded));
    frame.external(() => fx.particles.draw(frame));
    // (under a menu the lantern still follows the pointer over the mine, but nothing is aimed at)
    const shell = this.menus.isOpen || this.menus.hidesInterface;
    const pointer = inPlay && !shell ? { x: input.x + camX, y: input.y + camY } : null;
    this.drawGroundMarks(pointer);
    this.deep.drawSight(frame, sim);
    if (this.aim === 'dynamite') this.drawBlastArea(pointer);
    else if (this.aim === 'pillar') this.drawPillarTarget(pointer);
    else if (this.aim === 'flare') this.drawFlareLanding(pointer);
    else if (!shell) this.drawSelection();
    frame.endEffects();
    // a quake tints the picture and pulls the vignette in, in a slow pulse
    const throb = sim.quaking ? 0.5 + Math.sin(this.seconds * 9) * 0.5 : 0;
    const beat = this.deep.beat;
    const grade = sim.quaking
      ? ([look.grade[0] * (1.05 + throb * 0.07), look.grade[1] * (0.98 - throb * 0.03), look.grade[2] * (0.94 - throb * 0.04)] as const)
      : beat > 0
        ? ([look.grade[0] * (1 + beat * 0.07), look.grade[1] * (1 + beat * 0.01), look.grade[2] * (1 + beat * 0.05)] as const)
        : look.grade;
    frame.finish({ flash: fx.flash, chroma: fx.chroma + (sim.quaking ? 0.6 : 0), vignette: sim.quaking ? 0.72 : 0.5, grade });

    // ---- interface
    frame.beginUI();
    this.canvas.begin();
    if (!this.menus.hidesInterface) {
      this.drawFlags(camY);
      this.ui.draw(this.canvas);
      this.drawLiftArrow(liftY - camY);
      this.drawGuides(camX, camY, inPlay && !this.menus.isOpen);
      this.floaters.draw(this.canvas, camX, camY, this.layout.play.x + Math.floor(this.layout.play.w / 2), this.ui.bossShown ? BOSS_ROOM : 0);
      this.ui.drawTop(this.canvas, input.x, input.y, display.w, display.h);
      this.drawControlPointer();
    } else if (this.credits !== null) {
      // credits rolled from the title: only their own layer, over the mine
      this.ui.drawTop(this.canvas, input.x, input.y, display.w, display.h);
    }
    this.menus.draw(this.canvas, input.x, input.y, display.w, display.h);
    if (this.showOverlay) this.drawOverlay();
    if (this.bench?.report) this.drawBenchReport();
    if (input.inside) {
      // over a menu, and over the interface that lies on the play area (the ability bar, the perk cards), the plain arrow
      if (this.menus.isOpen || this.menus.hidesInterface) this.canvas.sprite('cursor_arrow', input.x, input.y);
      else if (inPlay && this.ui.blocksPointer) this.canvas.sprite('cursor_arrow', input.x, input.y);
      else if (inPlay && this.aim === 'dynamite') this.drawStick(input.x, input.y);
      else if (inPlay && this.aim === 'flare') this.canvas.sprite('flare', input.x - 1, input.y - 7 + Math.round(Math.sin(this.seconds * 8)));
      else if (inPlay && this.aim === 'pillar') this.canvas.sprite('icon_pillar', input.x - 8, input.y - 8);
      else if (inPlay) this.drawPick(input.x, input.y);
      else this.canvas.sprite('cursor_arrow', input.x, input.y);
    }
    frame.endUI();
    this.gpu.end();
    this.bench?.frame(frameSeconds * 1000, this.gpu.last, frame.batch.drawn - quadsBefore, this.lightsDrawn);
  }

  /**
   * The color script for a row, blended over the twenty rows around a
   * biome border so the light and grade change while the slab passes by.
   */
  private lookAt(row: number): BiomeLook {
    // under the Heart's chamber, the Abyss: a cold color script of its own, blended in over twenty rows
    if (row > ABYSS_TOP - 10) {
      const core = BIOME_LOOKS[BIOME_COUNT - 1];
      const k = Math.min(1, (row - (ABYSS_TOP - 10)) / 20);
      const t = k * k * (3 - 2 * k);
      const mix = (a: readonly number[], c: readonly number[]): [number, number, number] => [
        a[0] + (c[0] - a[0]) * t,
        a[1] + (c[1] - a[1]) * t,
        a[2] + (c[2] - a[2]) * t,
      ];
      return { key: ABYSS_LOOK.key, day: mix(core.day, ABYSS_LOOK.day), cave: mix(core.cave, ABYSS_LOOK.cave), grade: mix(core.grade, ABYSS_LOOK.grade) };
    }
    const b = biomeIndexForRow(Math.max(0, Math.floor(row)));
    const edge = b * 100;
    const d = row - edge;
    const here = BIOME_LOOKS[b];
    if (b === 0 || d > 10) return here;
    const prev = BIOME_LOOKS[b - 1];
    const k = Math.min(1, Math.max(0, (d + 10) / 20));
    const t = k * k * (3 - 2 * k);
    const mix = (a: readonly number[], c: readonly number[]): [number, number, number] => [
      a[0] + (c[0] - a[0]) * t,
      a[1] + (c[1] - a[1]) * t,
      a[2] + (c[2] - a[2]) * t,
    ];
    return { key: here.key, day: mix(prev.day, here.day), cave: mix(prev.cave, here.cave), grade: mix(prev.grade, here.grade) };
  }

  /**
   * Exposed crystal clusters in view are lights in their own color: the
   * Crystal Caves have no daylight. The few nearest the middle of the view
   * cast shadows (as many as the quality allows).
   */
  private crystalLights(camY: number, out: Light[]): void {
    const w = this.world;
    const r0 = Math.max(0, Math.floor(camY / TILE) - 2);
    const r1 = Math.min(w.rows - 1, Math.floor((camY + this.display.h) / TILE) + 2);
    if (biomeIndexForRow(r1) < 3) return;
    const found: { x: number; y: number; magenta: boolean; d: number }[] = [];
    const mid = camY + this.display.h / 2;
    for (let r = r0; r <= r1; r++) {
      for (let c = 0; c < w.cols; c++) {
        if (FIND[w.tiles[r * w.cols + c]] !== Find.Crystal || !w.isExposed(c, r)) continue;
        // the light sits in front of the cluster, on the side it is open to
        const dx = w.isOpen(c - 1, r) ? -6 : w.isOpen(c + 1, r) ? 6 : 0;
        const dy = w.isOpen(c, r - 1) ? -6 : w.isOpen(c, r + 1) ? 6 : 0;
        const x = c * TILE + 8 + dx;
        const y = r * TILE + 8 + dy;
        found.push({ x, y, magenta: crystalIsMagenta(w.seed, c, r), d: Math.abs(y - mid) });
      }
    }
    found.sort((a, b) => a.d - b.d);
    const flicker = 0.92 + Math.sin(this.seconds * 2.3) * 0.08;
    found.slice(0, 14).forEach((f, i) => {
      const [r, g, b] = rgb01((f.magenta ? RAMPS.crystalMagenta : RAMPS.crystalCyan)[4]);
      out.push({ x: f.x, y: f.y, radius: CRYSTAL_LIGHT, r, g, b, intensity: 0.85 * flicker, height: 14, shadow: i < 4 });
    });
  }

  /** Lit things that are not terrain: headframe, lift, tile damage, loose ore, rock chips. */
  private drawWorldSprites(alpha: number, liftY: number): void {
    const { frame, assets, world } = this;
    const b = frame.batch;
    const ox = frame.originX;
    const oy = frame.originY;

    this.factory.draw(frame, this.sim);
    this.machines.draw(frame, this.sim, alpha, this.entities.ropeTop);
    this.entities.drawLift(frame, this.sim, liftY, alpha);
    this.deep.drawWorld(frame, this.sim, alpha);
    this.meta.drawWorld(frame, this.sim, alpha);

    const r0 = Math.max(0, Math.floor(oy / TILE));
    const r1 = Math.min(world.rows - 1, Math.floor((oy + frame.th) / TILE));
    for (let r = r0; r <= r1; r++) {
      for (let c = 0; c < world.cols; c++) {
        // a slab's cracks are baked into the plate (see slabCracks)
        const stage = world.crackStage(c, r);
        if (stage === 0) continue;
        const s = assets.rect(`crack_${stage - 1}_${ihash(c, r, world.seed) % CRACK_VARIANTS}`);
        b.quad(c * TILE - ox, r * TILE - oy, TILE, TILE, s.x, s.y, s.x + s.w, s.y + s.h, 1, 1, 1, 1, 0, 0, 1, 2);
      }
    }

    this.entities.drawGems(frame, this.sim, alpha, this.seconds);
    this.factory.drawDrones(frame, this.sim, alpha);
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
    // pointing down, it sits above the ability bar; pointing up, under the boss bar when there is one
    const y = up ? (this.ui.bossShown ? 70 : 62) + bob : this.display.h - 12 - this.ui.barRoom - bob;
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
    this.canvas.sprite(sim.pickTier > 0 ? `pick_t${sim.pickTier}_${best}` : `pick_${best}`, sx, sy);
  }

  /** Brackets on what the next hit will damage. Drawn over the lit scene so they always read. */
  /** One flat rectangle in the effects pass (alpha-blended, atlas bound). */
  private mark(x: number, y: number, w: number, h: number, r: number, g: number, b: number, a: number): void {
    const s = this.assets.rect('white');
    const f = this.frame;
    f.batch.quad(x - f.originX, y - f.originY, w, h, s.x + 1, s.y + 1, s.x + 2, s.y + 2, r, g, b, a, 0, 0, 0, 0);
  }

  /**
   * Everything that is painted onto the rock to explain it: the blur above
   * falling columns, the outline of what the next hit would bring down, the
   * stress view, and keystone markers. Drawn over the lit scene so it reads
   * in any light.
   */
  private drawGroundMarks(pointer: { x: number; y: number } | null): void {
    const { frame, assets, sim } = this;
    const w = sim.world;
    const cols = w.cols;
    const collapse = sim.collapse;
    const support = collapse.support;
    frame.effectSprites('alpha');
    frame.useTextures(assets.color, null, assets.w, assets.h);

    const dust = dustColor(this.biome.wall);
    if (collapse.bodies.count > 0) this.debris.streaks(frame, dust[0] + 0.3, dust[1] + 0.3, dust[2] + 0.3);

    const row0 = Math.max(0, Math.floor(frame.originY / TILE));
    const row1 = Math.min(w.rows - 1, Math.floor((frame.originY + frame.th) / TILE));
    const pulse = 0.5 + Math.sin(this.seconds * 7) * 0.5;
    const key = assets.rect('keystone');
    const hover = pointer ? this.hover : null;
    // Fall Numbers, and in the stress view the Stress Lens: what each keystone holds up
    const numbers = sim.extras.has('fallNumbers') || (this.stressView && sim.blueprints.has('stressLens'));
    this.keystones.length = 0;

    // ---- stress view: what hangs on a single tile, and which tiles those are
    const stress = this.stressView;
    const sense = !stress && sim.stressRange > 0 && hover !== null;
    if (stress || sense) {
      const reach2 = sim.stressRange * sim.stressRange;
      for (let row = row0; row <= row1; row++) {
        for (let col = 0; col < cols; col++) {
          const i = row * cols + col;
          if (!RIGID[w.tiles[i]]) continue;
          const x = col * TILE;
          const y = row * TILE;
          const keystone = support.load[i] > 0 && w.isExposed(col, row);
          if (stress) {
            if (collapse.unstable[i] > 0) this.mark(x, y, TILE, TILE, 1, 1, 1, 0.3);
            else if (keystone) this.mark(x, y, TILE, TILE, 1, 0.25, 0.2, 0.3 + pulse * 0.25);
            else if (support.risk[i]) this.mark(x, y, TILE, TILE, 1, 0.82, 0.3, 0.2);
            else this.mark(x, y, TILE, TILE, 0.35, 0.6, 1, 0.07);
          }
          if (!keystone || support.load[i] < CAVE_IN_MIN_TILES) continue;
          if (sense) {
            const dc = col - hover.col;
            const dr = row - hover.row;
            if (dc * dc + dr * dr > reach2) continue;
          }
          frame.batch.quad(x + 3 - frame.originX, y + 3 - frame.originY, key.w, key.h, key.x, key.y, key.x + key.w, key.y + key.h, 1, 1, 1, 0.75 + pulse * 0.25, 0, 0.4, 0, 0);
          if (numbers) this.keystones.push(i);
        }
      }
    }

    // ---- what the next hit would bring down: a tint and an outline around the whole mass
    if (sim.preview.tiles > 0 && hover) {
      const mask = support.fallMask;
      const a = 0.1 + pulse * 0.07;
      for (let row = row0; row <= row1; row++) {
        for (let col = 0; col < cols; col++) {
          const i = row * cols + col;
          if (!mask[i]) continue;
          const x = col * TILE;
          const y = row * TILE;
          this.mark(x, y, TILE, TILE, 1, 0.7, 0.2, a);
          if (row === 0 || !mask[i - cols]) this.mark(x, y, TILE, 1, 1, 0.86, 0.4, 0.95);
          if (row === w.rows - 1 || !mask[i + cols]) this.mark(x, y + TILE - 1, TILE, 1, 1, 0.86, 0.4, 0.95);
          if (col === 0 || !mask[i - 1]) this.mark(x, y, 1, TILE, 1, 0.86, 0.4, 0.95);
          if (col === cols - 1 || !mask[i + 1]) this.mark(x + TILE - 1, y, 1, TILE, 1, 0.86, 0.4, 0.95);
        }
      }
      if (sim.preview.tiles >= CAVE_IN_MIN_TILES) {
        const bob = Math.round(pulse * 2);
        frame.batch.quad(
          hover.col * TILE + 3 - frame.originX, hover.row * TILE + 2 - bob - frame.originY, key.w, key.h,
          key.x, key.y, key.x + key.w, key.y + key.h,
          1, 1, 1, 1,
          0, 0.6, 0, 0,
        );
      }
    }
  }

  /** The guided start points at an interface control (a tab, a price): an arrow beside it, nudging toward it. */
  private drawControlPointer(): void {
    const id = this.tutorial.control;
    // with the dock slid away, the way to a control in it is the handle that brings it back
    const r = id ? (this.ui.rects.get(id) ?? (this.settings.dockHidden ? this.ui.rects.get('dock:handle') : undefined)) : undefined;
    if (!r) return;
    const bob = Math.round(Math.sin(this.seconds * 6) * 2);
    this.canvas.sprite('point_right', r.x - 14 + bob, r.y + Math.floor(r.h / 2) - 5);
  }

  /**
   * The music follows the mine: its mood is the biome in view, and how busy
   * things are (digging, cave-ins, a quake, a boss on screen) brings in its
   * melody and its pulse. The busyness rises fast and fades over seconds.
   */
  private musicTick(): void {
    const sim = this.sim;
    if (this.ticks % (30 * TICK_HZ) === 1) this.host.setRichPresence(t('presence.digging', sim.depth, biomeName(this.biome.id)));
    this.activity *= ACTIVITY_FADE;
    if (this.byHand.length > 0 || this.sim.sinceSwing < 0.3) this.activity = Math.min(1, this.activity + 0.006);
    let floor = 0;
    if (sim.quaking) floor = 1;
    else if (this.ui.bossShown) floor = 0.75;
    const viewRow = Math.max(0, Math.floor((this.camera.y + this.display.h / 2) / TILE));
    const mood = viewRow >= ABYSS_TOP ? 7 : biomeIndexForRow(Math.min(viewRow, ABYSS_TOP - 1));
    this.audio.musicTick(mood, Math.max(floor, this.activity));
  }

  /** How loud a cash number is: by how it compares with a usual sale (the first sale is a big moment). */
  private numberSize(amount: number): NumberSize {
    if (this.usualSale <= 0) return 3;
    const r = amount / this.usualSale;
    return r < 0.15 ? 0 : r < 0.6 ? 1 : r < 2.5 ? 2 : 3;
  }

  /** Interface-layer guidance that follows the world: tutorial arrows and the size of the fall under the pointer. */
  private drawGuides(camX: number, camY: number, inPlay: boolean): void {
    const c = this.canvas;
    const sim = this.sim;
    const bob = Math.round(Math.sin(this.seconds * 6) * 2);
    for (const p of this.tutorial.pointers(sim)) {
      const x = p.col * TILE - camX;
      const y = p.row * TILE - camY;
      if (p.sprite === 'point_down') c.sprite(p.sprite, x + 4 + (p.inside ? 0 : 6), y + (p.inside ? 3 + Math.round(bob / 2) : -14 + bob));
      else c.sprite(p.sprite, x + 2 + (p.sprite === 'point_left' ? -bob : bob), y + 2);
    }
    // Fall Numbers: what each marked keystone holds up
    const load = sim.collapse.support.load;
    const cols = sim.world.cols;
    for (const i of this.keystones) {
      const col = i % cols;
      const row = (i - col) / cols;
      c.text(String(load[i]), col * TILE + 8 - camX, row * TILE - 2 - camY, { font: 'bold', outline: true, align: 'center', color: COLORS.gold });
    }
    // a pillar charge being aimed: how much its prop holds up
    if (inPlay && this.aim === 'pillar' && this.pillarAim >= 0) {
      const pc = this.pillarAim % cols;
      const pr = (this.pillarAim - pc) / cols;
      c.text(t('pillar.holds', load[this.pillarAim]), pc * TILE + 8 - camX, pr * TILE - 4 - camY, { font: 'bold', outline: true, align: 'center', color: COLORS.bad });
    }
    if (inPlay) this.drawHeat();
    if (inPlay && sim.preview.tiles >= 2 && !this.aim) {
      const big = sim.preview.tiles >= CAVE_IN_MIN_TILES;
      // the Stress Lens says how big a quake it would be
      const text = big && sim.blueprints.has('stressLens')
        ? t('cavein.lens', sim.preview.tiles, magnitude(sim.preview.mass).toFixed(1))
        : t('cavein.preview', sim.preview.tiles);
      c.text(text, this.input.x + 12, this.input.y + 8, { outline: true, font: big ? 'bold' : 'body', color: big ? COLORS.gold : COLORS.dim });
    }
  }

  private drawSelection(): void {
    const hover = this.hover;
    if (!hover) return;
    const { frame, assets } = this;
    const pulse = 0.75 + Math.sin(this.seconds * 6) * 0.2;
    // the box under the pointer is always there, dimmer where the pick cannot bite: the player always sees where it points
    if (!this.targets.some((t) => t.col === hover.col && t.row === hover.row)) {
      const s = assets.rect('select');
      frame.batch.quad(hover.col * TILE - 1 - frame.originX, hover.row * TILE - 1 - frame.originY, s.w, s.h, s.x, s.y, s.x + s.w, s.y + s.h, 1, 1, 1, 0.45, 0, 0.3, 0, 0);
    }
    for (const t of this.targets) {
      const center = t.col === hover.col && t.row === hover.row;
      const s = assets.rect(center ? 'select' : 'select_dot');
      const off = center ? -1 : 6;
      frame.batch.quad(t.col * TILE + off - frame.originX, t.row * TILE + off - frame.originY, s.w, s.h, s.x, s.y, s.x + s.w, s.y + s.h, 1, 1, 1, center ? pulse : 0.6, 0, 0.3, 0, 0);
    }
  }

  /**
   * While aiming: the ground the blast would reach, warmer toward the
   * middle. A stick thrown into open air drops first, so the area is shown
   * where it will come to rest.
   */
  private drawBlastArea(pointer: { x: number; y: number } | null): void {
    if (!pointer) return;
    const w = this.sim.world;
    const x = pointer.x;
    let y = pointer.y;
    const col = Math.floor(x / TILE);
    let row = Math.floor(y / TILE);
    if (!w.isSolid(col, row) || y < 0) {
      while (row + 1 < w.rows && !w.isSolid(col, row + 1)) row++;
      y = (row + 1) * TILE - 3;
    }
    const radius = this.sim.blast.radius;
    const reach = Math.ceil(radius);
    const c0 = Math.floor(x / TILE);
    const r0 = Math.floor(y / TILE);
    const pulse = 0.85 + Math.sin(this.seconds * 10) * 0.15;
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        const c = c0 + dx;
        const r = r0 + dy;
        if (!w.isSolid(c, r)) continue;
        const d = Math.hypot((c + 0.5) * TILE - x, (r + 0.5) * TILE - y) / TILE;
        if (d > radius) continue;
        this.mark(c * TILE, r * TILE, TILE, TILE, 1, 0.5, 0.18, (0.12 + 0.26 * (1 - d / radius)) * pulse);
      }
    }
    // where it will lie: a small mark when that is not under the pointer
    if (Math.abs(y - pointer.y) > TILE) this.mark(Math.round(x) - 2, Math.round(y) - 1, 5, 2, 1, 0.8, 0.4, 0.9);
  }

  /** While aiming a pillar charge: the tile it would blow (the same choice the charge makes). */
  private drawPillarTarget(pointer: { x: number; y: number } | null): void {
    this.pillarAim = -1;
    if (!pointer) return;
    const sim = this.sim;
    const i = sim.bestKeystone(Math.floor(pointer.x / TILE), Math.floor(pointer.y / TILE), PILLAR_REACH, PILLAR_REACH, false);
    if (i < 0) return;
    this.pillarAim = i;
    const cols = sim.world.cols;
    const c = i % cols;
    const r = (i - c) / cols;
    const pulse = 0.5 + Math.sin(this.seconds * 9) * 0.5;
    this.mark(c * TILE, r * TILE, TILE, TILE, 1, 0.3, 0.2, 0.25 + 0.3 * pulse);
    this.mark(c * TILE, r * TILE, TILE, 1, 1, 0.5, 0.3, 0.9);
    this.mark(c * TILE, r * TILE + TILE - 1, TILE, 1, 1, 0.5, 0.3, 0.9);
    this.mark(c * TILE, r * TILE, 1, TILE, 1, 0.5, 0.3, 0.9);
    this.mark(c * TILE + TILE - 1, r * TILE, 1, TILE, 1, 0.5, 0.3, 0.9);
  }

  /** While aiming a flare: where it will come to rest, and the ring of its light the Mirror Plate counts. */
  private drawFlareLanding(pointer: { x: number; y: number } | null): void {
    if (!pointer) return;
    const w = this.sim.world;
    const col = Math.floor(pointer.x / TILE);
    let row = Math.floor(pointer.y / TILE);
    let y = pointer.y;
    if (!w.isSolid(col, row)) {
      while (row + 1 < w.rows && !w.isSolid(col, row + 1)) row++;
      y = (row + 1) * TILE - 3;
    }
    const radius = FLARE_LIGHT_RADIUS * SLAB_LIT_SHARE;
    const spin = this.seconds * 0.6;
    for (let k = 0; k < 28; k++) {
      const a = spin + (k / 28) * Math.PI * 2;
      this.mark(Math.round(pointer.x + Math.cos(a) * radius), Math.round(y - 6 + Math.sin(a) * radius), 1, 1, 1, 0.55, 0.45, 0.7);
    }
    this.mark(Math.round(pointer.x) - 2, Math.round(y) - 1, 5, 2, 1, 0.6, 0.45, 0.9);
  }

  /** The pick's heat, beside the pointer, while it is warm: a small thermometer that blinks when overheated. */
  private drawHeat(): void {
    const h = this.sim.heat;
    if (h.level < 0.02 && !h.overheated) return;
    const c = this.canvas;
    const x = this.input.x + 13;
    const y = this.input.y - 30;
    const height = 22;
    const fill = Math.round((height - 2) * h.level);
    const hot = h.overheated;
    const blink = hot && (this.ticks >> 3) % 2 === 0;
    c.rect(x, y, 5, height, COLORS.ink, 0.85);
    c.rect(x + 1, y + 1 + (height - 2 - fill), 3, fill, hot ? COLORS.bad : h.level > 0.7 ? RAMPS.lava[3] : RAMPS.lava[4]);
    c.rect(x + 1, y + 1 + (height - 2 - fill), 1, fill, COLORS.white, 0.3);
    if (hot) c.text('!', x + 2, y - 10, { font: 'bold', outline: true, align: 'center', color: blink ? COLORS.white : COLORS.bad });
  }

  /** The aiming cursor: a stick of dynamite with a sputtering fuse. */
  private drawStick(x: number, y: number): void {
    const bob = Math.round(Math.sin(this.seconds * 8));
    this.canvas.sprite('dynamite', x - 3, y - 7 + bob);
    if (Math.floor(this.seconds * 12) % 2 === 0) this.canvas.rect(x + 1, y - 9 + bob, 1, 1, COLORS.gold);
  }

  /** `?bench` is over: its numbers in a panel over the play area (they are in the console as JSON too). */
  private drawBenchReport(): void {
    const r = this.bench?.report;
    if (!r) return;
    const c = this.canvas;
    const { play } = this.layout;
    const ms = (v: number): string => v.toFixed(1);
    const lines = [
      t('bench.title', r.seconds),
      t('bench.setup', r.quality, r.view),
      t('bench.frame', ms(r.frame.avg), ms(r.frame.p50), ms(r.frame.p95), ms(r.frame.p99), ms(r.frame.worst)),
      r.gpu ? t('bench.gpu', ms(r.gpu.avg), ms(r.gpu.p95), ms(r.gpu.worst)) : t('bench.noGpu'),
      t('bench.load', r.peakQuads, r.peakLights, r.caveIns, r.blasts),
      r.renderer.slice(0, 60),
      t('bench.note'),
    ];
    const w = Math.max(...lines.map((l) => c.textWidth(l))) + 24;
    const h = lines.length * 12 + 14;
    const x = play.x + Math.floor((play.w - w) / 2);
    const y = play.y + Math.floor((play.h - h) / 2);
    c.rect(x, y, w, h, COLORS.ink, 0.88);
    c.rect(x, y, w, 1, COLORS.cyan, 0.8);
    lines.forEach((line, i) => c.text(line, x + 12, y + 8 + i * 12, { font: i === 0 ? 'bold' : 'body', color: i === 0 ? COLORS.cyan : COLORS.cream }));
  }

  /** F3: numbers for developers and for judging performance on real hardware. */
  private drawOverlay(): void {
    const c = this.canvas;
    const { play } = this.layout;
    const d = this.display;
    const ft = this.frameTimes.summary();
    const lines = [
      `${Math.round(1000 / Math.max(1, this.frameMs))} fps  ${this.frameMs.toFixed(1)} ms`,
      `last 5 s: avg ${ft.avg.toFixed(1)}  p95 ${ft.p95.toFixed(1)}  worst ${ft.worst.toFixed(1)} ms`,
      this.gpu.available ? `gpu ${this.gpu.ms < 0 ? '...' : this.gpu.ms.toFixed(2) + ' ms'}` : 'gpu timer not offered by this browser',
      `lights ${this.lightsDrawn}  particles ${this.frame.quality.particles}  ?bench for a stress test`,
      `view ${d.w}x${d.h} at ${d.scale}x`,
      `quality ${this.frame.quality.name}${this.settings.quality === 'auto' ? ' (auto)' : ''}`,
      `draw calls ${this.frame.batch.calls}  quads ${this.frame.batch.drawn}`,
      `chips ${this.fx.chips.count}  gems ${this.sim.gems.count}  strips baked ${this.terrain.stripsBaked}`,
      `falling ${this.sim.collapse.bodies.count}  trembling ${this.sim.collapse.unstableCount}  drawn by hand ${this.debris.count}`,
      `tiles ${this.world.tilesBroken}  lift ${this.sim.lift.phase} ${this.sim.lift.load}/${this.sim.capacity}`,
      `drill row ${this.sim.drill.row}  moles ${this.sim.crew.moles.length}  sticks ${this.sim.explosives.sticks.length}  burning ${this.sim.explosives.burning.length}`,
      `showing: ${Frame.DEBUG_VIEWS[this.frame.debugView]} (F4)`,
      this.device.caps.renderer.slice(0, 44),
    ];
    this.frame.batch.calls = 0;
    this.frame.batch.drawn = 0;
    const x = play.x + play.w - 8;
    lines.forEach((line, i) => c.text(line, x, 34 + i * 10, { outline: true, align: 'right', color: COLORS.cyan }));
  }
}
