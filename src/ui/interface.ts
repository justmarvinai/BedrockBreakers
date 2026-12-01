import { BRANCH_COLORS, COLORS, FAMILY_COLORS, RAMPS, RARITY_COLORS, type Color } from '../art/ramps';
import { measure } from '../art/font';
import { ABYSS_TOP, BIOME_COUNT, HEART_ROWS, HEART_TOP, MAIN_ROWS, METERS_PER_TILE, TICK_DT, TILE, WORLD_ROWS } from '../config';
import type { Session } from '../app/session';
import type { Input } from '../engine/input';
import { ACHIEVEMENTS, ACHIEVEMENT_GROUPS, achievementDef, achievementProgress, type AchievementGroup } from '../game/achievements';
import {
  CONTRACTS_FROM_M,
  DRONE_EVERY,
  DRONE_MAX,
  FACTORY_MAX_LEVEL,
  SMELT_UNITS_PER_INGOT,
  FLARE_COOLDOWN,
  HAMMER_COOLDOWN,
  OVERDRIVE_COOLDOWN,
  PERK_POINTS,
  OFFLINE_CAP_SECONDS,
  PILLAR_COOLDOWN,
  SHARDS_BASE,
  SHARDS_CASH_UNIT,
  SHARDS_HEART,
  SHARDS_PER_SLAB,
  SHIFT_FROM_M,
  SLAB_REGROW_AFTER,
} from '../game/balance';
import { BIOMES, biomeIndexForRow } from '../game/biomes';
import { formatCash, formatNumber } from '../game/format';
import { DRONE_ROLES, type DroneRole } from '../game/drones';
import { FLOORS, FLOOR_IDS, floorDef } from '../game/factory';
import { COLLECTION_SETS, PIECE_IDS } from '../game/finds';
import type { Contract, ContractKind } from '../game/contracts';
import { completeSets, piecesOwned } from '../game/museum';
import { oreDef } from '../game/ores';
import { perkDef } from '../game/perks';
import { CARD_IDS, type CardId } from '../game/prestige';
import { TREE, canTake, reachable, treeNode, type Branch, type NodeId } from '../game/tree';
import { MoleAct, type Mole } from '../game/moles';
import { GROUPS, UPGRADES, bulkCost, nextMilestone, offered, type UpgradeDef, type UpgradeGroup, type UpgradeId } from '../game/shop';
import { SLAB_DEFS, SlabRule } from '../game/slabs';
import { BLUEPRINTS, BLUEPRINT_GROUPS, canBuild, type BlueprintGroup } from '../game/workshop';
import type { AbilityId } from '../game/sim';
import { slabTopRow } from '../game/worldgen';
import { wrapText, type UICanvas } from './canvas';
import type { Rect } from './layout';
import {
  achievementGroupName,
  achievementName,
  achievementText,
  awayText,
  biomeName,
  branchName,
  cardCost,
  cardGain,
  cardName,
  nodeName,
  nodeText,
  blueprintName,
  blueprintShort,
  blueprintText,
  extraName,
  extraText,
  floorEffect,
  pieceName,
  pieceText,
  groupName,
  moleName,
  buffName,
  buffText,
  contractGoal,
  oreName,
  perkEffect,
  perkFamilyName,
  perkName,
  rarityName,
  setBonus,
  setName,
  slabName,
  slabRule,
  t,
  trophyText,
  unlockText,
  upgradeBlurb,
  upgradeEffect,
  upgradeName,
  type StringId,
} from './strings';

type Cmd = (c: UICanvas) => void;
type ButtonStyle = 'normal' | 'on' | 'off' | 'go';
type Tab = 'shop' | 'factory' | 'workshop' | 'crew' | 'journal' | 'museum' | 'tectonics';

/** The parts of the input the interface reads (a muted copy stands in under a full-screen panel). */
type UiInput = Pick<Input, 'over' | 'pressed' | 'down' | 'released' | 'y' | 'keyPressed'>;
const MUTED: UiInput = { over: () => false, pressed: false, down: false, released: false, y: -1, keyPressed: () => false };
type JournalPage = 'contracts' | 'trophies' | 'records' | 'finds';

/** Holding a price button buys again after this many ticks, then at this interval. */
const REPEAT_DELAY = 22;
const REPEAT_EVERY = 5;
const PULSE_TICKS = 14;
/** What one click on a price buys: 1, 10 or 100 levels, or as many as the cash allows. */
const BULK: readonly number[] = [1, 10, 100, Infinity];
const BULK_LABEL: readonly StringId[] = ['shop.bulk.one', 'shop.bulk.ten', 'shop.bulk.hundred', 'shop.bulk.max'];
/** Ticks a new line has to be on screen before it loses its NEW mark. */
const SEEN_TICKS = 150;
const TOAST_SECONDS = 3.2;
const ABILITY_SIZE = 26;
/** Room the ability bar takes at the bottom of the play area. */
const BAR_ROOM = 36;
/** Height of the boss bar's plate; banners and toasts move down by this while it shows. */
export const BOSS_ROOM = 36;
const ROW_H = 30;
const ROW_GAP = 3;
/** A shine sweeps over a price that can be paid: every SHINE_TICKS, taking SHINE_SWEEP of them. */
const SHINE_TICKS = 170;
const SHINE_SWEEP = 22;
/** The swarm's jobs in the Factory tab: icons the shop already uses for the same ideas. */
const SWARM_ICONS: Record<DroneRole, string> = { miner: 'drone', sapper: 'collapse', hauler: 'sack', breaker: 'slab' };

/** Ticks a dock tab's page takes to slide into place. */
const SLIDE_TICKS = 6;

/** The shine over a button: a slanted streak two pixels wide, inside its frame. */
function drawShine(c: UICanvas, at: number, x: number, y: number, w: number, h: number): void {
  for (let j = 2; j < h - 2; j++) {
    const sx = at + ((h - j) >> 1);
    if (sx >= x + 2 && sx < x + w - 3) c.rect(sx, y + j, 2, 1, COLORS.white, 0.3);
  }
}
/** Most lines one shop group has: the footer sits under that many rows, whatever the group. */
const MOST_ROWS = 7;
/** The Workshop's groups: the icon on each group's button. */
const WORKSHOP_ICONS: Record<BlueprintGroup, string> = { picks: 'pick', machines: 'conveyor', abilities: 'seismic', comfort: 'lens', automation: 'autobuy' };
/** The Workshop abilities on the ability bar: key, icon, cooldown in seconds. */
const COOLDOWN_ABILITIES: readonly { id: AbilityId; icon: string; seconds: number; tip: StringId }[] = [
  { id: 'flare', icon: 'flare', seconds: FLARE_COOLDOWN, tip: 'ability.flare.tip' },
  { id: 'pillar', icon: 'pillar', seconds: PILLAR_COOLDOWN, tip: 'ability.pillar.tip' },
  { id: 'hammer', icon: 'seismic', seconds: HAMMER_COOLDOWN, tip: 'ability.hammer.tip' },
];
/** The blueprints that give an ability, and its action (their texts name its key). */
const BLUEPRINT_ACTION: Partial<Record<string, AbilityId>> = { flare: 'flare', pillarCharges: 'pillar', seismicHammer: 'hammer' };
/** The slab whose rule each of The Bedrock's phases borrows. */
const PHASE_SLABS: readonly number[] = [1, 2, 3, 4, 5];
/** A perk card, and the moment after the cards are dealt in which a click does not take one. */
const CARD_W = 104;
const CARD_H = 132;
const PERK_GUARD = 0.5;
const TROPHY_SECONDS = 3.6;
/** More achievements than this at once (an old save catching up) make one toast. */
const TROPHY_BATCH = 3;
/** The Journal's pages: the icon on each page's button. */
const JOURNAL_PAGES: readonly { id: JournalPage; icon: string; label: StringId }[] = [
  { id: 'contracts', icon: 'scroll', label: 'journal.page.contracts' },
  { id: 'trophies', icon: 'trophy', label: 'journal.page.trophies' },
  { id: 'records', icon: 'journal', label: 'journal.page.records' },
  { id: 'finds', icon: 'chest', label: 'journal.page.finds' },
];
/** The icon of each group of achievements. */
const GROUP_ICONS: Record<AchievementGroup, string> = {
  depth: 'depth',
  wealth: 'coin',
  caveIns: 'collapse',
  bosses: 'slab',
  machines: 'drill',
  museum: 'museum',
  secrets: 'star',
};
/** The icon of each kind of contract. */
const CONTRACT_ICONS: Record<ContractKind, string> = { deliver: 'lift', depth: 'depth', caveIn: 'collapse', handsOff: 'drill', finds: 'chest' };
const BUFF_ICONS: Record<string, string> = { frenzy: 'crit', goldRush: 'ore', quickLift: 'lift', heavyFall: 'collapse' };
/** A contract that was just paid stays on the tracker this long, saying so. */
const DONE_SECONDS = 2.2;

/** The Tectonic Tree's nodes and the Shift cards borrow the icons of what they improve; keystones have their own. */
const NODE_ICONS: Record<NodeId, string> = {
  faultLine: 'collapse',
  longMemory: 'echo',
  aftershocks: 'dividend',
  secondSight: 'stress',
  longQuake: 'quake',
  deepFault: 'aftershock',
  seismicEar: 'seismic',
  brittleBones: 'rubble',
  plateTectonics: 'keyPlate',
  heavierHead: 'pick',
  keenEdge: 'crit',
  sharpEye: 'eye',
  copperStart: 'pick_t1',
  powderMonkey: 'dynamite',
  powderStart: 'fuse',
  ironGrip: 'hands',
  quickWrists: 'speed',
  wideSwing: 'reach',
  ironStart: 'pick_t2',
  titansGrip: 'hammer',
  breaker: 'keyBreaker',
  prospector: 'ore',
  quickStudy: 'notes',
  luckyStrike: 'clover',
  coreSense: 'core',
  seedMoney: 'coin',
  nightOwl: 'moon',
  goldenTouch: 'goldvein',
  collectorsEye: 'museum',
  rareFinds: 'star',
  shardSeeker: 'shard',
  midas: 'market',
  motherLode: 'keyLode',
  oiledGears: 'bit',
  strongCables: 'winch',
  rigStart: 'drill',
  burrowStart: 'mole',
  bigCage: 'crate',
  sharpClaws: 'claws',
  overdriveTuning: 'overdrive',
  fastFuses: 'clock',
  extraHands: 'legs',
  twinBits: 'twinpick',
  expressWinch: 'lift',
  clockwork: 'keyClock',
};
const CARD_ICONS: Record<CardId, string> = {
  brittleWorld: 'rubble',
  heavyWorld: 'collapse',
  richSeams: 'ore',
  narrowShaft: 'reach',
  restlessGround: 'quake',
  deepRoots: 'dividend',
  glassCore: 'crit',
  lanternDark: 'lantern',
  longSlabs: 'slab',
  fossilFlood: 'fossil',
  twinVeins: 'goldvein',
  quietEarth: 'pick',
};
/** The cards take no click for this long after they are dealt. */
const CARD_GUARD = 0.6;
/** Spacing of the tree's grid, at most. */
const TREE_STEP_X = 26;
const TREE_STEP_Y = 24;
const TREE_MIN_X = Math.min(...TREE.map((n) => n.x));
const TREE_MAX_X = Math.max(...TREE.map((n) => n.x));
const TREE_MIN_Y = Math.min(...TREE.map((n) => n.y));
const TREE_MAX_Y = Math.max(...TREE.map((n) => n.y));
/** The credits scroll this many pixels a second, one line every CREDIT_GAP pixels. */
const CREDIT_SPEED = 16;
const CREDIT_GAP = 30;
const CREDIT_LINES: readonly StringId[] = ['credits.0', 'credits.1', 'credits.2', 'credits.3', 'credits.4', 'credits.5', 'credits.6'];
/** The lines that only belong after the Heart has been broken. */
const HEART_CREDITS: readonly StringId[] = ['credits.1', 'credits.6'];

interface Toast {
  text: string;
  icon: string;
  age: number;
}

/**
 * The interface: left rail (depth gauge, seismograph), HUD over the shaft,
 * the ability bar, right dock with tabs, toasts and tooltips. Immediate
 * mode: `build()` runs once per simulation tick, handles clicks and records
 * what to draw; `draw()` replays that list every rendered frame.
 */
export class Interface {
  tab: Tab = 'shop';
  /** Which page of the Journal is open. */
  journalPage: JournalPage = 'contracts';
  /** The perk choice is open over the play area. */
  perksOpen = false;
  /** Seconds since the cards were dealt: they slide in, and take no click for a moment. */
  private perkAge = 0;
  /** The card just taken flashes where it was. */
  private perkFlash: { x: number; y: number; age: number } | null = null;
  /** Something covers the play area (the perk choice): nothing under it takes the pointer. */
  private modal = false;
  /** Achievements waiting for their toast, and the toast on show. */
  private readonly trophyQueue: string[] = [];
  private trophyNow: { ids: string[]; age: number } | null = null;
  /** Contracts just paid: what they paid, shown in their slot on the tracker for a moment. */
  private readonly paid = new Map<number, { text: string; age: number }>();
  /** The Museum tab appeared and has not been opened yet (it gets a mark). */
  private museumNew = false;
  private museumShown = false;
  /** The Workshop tab appeared and has not been opened yet (it gets a mark). */
  private workshopNew = false;
  private workshopShown = false;
  private factoryNew = false;
  private factoryShown = false;
  /** The page on show and the ticks left of its slide into place. */
  private slidTab: Tab = 'shop';
  private slide = 0;
  /** The Workshop group on show. */
  private workshopGroup: BlueprintGroup = 'picks';
  /** The boss bar's white chip: HP as it was a moment ago, catching up with the real value. */
  private readonly bossChip = new Float64Array(BIOME_COUNT).fill(-1);
  private heartChip = -1;
  /** The Tectonic Tree is open over the play area; the Shift asks to be confirmed. */
  treeOpen = false;
  shiftConfirm = false;
  private treeAge = 0;
  private cardsAge = 0;
  /** The node just taken flashes. */
  private nodeFlash: { id: NodeId; age: number } | null = null;
  /** The Tectonics tab appeared (the run reached the Core) and has not been opened yet. */
  private tectonicsNew = false;
  private tectonicsShown = false;
  /** Which group of the shop is open. */
  group: UpgradeGroup = 'pick';
  /** Levels one click on a price buys (Infinity: as many as the cash allows). */
  bulk = 1;
  /** The pointer is over a part of the interface that lies on the play area: it must not dig there. */
  blocksPointer = false;
  private cmds: Cmd[] = [];
  /** Drawn over the floating numbers and banners: the perk choice and the achievement toast. */
  private topCmds: Cmd[] = [];
  private onTop = false;
  private pressedId = '';
  private heldTicks = 0;
  private tip = '';
  /** Shop rows that were just bought flash for a few ticks. */
  private readonly pulses = new Map<string, number>();
  /** Ticks each new line has been on screen. */
  private readonly looking = new Map<UpgradeId, number>();
  /** One short note at a time; a newer one replaces it. */
  private toastNow: Toast | null = null;
  /** Height the ability bar takes at the bottom of the play area (0 while there is none). */
  barRoom = 0;
  /** Where the guided start's plate begins (the play area's bottom when there is none). */
  private plateTop = 0;
  /** The boss bar is up (banners make room for it). */
  bossShown = false;
  /** Where every clickable thing was drawn this tick, by id (used by the smoke test). */
  readonly rects = new Map<string, Rect>();
  private input!: UiInput;
  private session!: Session;

  // ------------------------------------------------------------ widgets

  private push(cmd: Cmd): void {
    (this.onTop ? this.topCmds : this.cmds).push(cmd);
  }

  private button(id: string, x: number, y: number, w: number, h: number, label: string, style: ButtonStyle = 'normal', tip = ''): boolean {
    const input = this.input;
    this.rects.set(id, { x, y, w, h });
    const hot = input.over(x, y, w, h);
    if (hot && input.pressed) this.pressedId = id;
    const down = hot && input.down && this.pressedId === id && style !== 'off';
    let clicked = false;
    if (input.released && this.pressedId === id) {
      clicked = hot && style !== 'off';
      this.pressedId = '';
    }
    if (hot && tip) this.tip = tip;
    let sprite = 'ui_btn';
    let color: Color = COLORS.cream;
    if (style === 'off') {
      sprite = 'ui_btn_off';
      color = COLORS.faint;
    } else if (style === 'on') {
      sprite = hot ? 'ui_btn_on_hover' : 'ui_btn_on';
      color = COLORS.ink;
    } else if (style === 'go') {
      sprite = hot ? 'ui_btn_go_hover' : 'ui_btn_go';
      color = COLORS.white;
    } else if (down) sprite = 'ui_btn_down';
    else if (hot) sprite = 'ui_btn_hover';
    const shine = style === 'go' ? this.shineAt(id, x, w, h) : null;
    this.push((c) => {
      c.nine(sprite, x, y, w, h, 4);
      if (shine !== null) drawShine(c, shine, x, y, w, h);
      c.text(label, x + Math.floor(w / 2), y + Math.floor((h - 7) / 2) + (down ? 1 : 0), { align: 'center', color });
    });
    if (clicked) this.session.audio.click();
    return clicked;
  }

  /** A row of mutually exclusive buttons. Returns the newly chosen index, or -1. */
  private choice(id: string, x: number, y: number, w: number, labels: string[], selected: number, tips: string[] = []): number {
    const gap = 2;
    const bw = Math.floor((w - gap * (labels.length - 1)) / labels.length);
    let picked = -1;
    labels.forEach((label, i) => {
      const bx = x + i * (bw + gap);
      if (this.button(`${id}:${i}`, bx, y, bw, 13, label, i === selected ? 'on' : 'normal', tips[i] ?? '') && i !== selected) picked = i;
    });
    return picked;
  }

  /**
   * A price button. Buys on press, and keeps buying while it is held. One
   * that cannot be afforded still reacts, so a click is never silently lost.
   * Returns true on each tick a purchase should be attempted.
   */
  private priceButton(id: string, x: number, y: number, w: number, h: number, label: string, afford: boolean, progress: number): boolean {
    const input = this.input;
    this.rects.set(id, { x, y, w, h });
    const hot = input.over(x, y, w, h);
    let fire = false;
    if (hot && input.pressed) {
      this.pressedId = id;
      this.heldTicks = 0;
      fire = true;
    }
    const held = hot && input.down && this.pressedId === id;
    if (held && !input.pressed) {
      this.heldTicks++;
      if (afford && this.heldTicks >= REPEAT_DELAY && (this.heldTicks - REPEAT_DELAY) % REPEAT_EVERY === 0) fire = true;
    }
    const sprite = !afford ? 'ui_btn_off' : hot ? 'ui_btn_go_hover' : 'ui_btn_go';
    const shine = afford ? this.shineAt(id, x, w, h) : null;
    this.push((c) => {
      c.nine(sprite, x, y, w, h, 4);
      if (shine !== null) drawShine(c, shine, x, y, w, h);
      // how close the money is, on a thin gauge under the button
      if (!afford) {
        c.rect(x + 1, y + h + 1, w - 2, 1, COLORS.ink, 0.9);
        c.rect(x + 1, y + h + 1, Math.round((w - 2) * progress), 1, COLORS.amber);
      }
      c.text(label, x + Math.floor(w / 2), y + Math.floor((h - 7) / 2) + (held && afford ? 1 : 0), { align: 'center', color: afford ? COLORS.white : COLORS.dim });
    });
    return fire;
  }

  /**
   * A price that can be paid catches the eye now and then: a shine sweeps
   * across it, each button at its own time. Returns where the sweep is this
   * tick, or null.
   */
  private shineAt(id: string, x: number, w: number, h: number): number | null {
    let seed = 0;
    for (let i = 0; i < id.length; i++) seed = (seed * 31 + id.charCodeAt(i)) >>> 0;
    const phase = (this.session.ticks + seed) % SHINE_TICKS;
    return phase < SHINE_SWEEP ? x - h + Math.round((phase / SHINE_SWEEP) * (w + h)) : null;
  }

  /** Flashes a row (a shop line, a blueprint or a floor of the factory, when it was bought). */
  pulse(id: string): void {
    this.pulses.set(id, PULSE_TICKS);
  }

  /** A short note under the cash counter (what just opened in the shop). */
  toast(text: string, icon: string): void {
    this.toastNow = { text, icon, age: 0 };
  }

  /** Opens the perk choice (a level-up, or the PERK button). */
  openPerks(): void {
    if (this.perksOpen) return;
    this.perksOpen = true;
    this.perkAge = 0;
  }

  /** Opens the Tectonic Tree over the play area. */
  openTree(): void {
    if (this.treeOpen) return;
    this.treeOpen = true;
    this.treeAge = 0;
  }

  /** A node was taken: it flashes on the tree. */
  nodeTaken(id: NodeId): void {
    this.nodeFlash = { id, age: 0 };
  }

  /** The run reached the Core: the Tectonics tab gets a mark until it is opened. */
  shiftOpened(): void {
    this.tectonicsNew = true;
  }

  /** An achievement was earned: its toast waits its turn. */
  achievement(id: string): void {
    this.trophyQueue.push(id);
  }

  /** A contract was paid: its slot on the tracker says so for a moment. */
  contractPaid(slot: number, text: string): void {
    this.paid.set(slot, { text, age: 0 });
  }

  // ------------------------------------------------------------ the shop's bookkeeping

  private isNew(id: UpgradeId): boolean {
    return this.session.sim.unlocked(id) && !this.session.seen.has(id);
  }

  private linesOf(group: UpgradeGroup): UpgradeDef[] {
    return UPGRADES.filter((u) => u.group === group && offered(u));
  }

  private groupOpen(group: UpgradeGroup): boolean {
    const sim = this.session.sim;
    return this.linesOf(group).some((u) => sim.unlocked(u.id));
  }

  /** Another run was put on screen (a save slot opened, a new game): what the interface knew of the last one goes. */
  forget(): void {
    this.tab = 'shop';
    this.slidTab = 'shop';
    this.slide = 0;
    this.journalPage = 'contracts';
    this.group = 'pick';
    this.bulk = 1;
    this.perksOpen = false;
    this.perkFlash = null;
    this.treeOpen = false;
    this.shiftConfirm = false;
    this.nodeFlash = null;
    this.trophyQueue.length = 0;
    this.trophyNow = null;
    this.toastNow = null;
    this.paid.clear();
    this.pulses.clear();
    this.looking.clear();
    this.bossChip.fill(-1);
    this.heartChip = -1;
    this.workshopShown = this.workshopNew = false;
    this.museumShown = this.museumNew = false;
    this.factoryShown = this.factoryNew = false;
    this.tectonicsShown = this.tectonicsNew = false;
  }

  /** A panel of the interface is open over the play area: Escape closes it rather than opening the pause menu. */
  get panelOpen(): boolean {
    return this.perksOpen || this.treeOpen || this.shiftConfirm;
  }

  /** Is anything in the shop new? (The Shop tab gets a mark.) */
  private anyNew(): boolean {
    return UPGRADES.some((u) => offered(u) && this.isNew(u.id));
  }

  /** Something in the dock wants a look (a new line, a tab with news, a floor to build, a tree node to take). */
  private dockNews(): boolean {
    const sim = this.session.sim;
    const lg = sim.legacy;
    return (
      this.anyNew() ||
      this.workshopNew ||
      this.factoryNew ||
      this.museumNew ||
      this.tectonicsNew ||
      TREE.some((n) => canTake(n.id, lg.tree, lg.shards)) ||
      FLOOR_IDS.some((id) => sim.factory.canBuy(id, sim.depth, sim.cash))
    );
  }

  /**
   * The drawer handle on the dock's left edge: it slides the dock away and
   * back (so does Tab). It rides the edge, so with the dock away it waits at
   * the edge of the screen, with a blinking dot when the dock has news.
   */
  private dockHandle(): void {
    const s = this.session;
    const { dock } = s.layout;
    const hw = 11;
    const hh = 34;
    const hx = dock.x - hw + 2;
    const hy = Math.floor(dock.h / 2) - Math.floor(hh / 2);
    const hidden = s.dockHidden;
    this.rects.set('dock:handle', { x: hx, y: hy, w: hw, h: hh });
    const hot = this.input.over(hx, hy, hw, hh);
    if (hot) {
      this.blocksPointer = true;
      this.tip = t(hidden ? 'dock.show' : 'dock.hide', s.keyName('dock'));
      if (this.input.pressed) s.toggleDock();
    }
    const news = hidden && this.dockNews();
    const blink = (s.ticks >> 4) % 2 === 0;
    this.push((c) => {
      // (it reaches under the dock's border, so it reads as part of the panel)
      c.nine(hot ? 'ui_tab_on' : 'ui_tab', hx, hy, hw + 4, hh, 4);
      const color = hot ? COLORS.gold : COLORS.cream;
      const cx = hx + 3;
      const cy = hy + Math.floor(hh / 2);
      // a chevron: out of the way (it points right) or back in (left)
      for (let k = 0; k < 4; k++) {
        const dx = hidden ? 3 - k : k;
        c.rect(cx + dx, cy - 4 + k, 2, 1, color);
        c.rect(cx + dx, cy + 3 - k, 2, 1, color);
      }
      if (news) c.rect(hx + 3, hy + 4, 4, 4, blink ? COLORS.gold : COLORS.amber);
    });
  }

  // ------------------------------------------------------------ build

  build(session: Session): void {
    this.session = session;
    // under a full-screen panel (the Shift's cards, the welcome, the credits) nothing else takes the pointer;
    // under a menu of the shell (title, pause, settings) nothing of the interface does
    const full = session.shiftStage !== null || session.welcome !== null || session.credits !== null;
    const live = session.menus.isOpen ? MUTED : session.input;
    this.input = full ? MUTED : live;
    this.cmds = [];
    this.topCmds = [];
    this.tip = '';
    this.blocksPointer = false;
    this.rects.clear();
    for (const [id, left] of this.pulses) {
      if (left <= 1) this.pulses.delete(id);
      else this.pulses.set(id, left - 1);
    }
    if (this.toastNow) {
      this.toastNow.age += TICK_DT;
      if (this.toastNow.age >= TOAST_SECONDS) this.toastNow = null;
    }
    for (const [slot, p] of this.paid) {
      p.age += TICK_DT;
      if (p.age >= DONE_SECONDS) this.paid.delete(slot);
    }
    if (this.perksOpen && session.sim.perks.offers.length === 0) this.perksOpen = false;
    if (this.perksOpen) this.perkAge += TICK_DT;
    if (this.perkFlash) {
      this.perkFlash.age += TICK_DT;
      if (this.perkFlash.age > 0.3) this.perkFlash = null;
    }
    if (this.treeOpen) this.treeAge += TICK_DT;
    this.cardsAge = session.shiftStage === 'cards' ? this.cardsAge + TICK_DT : 0;
    if (this.nodeFlash) {
      this.nodeFlash.age += TICK_DT;
      if (this.nodeFlash.age > 0.5) this.nodeFlash = null;
    }
    if (!session.sim.shiftOpen) this.shiftConfirm = false;
    const panel = this.treeOpen || this.shiftConfirm || full;
    this.modal = this.perksOpen || panel;
    this.rail();
    this.abilities();
    this.hud();
    this.onTop = true;
    // (a level-up's cards wait while another panel is open)
    if (this.perksOpen && !panel) this.perkChoice();
    this.input = live;
    if (this.treeOpen && !full) this.treeOverlay();
    if (this.shiftConfirm && !full) this.confirmOverlay();
    if (session.shiftStage === 'heave') this.blockPlay();
    if (session.shiftStage === 'cards') this.cardOverlay();
    if (session.welcome) this.welcomeOverlay();
    if (session.credits !== null) this.creditsOverlay();
    this.input = full ? MUTED : live;
    this.trophyToast();
    this.onTop = false;
    // the dock is built only while some of it is on screen; its handle always is
    if (!session.dockGone) this.dock();
    this.dockHandle();
    this.input = session.input;
    if (!this.input.down && !this.input.released) this.pressedId = '';
  }

  private rail(): void {
    const s = this.session;
    const { rail } = s.layout;
    const depth = s.depth;
    const reached = biomeIndexForRow(Math.max(0, s.world.deepestDug));
    const top = 46;
    const SEISMO_H = 66;
    const bottom = rail.h - 14 - SEISMO_H;
    const trackH = bottom - top;
    const cx = rail.x + Math.floor(rail.w / 2);
    // once the Heart is broken, the Abyss gets a band of its own under the seven biomes
    const abyss = s.sim.legacy.heartBroken;
    const abyssH = abyss ? Math.round(trackH * 0.12) : 0;
    const biomeH = trackH - abyssH;
    const inAbyss = s.world.deepestDug >= ABYSS_TOP;
    const abyssRows = WORLD_ROWS - ABYSS_TOP;
    this.push((c) => {
      c.nine('ui_panel', rail.x, rail.y, rail.w, rail.h, 6);
      c.sprite('icon_depth', cx - 8, 7);
      c.text(t('hud.depthShort', depth), cx, 27, { font: 'bold', align: 'center', color: COLORS.cream });
      // the whole run at a glance: one band per biome, a gap at each slab
      c.nine('ui_bar', cx - 7, top - 3, 14, trackH + 6, 3);
      for (let i = 0; i < BIOME_COUNT; i++) {
        const y0 = top + Math.round((i * biomeH) / BIOME_COUNT);
        const y1 = top + Math.round(((i + 1) * biomeH) / BIOME_COUNT) - 1;
        c.rect(cx - 4, y0, 8, y1 - y0, i <= reached ? BIOMES[i].color : RAMPS.ui[4]);
        if (i <= reached) c.rect(cx - 4, y0, 2, y1 - y0, COLORS.white, 0.22);
      }
      if (abyss) {
        const y0 = top + biomeH;
        c.rect(cx - 4, y0, 8, abyssH, inAbyss ? RAMPS.abyss[5] : RAMPS.ui[4]);
        if (inAbyss) c.rect(cx - 4, y0, 2, abyssH, RAMPS.abyssGlow[4], 0.4);
      }
      const my =
        depth <= MAIN_ROWS
          ? top + Math.round((depth / MAIN_ROWS) * biomeH)
          : top + biomeH + Math.round(Math.min(1, (depth - ABYSS_TOP) / abyssRows) * Math.max(0, abyssH - 1));
      c.rect(cx - 9, my - 1, 18, 3, COLORS.ink);
      c.rect(cx - 8, my, 16, 1, COLORS.gold);
    });
    const { input } = this;
    if (input.over(rail.x, top - 3, rail.w, trackH + 6)) {
      if (abyss && input.y >= top + biomeH) this.tip = t('abyss.name');
      else {
        const i = Math.min(BIOME_COUNT - 1, Math.max(0, Math.floor(((input.y - top) / biomeH) * BIOME_COUNT)));
        this.tip = t('biome.range', biomeName(BIOMES[i].id), i * 100, (i + 1) * 100);
      }
    }
    this.seismograph(rail.x + 4, rail.h - SEISMO_H - 4, rail.w - 8, SEISMO_H);
  }

  /** The seismograph: a needle trace of how hard the ground shakes, and the charge toward a quake. */
  private seismograph(x: number, y: number, w: number, h: number): void {
    const s = this.session;
    const sim = s.sim;
    const quaking = sim.quaking;
    const charge = Math.min(1, sim.seismo);
    const trace = s.trace;
    const head = s.traceHead;
    const blink = quaking && (s.ticks >> 3) % 2 === 0;
    if (this.input.over(x, y, w, h)) this.tip = t('seismo.tip');
    this.rects.set('seismo', { x, y, w, h });
    this.push((c) => {
      c.sprite('icon_quake', x + Math.floor(w / 2) - 8, y, quaking ? COLORS.white : charge > 0 ? COLORS.white : COLORS.muted, 1, blink ? 1 : 0);
      // paper with the trace: newest sample on the right
      const py = y + 18;
      const ph = 26;
      c.nine('ui_bar', x, py, w, ph, 3);
      const n = Math.min(trace.length, w - 4);
      const mid = py + Math.floor(ph / 2);
      for (let i = 0; i < n; i++) {
        const v = trace[(head - n + i + trace.length * 2) % trace.length];
        const a = Math.round(Math.abs(v) * (ph / 2 - 3));
        const up = v >= 0;
        c.rect(x + 2 + i, up ? mid - a : mid, 1, a + 1, quaking ? COLORS.bad : Math.abs(v) > 0.5 ? COLORS.amber : COLORS.good);
      }
      // charge toward the next quake
      const by = py + ph + 4;
      c.rect(x, by, w, 7, COLORS.ink);
      c.rect(x + 1, by + 1, Math.round((w - 2) * charge), 5, quaking ? (blink ? COLORS.white : COLORS.bad) : charge > 0.8 ? COLORS.bad : COLORS.amber);
      for (let k = 1; k < 4; k++) c.rect(x + Math.round((w * k) / 4), by + 1, 1, 5, COLORS.ink, 0.5);
    });
  }

  /**
   * The ability bar, bottom center of the play area: one button for each
   * ability owned, with its hotkey, charges and cooldown.
   */
  private abilities(): void {
    const s = this.session;
    const sim = s.sim;
    const { play } = s.layout;
    const have: ('dynamite' | 'overdrive' | AbilityId)[] = [];
    if (sim.hasDynamite) have.push('dynamite');
    if (sim.drill.installed) have.push('overdrive');
    if (sim.blueprints.has('flare')) have.push('flare');
    if (sim.blueprints.has('pillarCharges')) have.push('pillar');
    if (sim.blueprints.has('seismicHammer')) have.push('hammer');
    this.barRoom = have.length > 0 ? BAR_ROOM : 0;
    const size = ABILITY_SIZE;
    const gap = 6;
    const total = have.length * size + (have.length - 1) * gap;
    const x0 = play.x + Math.floor((play.w - total) / 2);
    const y = play.h - size - 8;
    have.forEach((kind, i) => {
      const x = x0 + i * (size + gap);
      this.rects.set(`ability:${kind}`, { x, y, w: size, h: size });
      const hot = !this.modal && this.input.over(x, y, size, size);
      if (hot) this.blocksPointer = true;
      if (kind === 'dynamite') this.dynamiteButton(x, y, size, hot);
      else if (kind === 'overdrive') this.overdriveButton(x, y, size, hot);
      else this.cooldownButton(kind, x, y, size, hot);
    });
  }

  /** A Workshop ability: its icon, its key, and the dark part shrinking while it recharges. */
  private cooldownButton(id: AbilityId, x: number, y: number, size: number, hot: boolean): void {
    const s = this.session;
    const sim = s.sim;
    const def = COOLDOWN_ABILITIES.find((a) => a.id === id) ?? COOLDOWN_ABILITIES[0];
    const left = sim.cooldowns[id] / Math.round(def.seconds / TICK_DT);
    const ready = left <= 0;
    const aiming = s.aim === id;
    if (hot) {
      this.tip = t(def.tip, s.keyName(id));
      if (!ready) this.tip += ' ' + t('ability.wait', Math.ceil(sim.cooldowns[id] * TICK_DT));
    }
    if (hot && this.input.pressed) {
      if (id === 'hammer') s.requestHammer();
      else s.toggleAim(id);
    }
    const sprite = aiming ? 'ui_btn_on' : !ready ? 'ui_btn_off' : hot ? 'ui_btn_hover' : 'ui_btn';
    this.push((c) => {
      c.rect(x + 2, y + 2, size, size, COLORS.ink, 0.4);
      c.nine(sprite, x, y, size, size, 4);
      c.sprite(`icon_${def.icon}`, x + 5, y + 5, ready ? COLORS.white : RAMPS.ui[6], ready ? 1 : 0.8);
      if (left > 0) c.rect(x + 2, y + 2, size - 4, Math.round((size - 4) * left), COLORS.ink, 0.5);
      c.text(s.keyShort(id), x + 3, y + 2, { color: aiming ? COLORS.ink : COLORS.dim });
    });
  }

  private dynamiteButton(x: number, y: number, size: number, hot: boolean): void {
    const s = this.session;
    const sim = s.sim;
    const ex = sim.explosives;
    const b = sim.blast;
    const ready = ex.ready;
    const aiming = s.aim === 'dynamite';
    if (hot) {
      this.tip = t('ability.dynamite.tip', s.keyName('dynamite'));
      if (!ready) this.tip += ' ' + t('ability.dynamite.empty', Math.ceil(b.chargeTime - ex.timer));
    }
    if (hot && this.input.pressed) s.toggleAim();
    // with the store empty, the dark part shrinks as the next charge is made
    const left = ready ? 0 : 1 - ex.timer / b.chargeTime;
    const charges = ex.charges;
    const free = ex.freeThrow;
    const blink = (s.ticks >> 3) % 2 === 0;
    const sprite = aiming ? 'ui_btn_on' : !ready ? 'ui_btn_off' : hot ? 'ui_btn_hover' : 'ui_btn';
    this.push((c) => {
      c.rect(x + 2, y + 2, size, size, COLORS.ink, 0.4);
      c.nine(sprite, x, y, size, size, 4);
      c.sprite('icon_dynamite', x + 5, y + 5, ready ? COLORS.white : RAMPS.ui[6], ready ? 1 : 0.8);
      if (left > 0) c.rect(x + 2, y + 2, size - 4, Math.round((size - 4) * left), COLORS.ink, 0.5);
      c.text(s.keyShort('dynamite'), x + 3, y + 2, { color: aiming ? COLORS.ink : COLORS.dim });
      c.text(String(charges), x + size - 2, y + size - 9, { font: 'bold', align: 'right', outline: true, color: charges > 0 ? COLORS.cream : COLORS.bad });
      if (free) c.text(t('ability.free'), x + Math.floor(size / 2), y - 10, { font: 'bold', outline: true, align: 'center', color: blink ? COLORS.gold : COLORS.amber });
    });
  }

  private overdriveButton(x: number, y: number, size: number, hot: boolean): void {
    const s = this.session;
    const sim = s.sim;
    const d = sim.drill;
    const on = d.overdriving;
    const ready = d.cooldown === 0;
    if (hot) {
      this.tip = t('ability.overdrive.tip', formatNumber(sim.overdriveSeconds), s.keyName('overdrive'));
      if (!ready && !on) this.tip += ' ' + t('ability.overdrive.wait', Math.ceil(d.cooldown * TICK_DT));
    }
    if (hot && this.input.pressed) s.requestOverdrive();
    const left = on || ready ? 0 : d.cooldown / Math.round(OVERDRIVE_COOLDOWN / TICK_DT);
    const run = on ? d.overdrive / Math.max(1, Math.round(sim.overdriveSeconds / TICK_DT)) : 0;
    const flick = (s.ticks >> 2) % 2 === 0;
    const sprite = on ? 'ui_btn_on' : !ready ? 'ui_btn_off' : hot ? 'ui_btn_hover' : 'ui_btn';
    this.push((c) => {
      c.rect(x + 2, y + 2, size, size, COLORS.ink, 0.4);
      c.nine(sprite, x, y, size, size, 4);
      c.sprite('icon_overdrive', x + 5, y + 5 + (on && flick ? -1 : 0), ready || on ? COLORS.white : RAMPS.ui[6], ready || on ? 1 : 0.8, on ? 0.6 : 0);
      if (left > 0) c.rect(x + 2, y + 2, size - 4, Math.round((size - 4) * left), COLORS.ink, 0.5);
      c.text(s.keyShort('overdrive'), x + 3, y + 2, { color: on ? COLORS.ink : COLORS.dim });
      if (on) {
        c.rect(x, y + size + 2, size, 3, COLORS.ink, 0.7);
        c.rect(x + 1, y + size + 3, Math.round((size - 2) * run), 1, COLORS.gold);
      }
    });
  }

  private hud(): void {
    const s = this.session;
    const sim = s.sim;
    const { play } = s.layout;
    const biome = s.biome;
    const depth = s.depth;
    const cx = play.x + Math.floor(play.w / 2);
    const right = play.x + play.w - 8;
    const lift = sim.lift;

    const cash = formatCash(s.cashShown + 1e-6);
    const pulse = s.cashPulse;
    const load = t('hud.load', lift.load, sim.capacity);
    const fill = Math.min(1, lift.load / sim.capacity);
    const state = t(`hud.lift.${lift.phase}`);
    const abyss = sim.world.deepestDug >= ABYSS_TOP;
    const name = abyss ? t('abyss.name') : biomeName(biome.id);
    const nameColor = abyss ? RAMPS.abyssGlow[4] : biome.color;
    const cheat = sim.cheatPower;

    const quake = sim.quaking ? t('quake.left', Math.ceil(sim.quakeTicks * TICK_DT)) : '';
    // while the chain window is open, show how long the next cave-in still counts
    const chainLeft = sim.collapse.chainTimer / Math.max(1, sim.chainTicks);
    const chain = sim.collapse.chainTimer > 0 && sim.stats.caveIns > 0 ? t('chain.open', sim.collapse.chain + 2) : '';
    const prompt = s.tutorial.text;
    const promptLabel = s.tutorial.label;
    const promptIcon = s.tutorial.icon;
    // the arrow to a cage below the view sits at the bottom too (see Session.drawLiftArrow)
    const cageBelow = lift.y - s.camera.y - 26 >= s.display.h;
    const bottom = play.h - this.barRoom - (cageBelow ? 26 : 0);
    // (the guided start's plate is measured here, while building: the trophy toast stays above it)
    this.plateTop = prompt ? bottom - (wrapText(prompt, Math.min(310, play.w - 70)).length * 11 + 12) - 10 : play.h;

    // one hint at a time, for whatever the player has not found out yet
    let hint = '';
    if (s.aim === 'dynamite') hint = t('hint.aim');
    else if (s.aim) hint = t('hint.aimOther');
    else if (sim.heat.overheated) hint = t('hint.heat');
    else if (prompt) hint = '';
    else if (s.stressView) hint = t('stress.on');
    else if (s.camera.awayFromFront(s.display.h)) hint = t('hint.home', s.keyName('home'), s.keyName('lookUp'), s.keyName('lookDown'));
    // the first-time hints go with the guided start (Settings, Game)
    else if (!s.settings.prompts) hint = '';
    else if (sim.world.tilesBroken < 6) hint = t('hint.dig');
    else if (sim.earned === 0 && lift.load === 0 && this.strayGem()) hint = t('hint.sweep');
    else if (depth * TILE - lift.restY(sim.world) > 7 * TILE) hint = t('hint.shaft');
    else if (sim.stats.caveIns > 0 && !s.settings.tips.includes('stress')) hint = t('stress.hint', s.keyName('stress'));
    const toast = this.toastNow ? { ...this.toastNow } : null;
    const boss = this.bossBar();
    const heart = boss ? null : this.heartBar();
    this.bossShown = boss !== null || heart !== null;
    const cores = sim.cores;
    const showCores = sim.stats.cores > 0 || cores > 0;

    // the miner's level under the depth, and a button while a perk choice waits
    const pk = sim.perks;
    const level = pk.level;
    const need = pk.need;
    const xpFill = Math.min(1, pk.xp / need);
    const lx = play.x + 8;
    const levelText = t('level.label', level);
    if (!this.modal && this.input.over(lx, 40, 60, 16)) this.tip = t('level.tip', level, formatNumber(Math.floor(pk.xp)), formatNumber(need));
    let leftY = 58;
    const pending = pk.offers.length;
    if (pending > 0 && !this.perksOpen) {
      const label = pending > 1 ? t('perk.ready.more', pending) : t('perk.ready');
      const bw = measure(label) + 14;
      const by = leftY;
      const glow = 0.5 + 0.5 * Math.sin(s.ticks * 0.12);
      this.push((c) => c.rect(lx - 2, by - 2, bw + 4, 17, COLORS.gold, 0.15 + glow * 0.3));
      if (this.input.over(lx, by, bw, 13)) this.blocksPointer = true;
      if (this.button('perk:open', lx, by, bw, 13, label, 'on', t('perk.ready.tip'))) this.openPerks();
      leftY += 19;
    }
    const chainY = leftY;

    // contracts, buffs and the golden vein's clock on the right, under the cage
    const rows: { icon: string; text: string; fill: number; color: Color; flash: boolean }[] = [];
    const flick = (s.ticks >> 2) % 2 === 0;
    sim.contracts.slots.forEach((ct, i) => {
      const done = this.paid.get(i);
      if (done) rows.push({ icon: 'coin', text: done.text, fill: -1, color: COLORS.gold, flash: done.age < 0.6 && flick });
      else if (ct) rows.push({ icon: CONTRACT_ICONS[ct.kind], text: this.contractShort(ct), fill: Math.min(1, ct.progress / ct.target), color: COLORS.cream, flash: false });
    });
    for (const [id, left] of sim.contracts.buffs) {
      rows.push({ icon: BUFF_ICONS[id] ?? 'star', text: t('buff.left', buffName(id), Math.ceil(left * TICK_DT)), fill: -1, color: COLORS.gold, flash: false });
    }
    const ev = sim.randomEvents;
    if (ev.active === 'goldenVein') {
      const secs = Math.ceil(ev.ticks * TICK_DT);
      rows.push({ icon: 'goldvein', text: t('event.golden.left', secs), fill: -1, color: COLORS.gold, flash: secs <= 5 && flick });
    }
    let trackY = cheat !== 1 ? 58 : 46;
    if (boss || heart) trackY = Math.max(trackY, 32 + BOSS_ROOM + 6);

    this.push((c) => {
      c.text(name, play.x + 8, 8, { font: 'display', outline: true, color: nameColor });
      c.text(t('hud.depth', depth), play.x + 8, 30, { outline: true });

      // cash, top center
      const w = c.textWidth(cash, 'display') + 21;
      const bump = pulse > 0.6 ? -1 : 0;
      // a plate behind it: near the surface the headframe passes right under this spot
      c.nine('ui_tip', cx - Math.floor(w / 2) - 7, 1, w + 14, 26, 4, COLORS.white, 0.8);
      c.sprite('icon_coin', cx - Math.floor(w / 2), 6 + bump, COLORS.white, 1, pulse * 0.8);
      c.text(cash, cx - Math.floor(w / 2) + 21, 8 + bump, { font: 'display', outline: true, color: pulse > 0.6 ? COLORS.white : COLORS.gold });
      // Plate Cores, once there are any, beside the cash
      if (showCores) {
        const kx = cx + Math.floor(w / 2) + 12;
        c.sprite('icon_core', kx, 6);
        c.text(String(cores), kx + 18, 10, { font: 'bold', outline: true, color: COLORS.cream });
      }

      // lift cage, top right
      c.sprite('icon_lift', right - 16, 5);
      c.text(load, right - 20, 10, { font: 'bold', outline: true, align: 'right', color: fill >= 1 ? COLORS.gold : COLORS.cream });
      c.rect(right - 55, 24, 56, 5, COLORS.ink, 0.8);
      c.rect(right - 54, 25, Math.round(54 * fill), 3, lift.phase === 'docked' ? COLORS.gold : COLORS.amber);
      c.text(state, right, 32, { outline: true, align: 'right', color: COLORS.dim });
      if (cheat !== 1) c.text(t('hud.debugPick', cheat), right, 44, { outline: true, align: 'right', color: COLORS.bad });

      // narrow enough to leave the depth on the left and the cage's state on the right in view
      if (boss) this.drawBoss(c, boss, cx, Math.min(220, play.w - 100));
      else if (heart) this.drawHeart(c, heart, cx, Math.min(220, play.w - 100));
      // what just opened in the shop: a plate that drops out from under the cash counter (or the boss bar)
      if (toast) {
        const drop = Math.max(0, 1 - toast.age / 0.12);
        const fade = Math.max(0, Math.min(1, (TOAST_SECONDS - toast.age) / 0.4, toast.age / 0.12));
        const tw = c.textWidth(toast.text) + 30;
        const tx = cx - Math.floor(tw / 2);
        const ty = (boss || heart ? BOSS_ROOM + 30 : 30) - Math.round(drop * 6);
        c.rect(tx + 2, ty + 2, tw, 19, COLORS.ink, 0.35 * fade);
        c.nine('ui_tip', tx, ty, tw, 19, 4, COLORS.white, fade);
        c.sprite(`icon_${toast.icon}`, tx + 4, ty + 2, COLORS.white, fade);
        c.text(toast.text, tx + 24, ty + 6, { color: COLORS.gold, alpha: fade });
      }

      if (quake) {
        c.text(quake, cx, 32, { font: 'bold', outline: true, align: 'center', color: (s.ticks >> 3) % 2 === 0 ? COLORS.bad : COLORS.gold });
      }
      // the level: a number and, under it, the road to the next (narrow, clear of the toasts in the middle)
      c.text(levelText, lx, 41, { font: 'bold', outline: true, color: COLORS.gold });
      c.rect(lx, 51, 56, 4, COLORS.ink, 0.8);
      c.rect(lx + 1, 52, Math.max(xpFill > 0 ? 1 : 0, Math.round(54 * xpFill)), 2, COLORS.gold);
      if (chain) {
        // under the level, out of the way of the banners in the middle
        c.text(chain, lx, chainY, { font: 'bold', outline: true, color: COLORS.gold });
        c.rect(lx, chainY + 11, 62, 3, COLORS.ink, 0.8);
        c.rect(lx + 1, chainY + 12, Math.round(60 * chainLeft), 1, COLORS.gold);
      }
      rows.forEach((r, i) => {
        const y = trackY + i * 17;
        const tw = c.textWidth(r.text);
        c.text(r.text, right, y, { outline: true, align: 'right', color: r.flash ? COLORS.white : r.color });
        c.sprite(`icon_${r.icon}`, right - tw - 19, y - 5);
        if (r.fill >= 0) {
          c.rect(right - tw, y + 9, tw, 3, COLORS.ink, 0.8);
          c.rect(right - tw + 1, y + 10, Math.round((tw - 2) * r.fill), 1, r.fill >= 1 ? COLORS.good : COLORS.amber);
        }
      });
      let hintY = bottom - 22;
      if (prompt) {
        // the tutorial speaks from a plate, so it is not mistaken for a passing hint
        const lines = c.wrap(prompt, Math.min(310, play.w - 70));
        const pw = Math.max(...lines.map((l) => c.textWidth(l))) + 44;
        const ph = lines.length * 11 + 12;
        const px = cx - Math.floor(pw / 2);
        const py = bottom - ph - 10;
        c.rect(px + 2, py + 2, pw, ph, COLORS.ink, 0.4);
        c.nine('ui_tip', px, py, pw, ph, 4);
        c.rect(px + 3, py + 3, 26, ph - 6, COLORS.ink, 0.35);
        if (promptIcon) c.sprite(promptIcon, px + 8, py + Math.floor(ph / 2) - 8);
        else c.text(promptLabel, px + 16, py + Math.floor(ph / 2) - 3, { font: 'bold', align: 'center', color: COLORS.gold });
        lines.forEach((line, i) => c.text(line, px + 36, py + 7 + i * 11));
        hintY = py - 14;
      }
      if (hint) c.text(hint, cx, hintY, { outline: true, align: 'center', color: s.aim ? COLORS.gold : COLORS.cream });
    });
  }

  /** What the boss bar shows this tick, or null when no slab is near the view. */
  private bossBar(): { b: number; hp: number; max: number; chip: number; regrowing: boolean; locks: number; phase: number } | null {
    const s = this.session;
    const slabs = s.sim.slabs;
    const b = slabs.current;
    if (b < 0) {
      this.bossChip.fill(-1);
      return null;
    }
    const top = slabTopRow(b) * TILE - s.camera.y;
    const near = top > -3 * TILE && top < s.display.h + 2 * TILE;
    if (!(slabs.met & (1 << b)) || !near) return null;
    const hp = slabs.hp[b];
    let chip = this.bossChip[b];
    if (chip < hp) chip = hp; // it grew back (or the bar just appeared)
    else chip += (hp - chip) * 0.06;
    this.bossChip[b] = chip;
    const rule = slabs.rule(b);
    const regrowing = rule === SlabRule.Regrows && slabs.idle[b] * TICK_DT >= SLAB_REGROW_AFTER && hp < slabs.max[b];
    const locks = rule === SlabRule.Sealed ? slabs.locksLeft(b) : 0;
    const phase = SLAB_DEFS[b].rule === SlabRule.Phases ? slabs.phase(b) : -1;
    return { b, hp, max: slabs.max[b], chip, regrowing, locks, phase };
  }

  /** The slab's boss bar: its name, its pool with the white chip of what it just lost, its rule. */
  private drawBoss(
    c: UICanvas,
    boss: { b: number; hp: number; max: number; chip: number; regrowing: boolean; locks: number; phase: number },
    cx: number,
    bw: number,
  ): void {
    const def = SLAB_DEFS[boss.b];
    const color = BIOMES[boss.b].color;
    const bx = cx - Math.floor(bw / 2);
    const by = 32;
    c.rect(bx - 4, by - 1, bw + 12, BOSS_ROOM, COLORS.ink, 0.35);
    c.nine('ui_tip', bx - 6, by - 3, bw + 12, BOSS_ROOM, 4, COLORS.white, 0.92);
    c.sprite('icon_slab', bx - 3, by - 4);
    c.text(slabName(def.id), bx + 15, by, { font: 'bold', outline: true, color });
    c.text(t('slab.hp', formatNumber(Math.ceil(boss.hp)), formatNumber(boss.max)), bx + bw, by, { align: 'right', color: COLORS.dim });
    const inner = bw - 2;
    c.rect(bx, by + 11, bw, 6, COLORS.ink);
    c.rect(bx + 1, by + 12, Math.round((inner * boss.chip) / boss.max), 4, COLORS.white, 0.85);
    const fill = Math.round((inner * boss.hp) / boss.max);
    c.rect(bx + 1, by + 12, fill, 4, color);
    c.rect(bx + 1, by + 12, fill, 1, COLORS.white, 0.3);
    if (boss.regrowing && (this.session.ticks >> 3) % 2 === 0) c.rect(bx + fill - 2, by + 12, 3, 4, COLORS.good);
    // The Bedrock: lines where its rule changes, and the rule it has now
    if (boss.phase >= 0) for (let k = 1; k < 5; k++) c.rect(bx + 1 + Math.round(inner * (1 - k / 5)), by + 11, 1, 6, COLORS.ink);
    // (the bar's segments say which phase it is in; the line says what that means)
    let rule = boss.phase >= 0 ? slabRule(SLAB_DEFS[PHASE_SLABS[boss.phase]].id) : slabRule(def.id);
    if (boss.locks > 0) rule = t('boss.locks', boss.locks);
    const blink = boss.locks > 0 && (this.session.ticks >> 4) % 2 === 0;
    c.text(rule, cx, by + 20, { align: 'center', color: boss.locks > 0 ? (blink ? RAMPS.rune[5] : RAMPS.rune[4]) : COLORS.dim });
  }

  /** What the Heart's boss bar shows this tick, or null when it is not near the view (or not met, or broken). */
  private heartBar(): { hp: number; max: number; chip: number; phase: number } | null {
    const s = this.session;
    const h = s.sim.heart;
    if (!h.alive || !h.met) {
      this.heartChip = -1;
      return null;
    }
    const top = HEART_TOP * TILE - s.camera.y;
    if (top > s.display.h + 2 * TILE || top < -(HEART_ROWS + 6) * TILE) return null;
    let chip = this.heartChip;
    if (chip < h.hp) chip = h.hp;
    else chip += (h.hp - chip) * 0.06;
    this.heartChip = chip;
    return { hp: h.hp, max: h.max, chip, phase: h.phase };
  }

  /** The Heart's boss bar: its pool, the white chip of what it just lost, and a pulse on every beat. */
  private drawHeart(c: UICanvas, heart: { hp: number; max: number; chip: number; phase: number }, cx: number, bw: number): void {
    const color = RAMPS.heart[5];
    const bx = cx - Math.floor(bw / 2);
    const by = 32;
    const beat = Math.max(0, 1 - heart.phase * 5);
    c.rect(bx - 4, by - 1, bw + 12, BOSS_ROOM, COLORS.ink, 0.35);
    c.nine('ui_tip', bx - 6, by - 3, bw + 12, BOSS_ROOM, 4, COLORS.white, 0.92);
    c.sprite('icon_heart', bx - 3, by - 4, COLORS.white, 1, beat * 0.8);
    c.text(t('heart.name'), bx + 15, by, { font: 'bold', outline: true, color });
    c.text(t('heart.hp', formatNumber(Math.ceil(heart.hp)), formatNumber(heart.max)), bx + bw, by, { align: 'right', color: COLORS.dim });
    const inner = bw - 2;
    c.rect(bx, by + 11, bw, 6, COLORS.ink);
    c.rect(bx + 1, by + 12, Math.round((inner * heart.chip) / heart.max), 4, COLORS.white, 0.85);
    const fill = Math.round((inner * heart.hp) / heart.max);
    c.rect(bx + 1, by + 12, fill, 4, RAMPS.heart[4]);
    c.rect(bx + 1, by + 12, fill, 1, COLORS.white, 0.3 + beat * 0.4);
    if (beat > 0) c.rect(bx + 1, by + 12, fill, 4, RAMPS.heart[6], beat * 0.35);
    c.text(t('heart.rule'), cx, by + 20, { align: 'center', color: COLORS.dim });
  }

  /** A contract in a few words, for the tracker: "12/30 Coal". */
  private contractShort(ct: Contract): string {
    const p = formatNumber(Math.floor(ct.progress));
    const g = formatNumber(ct.target);
    switch (ct.kind) {
      case 'deliver':
        return t('contract.hud.deliver', p, g, oreName(oreDef(ct.ore).key));
      case 'depth':
        return t('contract.hud.depth', p, g);
      case 'caveIn':
        return t('contract.hud.caveIn', p, g);
      case 'handsOff':
        return t('contract.hud.handsOff', p, g);
      case 'finds':
        return t('contract.hud.finds', p, g);
    }
  }

  /**
   * The perk choice: the play area dims and the oldest offer's cards are
   * dealt. A card is taken with a click, but not in the first moment, so a
   * click meant for the rock does not take one. "Later" keeps the choice
   * for the PERK button.
   */
  private perkChoice(): void {
    const s = this.session;
    const pk = s.sim.perks;
    const offer = pk.offers[0];
    if (!offer) return;
    const { play } = s.layout;
    const input = this.input;
    const cx = play.x + Math.floor(play.w / 2);
    const age = this.perkAge;
    const gap = 8;
    const total = offer.length * CARD_W + (offer.length - 1) * gap;
    const x0 = cx - Math.floor(total / 2);
    const y0 = Math.max(84, Math.floor((play.h - CARD_H) / 2) - 4);
    const level = pk.level - pk.offers.length + 1;
    const more = pk.offers.length - 1;
    const fade = Math.min(1, age / 0.15);
    const ready = age >= PERK_GUARD;
    if (input.over(play.x, play.y, play.w, play.h)) this.blocksPointer = true;
    this.push((c) => {
      c.rect(play.x, 0, play.w, play.h, COLORS.ink, 0.62 * fade);
      c.text(t('level.up', level), cx, y0 - 44, { font: 'display', outline: true, align: 'center', color: COLORS.gold, alpha: fade });
      c.text(t('perk.title'), cx, y0 - 20, { font: 'bold', outline: true, align: 'center', color: COLORS.cream, alpha: fade });
    });
    offer.forEach((card, i) => {
      const def = perkDef(card.id);
      const id = `perk:${i}`;
      // dealt one after another: each slides up into place
      const k = Math.max(0, Math.min(1, (age - 0.06 - i * 0.07) / 0.2));
      const ease = 1 - (1 - k) * (1 - k);
      const x = x0 + i * (CARD_W + gap);
      const hot = ready && input.over(x, y0, CARD_W, CARD_H);
      const y = y0 + Math.round((1 - ease) * 18) - (hot ? 2 : 0);
      this.rects.set(id, { x, y: y0, w: CARD_W, h: CARD_H });
      if (hot && input.pressed) this.pressedId = id;
      let taken = false;
      if (input.released && this.pressedId === id) {
        taken = hot;
        this.pressedId = '';
      }
      const pts = pk.pts(card.id);
      if (hot && pts > 0) this.tip = t('perk.now', perkEffect(card.id, pts));
      const rc = RARITY_COLORS[card.rarity] ?? RARITY_COLORS[0];
      const fc = FAMILY_COLORS[def.family] ?? COLORS.dim;
      const family = perkFamilyName(def.family).toUpperCase();
      const name = wrapText(perkName(card.id), CARD_W - 12, 'bold');
      const text = wrapText(perkEffect(card.id, pts + PERK_POINTS[card.rarity]), CARD_W - 12);
      const rarity = rarityName(card.rarity);
      const mid = x + Math.floor(CARD_W / 2);
      const pulse = card.rarity === 3 ? 0.55 + 0.45 * Math.sin(age * 6) : 1;
      this.push((c) => {
        if (k <= 0) return;
        const a = ease;
        c.rect(x + 3, y + 3, CARD_W, CARD_H, COLORS.ink, 0.5 * a);
        c.nine('ui_panel', x, y, CARD_W, CARD_H, 6, COLORS.white, a);
        // the frame in the rarity's color
        c.rect(x + 3, y + 3, CARD_W - 6, 1, rc, a * pulse);
        c.rect(x + 3, y + CARD_H - 4, CARD_W - 6, 1, rc, a * pulse);
        c.rect(x + 3, y + 3, 1, CARD_H - 6, rc, a * pulse);
        c.rect(x + CARD_W - 4, y + 3, 1, CARD_H - 6, rc, a * pulse);
        if (hot) c.rect(x + 4, y + 4, CARD_W - 8, CARD_H - 8, COLORS.white, 0.07);
        c.text(family, mid, y + 9, { align: 'center', color: fc, alpha: a });
        // the icon in a slot, with a glow of the rarity's color behind it
        const ix = mid - 12;
        const iy = y + 22;
        c.rect(ix - 5, iy - 5, 34, 34, rc, 0.07 * a);
        c.rect(ix - 2, iy - 2, 28, 28, rc, 0.12 * a);
        c.nine('ui_slot', ix, iy, 24, 24, 4, COLORS.white, a);
        c.sprite(`icon_${def.icon}`, ix + 4, iy + 4, COLORS.white, a);
        name.forEach((line, j) => c.text(line, mid, y + 54 + j * 10, { font: 'bold', align: 'center', color: COLORS.cream, alpha: a }));
        const ry = y + 55 + name.length * 10;
        c.text(rarity, mid, ry, { align: 'center', color: rc, alpha: a });
        text.forEach((line, j) => c.text(line, mid, ry + 15 + j * 10, { align: 'center', color: COLORS.dim, alpha: a }));
        if (pts > 0) c.text(t('perk.upgrade'), mid, y + CARD_H - 15, { font: 'bold', align: 'center', color: COLORS.good, alpha: a });
        // a shine runs over the epic and legendary cards
        if (card.rarity >= 2) {
          const sx = Math.floor(((age * 70 + i * 37) % (CARD_W + 70)) - 35);
          for (let r = 4; r < CARD_H - 4; r++) {
            const px = x + sx + 30 - Math.floor(r / 2);
            if (px >= x + 4 && px <= x + CARD_W - 7) c.rect(px, y + r, 2, 1, COLORS.white, 0.1 * a);
          }
        }
      });
      if (taken) {
        s.perkQueue = i;
        this.perkFlash = { x, y: y0, age: 0 };
        this.perkAge = 0;
      }
    });
    const flash = this.perkFlash;
    if (flash) {
      const fa = Math.max(0, 1 - flash.age / 0.3);
      this.push((c) => c.rect(flash.x, flash.y - 2, CARD_W, CARD_H, COLORS.white, 0.6 * fa));
    }
    const by = y0 + CARD_H + 10;
    if (this.button('perk:later', cx - 32, by, 64, 13, t('perk.later'))) this.perksOpen = false;
    if (more > 0) this.push((c) => c.text(t('perk.more', more), cx, by + 18, { align: 'center', outline: true, color: COLORS.dim }));
    if (input.keyPressed('Escape')) this.perksOpen = false;
  }

  /** The achievement toast, bottom right of the play area: one at a time; a crowd (an old save) makes one. */
  private trophyToast(): void {
    if (!this.trophyNow && this.trophyQueue.length > 0) {
      const ids = this.trophyQueue.length > TROPHY_BATCH ? this.trophyQueue.splice(0) : this.trophyQueue.splice(0, 1);
      this.trophyNow = { ids, age: 0 };
    }
    const now = this.trophyNow;
    if (!now) return;
    now.age += TICK_DT;
    if (now.age >= TROPHY_SECONDS) {
      this.trophyNow = null;
      return;
    }
    const { play } = this.session.layout;
    const def = achievementDef(now.ids[0]);
    const many = now.ids.length > 1 || !def;
    const head = t('ach.toast');
    const title = many || !def ? t('ach.many', now.ids.length) : achievementName(def.id);
    const sub = many || !def ? '' : trophyText(def.stat);
    const w = Math.max(measure(head), measure(title, 'bold'), measure(sub)) + 36;
    const h = sub ? 38 : 28;
    const slide = 1 - Math.min(1, now.age / 0.22);
    const fade = Math.min(1, (TROPHY_SECONDS - now.age) / 0.4);
    // bottom right, above the hint line and above the guided start's plate
    const x = play.x + play.w - w - 6 + Math.round(slide * slide * (w + 12));
    const y = Math.min(play.h - this.barRoom - h - 36, this.plateTop - h - 6);
    const shine = Math.max(0, 1 - now.age / 0.5);
    this.push((c) => {
      c.rect(x + 2, y + 2, w, h, COLORS.ink, 0.4 * fade);
      c.nine('ui_tip', x, y, w, h, 4, COLORS.white, fade);
      c.rect(x + 1, y + 1, w - 2, 1, COLORS.gold, 0.8 * fade);
      if (shine > 0) c.rect(x + 2, y + 2, w - 4, h - 4, COLORS.gold, 0.25 * shine);
      c.sprite('icon_trophy', x + 6, y + Math.floor((h - 16) / 2), COLORS.white, fade, shine);
      c.text(head, x + 28, y + 5, { color: COLORS.gold, alpha: fade });
      c.text(title, x + 28, y + 15, { font: 'bold', color: COLORS.cream, alpha: fade });
      if (sub) c.text(sub, x + 28, y + 26, { color: COLORS.dim, alpha: fade });
    });
  }

  /** Is there ore lying around that nothing is going to collect by itself soon? */
  private strayGem(): boolean {
    const g = this.session.sim.gems;
    for (let i = 0; i < g.count; i++) if (!g.tagged[i] && g.age[i] > 1.5) return true;
    return false;
  }

  private dock(): void {
    const s = this.session;
    const { dock } = s.layout;
    const x = dock.x;
    const w = dock.w;
    this.push((c) => c.nine('ui_panel', x, 0, w, dock.h, 6));

    // tabs: Shop, Workshop (once there are Plate Cores), Crew, Journal; the menu behind a gear
    const sim = s.sim;
    const workshop = sim.stats.cores > 0 || sim.cores > 0 || sim.blueprints.size > 0;
    if (workshop && !this.workshopShown) {
      this.workshopShown = true;
      this.workshopNew = sim.blueprints.size === 0;
    }
    if (!workshop && this.tab === 'workshop') this.tab = 'shop';
    // the Museum, once there is a piece to show
    const museum = sim.collection.size > 0;
    if (museum && !this.museumShown) {
      this.museumShown = true;
      this.museumNew = piecesOwned(sim.collection) <= 1;
    }
    if (!museum && this.tab === 'museum') this.tab = 'shop';
    // Tectonics, once a run has reached the Core (and for good after the first Shift)
    const lg = sim.legacy;
    const tectonics = sim.shiftOpen || lg.shifts > 0 || lg.shards > 0 || lg.tree.size > 0;
    if (tectonics && !this.tectonicsShown) {
      this.tectonicsShown = true;
      // (a save from before the Shift existed, already at the Core, is told this way)
      if (lg.shifts === 0) this.tectonicsNew = true;
    }
    if (!tectonics && this.tab === 'tectonics') this.tab = 'shop';
    // the Factory, once the ground is firm enough to build on
    const factory = sim.depth >= FLOORS[0].opensAt || sim.factory.floors > 0;
    if (factory && !this.factoryShown) {
      this.factoryShown = true;
      this.factoryNew = sim.factory.floors === 0;
    }
    if (!factory && this.tab === 'factory') this.tab = 'shop';
    const buildable = factory && FLOOR_IDS.some((id) => sim.factory.canBuy(id, sim.depth, sim.cash));
    const tabs: { id: Tab; label: string; icon: string }[] = [
      { id: 'shop', label: t('tab.shop'), icon: 'icon_coin' },
      ...(factory ? [{ id: 'factory' as Tab, label: t('tab.factory'), icon: 'icon_factory' }] : []),
      ...(workshop ? [{ id: 'workshop' as Tab, label: t('tab.workshop'), icon: 'icon_anvil' }] : []),
      { id: 'crew', label: t('tab.crew'), icon: 'icon_mole' },
      { id: 'journal', label: t('tab.journal'), icon: 'icon_journal' },
      ...(museum ? [{ id: 'museum' as Tab, label: t('tab.museum'), icon: 'icon_museum' }] : []),
      ...(tectonics ? [{ id: 'tectonics' as Tab, label: t('tab.tectonics'), icon: 'icon_shard' }] : []),
    ];
    if (this.tab === 'workshop') this.workshopNew = false;
    if (this.tab === 'factory') this.factoryNew = false;
    if (this.tab === 'museum') this.museumNew = false;
    if (this.tab === 'tectonics') this.tectonicsNew = false;
    const gearW = 22;
    const room = w - 16 - gearW - 2 * (tabs.length - 1);
    // every tab shows its name when they all fit; otherwise only the open one does, the others their icon
    const labels = tabs.every((tb) => measure(tb.label, 'bold') + 10 <= Math.floor(room / tabs.length));
    const iconW = 26;
    const openW = room - iconW * (tabs.length - 1);
    const fresh = this.tab !== 'shop' && this.anyNew();
    const blink = (s.ticks >> 4) % 2 === 0;
    const tab = (id: Tab, tx: number, width: number, draw: (c: UICanvas, on: boolean, hot: boolean) => void, tip = ''): void => {
      const on = this.tab === id;
      this.rects.set(`tab:${id}`, { x: tx, y: 6, w: width, h: 20 });
      const hot = this.input.over(tx, 6, width, 20);
      if (hot && tip) this.tip = tip;
      if (hot && this.input.pressed && !on) {
        this.tab = id;
        s.audio.click();
      }
      this.push((c) => {
        c.nine(on ? 'ui_tab_on' : 'ui_tab', tx, 6, width, 20, 4);
        draw(c, on, hot);
      });
    };
    let tx = x + 7;
    for (const tb of tabs) {
      const on = this.tab === tb.id;
      const width = labels ? Math.floor(room / tabs.length) : on ? openW : iconW;
      const showLabel = labels || on;
      const left = tx;
      const mark =
        (tb.id === 'shop' && fresh) ||
        (tb.id === 'workshop' && this.workshopNew) ||
        (tb.id === 'factory' && this.factoryNew) ||
        (tb.id === 'museum' && this.museumNew) ||
        (tb.id === 'tectonics' && (this.tectonicsNew || TREE.some((n) => canTake(n.id, lg.tree, lg.shards))));
      tab(
        tb.id,
        left,
        width,
        (c, isOn, hot) => {
          const color = isOn ? COLORS.gold : hot ? COLORS.cream : COLORS.dim;
          if (showLabel && !labels) {
            c.sprite(tb.icon, left + 4, 8, COLORS.white);
            c.text(tb.label, left + 23, 13, { font: 'bold', color });
          } else if (showLabel) {
            c.text(tb.label, left + Math.floor(width / 2), 13, { font: 'bold', align: 'center', color });
          } else {
            c.sprite(tb.icon, left + Math.floor((width - 16) / 2), 8, hot ? COLORS.white : COLORS.muted);
          }
          if (mark) c.rect(left + width - 7, 9, 4, 4, blink ? COLORS.gold : COLORS.amber);
          else if (tb.id === 'factory' && buildable && !isOn) c.rect(left + width - 6, 19, 3, 3, COLORS.good);
        },
        showLabel ? '' : tb.label,
      );
      tx += width + 2;
    }
    // the gear opens the pause menu: settings, saving, the title
    const gx = x + w - 7 - gearW;
    this.rects.set('dock:menu', { x: gx, y: 6, w: gearW, h: 20 });
    const gearHot = this.input.over(gx, 6, gearW, 20);
    if (gearHot) this.tip = t('tab.display.tip', 'Esc');
    if (gearHot && this.input.pressed) {
      s.menus.open('pause');
      s.audio.click();
    }
    this.push((c) => {
      c.nine('ui_tab', gx, 6, gearW, 20, 4);
      c.sprite('icon_gear', gx + 3, 8, gearHot ? COLORS.white : COLORS.muted);
    });

    // a new page slides up into place
    if (this.tab !== this.slidTab) {
      this.slidTab = this.tab;
      this.slide = SLIDE_TICKS;
    } else if (this.slide > 0) this.slide--;
    const top = 32 + Math.round((this.slide / SLIDE_TICKS) ** 2 * 10);
    if (this.tab === 'shop') this.shopTab(x, top, w);
    else if (this.tab === 'factory') this.factoryTab(x, top, w);
    else if (this.tab === 'workshop') this.workshopTab(x, top, w);
    else if (this.tab === 'crew') this.crewTab(x, top, w);
    else if (this.tab === 'journal') this.journalTab(x, top, w);
    else if (this.tab === 'museum') this.museumTab(x, top, w);
    else this.tectonicsTab(x, top, w);
  }

  private shopTab(x: number, top: number, w: number): void {
    const s = this.session;
    const sim = s.sim;
    // (draw commands run later: they must only capture values that do not change)
    const y = top;

    // the groups: an icon each, dimmed until something in them opens
    const groups = GROUPS.filter((g) => this.linesOf(g.id).length > 0);
    if (!this.groupOpen(this.group)) this.group = 'pick';
    const gap = 2;
    const bw = Math.min(24, Math.floor((w - 12 - gap * (groups.length - 1)) / groups.length));
    const total = groups.length * bw + (groups.length - 1) * gap;
    const gx = x + Math.floor((w - total) / 2);
    const blink = (s.ticks >> 4) % 2 === 0;
    groups.forEach((g, i) => {
      const bx = gx + i * (bw + gap);
      const lines = this.linesOf(g.id);
      const open = lines.some((u) => sim.unlocked(u.id));
      const on = this.group === g.id;
      const hot = this.input.over(bx, y, bw, 20);
      this.rects.set(`group:${g.id}`, { x: bx, y, w: bw, h: 20 });
      const fresh = open && lines.some((u) => this.isNew(u.id));
      const afford = open && lines.some((u) => sim.canBuy(u.id));
      if (hot) this.tip = open ? groupName(g.id) : t('shop.group.locked', groupName(g.id), unlockText(lines[0].unlock));
      if (hot && this.input.pressed && open && !on) {
        this.group = g.id;
        s.audio.click();
      }
      this.push((c) => {
        c.nine(on ? 'ui_tab_on' : 'ui_tab', bx, y, bw, 20, 4);
        const tint = !open ? RAMPS.ui[3] : on || hot ? COLORS.white : COLORS.muted;
        c.sprite(`icon_${g.icon}`, bx + Math.floor((bw - 16) / 2), y + 2, tint, open ? 1 : 0.8);
        if (fresh) c.rect(bx + bw - 6, y + 2, 4, 4, blink ? COLORS.gold : COLORS.amber);
        else if (afford && !on) c.rect(bx + bw - 5, y + 15, 3, 3, COLORS.good);
      });
    });
    const headY = y + 24;

    // the open group's name, and how many levels a click buys
    const title = groupName(this.group);
    this.push((c) => c.text(title, x + 10, headY + 3, { font: 'bold', color: COLORS.gold }));
    const bulkW = 96;
    const picked = this.choice(
      'bulk', x + w - 7 - bulkW, headY, bulkW,
      BULK_LABEL.map((id) => t(id)),
      BULK.indexOf(this.bulk),
      BULK.map(() => t('shop.bulk.tip')),
    );
    if (picked >= 0) this.bulk = BULK[picked];
    // the Auto-Buyer's switch for this group
    if (sim.blueprints.has('autoBuyer')) {
      const on = sim.autoBuy.has(this.group);
      if (this.button(`auto:${this.group}`, x + w - 7 - bulkW - 40, headY, 36, 13, t('shop.auto'), on ? 'on' : 'normal', t('shop.auto.tip'))) {
        s.autoBuyQueue = this.group;
      }
    }
    const rowsY = headY + 17;

    this.linesOf(this.group).forEach((u, i) => this.shopRow(u, x, rowsY + i * (ROW_H + ROW_GAP), w));

    // what the lift is doing and what is still lying around
    const fy = rowsY + MOST_ROWS * (ROW_H + ROW_GAP) + 2;
    if (fy + 32 > s.layout.dock.h) return;
    const lift = sim.lift;
    const loose = sim.gems.totalValue();
    const notes: [string, string][] = [
      [t('shop.onLift'), t('shop.amount', formatCash(lift.value + 1e-6), t('hud.load', lift.load, sim.capacity))],
      [t('shop.loose'), t('shop.amount', formatCash(loose + 1e-6), sim.gems.count)],
      [t('shop.earned'), formatCash(sim.earned + 1e-6)],
    ];
    this.push((c) => {
      notes.forEach(([label, value], i) => {
        c.text(label, x + 10, fy + i * 10, { color: COLORS.faint });
        c.text(value, x + w - 10, fy + i * 10, { align: 'right', color: COLORS.dim });
      });
    });
  }

  /** One line of the shop: icon, name, level, what it does, the price of one click, the road to its next milestone. */
  private shopRow(u: UpgradeDef, x: number, ry: number, w: number): void {
    const s = this.session;
    const sim = s.sim;
    const level = sim.levels[u.id];
    const unlocked = sim.unlocked(u.id);
    const maxed = sim.maxed(u.id);
    const fresh = this.isNew(u.id);
    if (fresh) {
      // it counts as seen once it has been on screen for a moment
      const n = (this.looking.get(u.id) ?? 0) + 1;
      if (n >= SEEN_TICKS) {
        s.seen.add(u.id);
        this.looking.delete(u.id);
      } else this.looking.set(u.id, n);
    }

    // what one click buys and costs
    let price = sim.cost(u.id);
    let levels = 1;
    let afford = sim.canBuy(u.id);
    if (unlocked && !maxed && this.bulk > 1) {
      if (this.bulk === Infinity) {
        const r = bulkCost(u.id, level, Infinity, sim.cash);
        if (r.levels > 0) {
          price = r.cost;
          levels = r.levels;
        }
      } else {
        const r = bulkCost(u.id, level, Math.min(this.bulk, u.maxLevel - level));
        price = r.cost;
        levels = r.levels;
        afford = sim.cash + 1e-6 >= price;
      }
    }

    const next = unlocked && !maxed ? nextMilestone(u.id, level) : null;
    let since = 0;
    for (const m of u.milestones) if (m.level <= level) since = Math.max(since, m.level);
    const road = next ? (level - since) / (next.level - since) : 0;

    const hot = this.input.over(x + 6, ry, w - 12, ROW_H);
    const pulse = (this.pulses.get(u.id) ?? 0) / PULSE_TICKS;
    const name = upgradeName(u.id);
    const sub = unlocked ? upgradeBlurb(u.id) : unlockText(u.unlock);
    if (hot) {
      if (!unlocked) this.tip = t('shop.tip.locked', unlockText(u.unlock));
      else if (maxed) this.tip = t('shop.tip.maxed', name, upgradeEffect(u.id, level));
      else if (levels > 1) this.tip = t('shop.tip.bulk', levels, level, level + levels, upgradeEffect(u.id, level), upgradeEffect(u.id, level + levels));
      else this.tip = t('shop.tip.next', upgradeEffect(u.id, level), upgradeEffect(u.id, level + 1));
      if (next) this.tip += ' ' + t('shop.tip.milestone', next.level, extraName(next.extra), extraText(next.extra));
    }
    const blink = (s.ticks >> 4) % 2 === 0;
    const lineW = w - 91;
    this.push((c) => {
      c.nine('ui_inset', x + 6, ry, w - 12, ROW_H, 4);
      if (hot && unlocked) c.rect(x + 8, ry + 2, w - 16, ROW_H - 4, COLORS.white, 0.04);
      if (pulse > 0) c.rect(x + 8, ry + 2, w - 16, ROW_H - 4, COLORS.gold, 0.35 * pulse);
      c.nine('ui_slot', x + 10, ry + 5, 20, 20, 4);
      c.sprite(`icon_${u.icon}`, x + 12, ry + 7, unlocked ? COLORS.white : RAMPS.ui[5], unlocked ? 1 : 0.7);
      c.text(name, x + 35, ry + 5, { font: 'bold', color: unlocked ? COLORS.cream : COLORS.faint });
      if (fresh) {
        const label = t('shop.new');
        const nw = c.textWidth(label, 'bold') + 6;
        c.rect(x + w - 12 - nw, ry + 4, nw, 9, blink ? COLORS.gold : COLORS.amber);
        c.text(label, x + w - 9 - nw, ry + 5, { font: 'bold', color: COLORS.ink });
      } else if (unlocked) {
        const lv = t('shop.level', level);
        c.text(lv, x + w - 12, ry + 5, { align: 'right', color: level > 0 ? COLORS.gold : COLORS.faint });
        if (levels > 1) c.text(t('shop.bulk.count', levels), x + w - 18 - c.textWidth(lv), ry + 5, { align: 'right', color: afford ? COLORS.good : COLORS.faint });
      }
      c.text(sub, x + 35, ry + 17, { color: unlocked ? COLORS.dim : COLORS.faint });
      // the road to the next milestone: a track along the bottom of the row
      if (next) {
        c.rect(x + 35, ry + 26, lineW, 2, RAMPS.ui[3]);
        c.rect(x + 35, ry + 26, Math.max(1, Math.round(lineW * road)), 2, COLORS.amber);
      }
    });
    if (!unlocked) return;
    if (maxed) {
      this.button(`shop:${u.id}`, x + w - 52, ry + 14, 42, 13, t('shop.max'), 'off');
      return;
    }
    const progress = Math.max(0, Math.min(1, sim.cash / price));
    if (this.priceButton(`shop:${u.id}`, x + w - 52, ry + 14, 42, 13, formatCash(price), afford, progress)) {
      s.buyQueue.push({ id: u.id, count: this.bulk });
      s.seen.add(u.id);
    }
  }

  /** The Workshop: blueprints bought once with Plate Cores, in four groups. */
  private workshopTab(x: number, y: number, w: number): void {
    const s = this.session;
    const sim = s.sim;
    const left = x + 10;
    const cores = sim.cores;
    const intro = wrapText(t('workshop.intro'), w - 20);
    this.push((c) => {
      c.sprite('icon_core', left - 2, y);
      c.text(t('workshop.cores', cores), left + 17, y + 4, { font: 'bold', color: COLORS.gold });
      intro.forEach((line, i) => c.text(line, left, y + 20 + i * 10, { color: COLORS.faint }));
    });
    if (this.input.over(left - 2, y, w - 16, 16)) this.tip = t('workshop.intro.more');

    // the groups: an icon each, like the shop's
    const gy = y + 20 + intro.length * 10 + 4;
    const gap = 2;
    const bw = 24;
    const total = BLUEPRINT_GROUPS.length * bw + (BLUEPRINT_GROUPS.length - 1) * gap;
    const gx = x + Math.floor((w - total) / 2);
    BLUEPRINT_GROUPS.forEach((g, i) => {
      const bx = gx + i * (bw + gap);
      const on = this.workshopGroup === g;
      const hot = this.input.over(bx, gy, bw, 20);
      this.rects.set(`workshop:${g}`, { x: bx, y: gy, w: bw, h: 20 });
      const list = BLUEPRINTS.filter((b) => b.group === g);
      const afford = list.some((b) => canBuild(b.id, sim.blueprints) && cores >= b.cost);
      if (hot) this.tip = t(`workshop.group.${g}`);
      if (hot && this.input.pressed && !on) {
        this.workshopGroup = g;
        s.audio.click();
      }
      this.push((c) => {
        c.nine(on ? 'ui_tab_on' : 'ui_tab', bx, gy, bw, 20, 4);
        c.sprite(`icon_${WORKSHOP_ICONS[g]}`, bx + Math.floor((bw - 16) / 2), gy + 2, on || hot ? COLORS.white : COLORS.muted);
        if (afford && !on) c.rect(bx + bw - 5, gy + 15, 3, 3, COLORS.good);
      });
    });
    const headY = gy + 24;
    const group = this.workshopGroup;
    const list = BLUEPRINTS.filter((b) => b.group === group);
    const built = list.filter((b) => sim.blueprints.has(b.id)).length;
    this.push((c) => {
      c.text(t(`workshop.group.${group}`), left, headY + 3, { font: 'bold', color: COLORS.gold });
      c.text(`${built}/${list.length}`, x + w - 10, headY + 3, { align: 'right', color: COLORS.dim });
    });
    const rowsY = headY + 17;
    list.forEach((bp, i) => {
      const ry = rowsY + i * (ROW_H + ROW_GAP);
      const owned = sim.blueprints.has(bp.id);
      const ready = !owned && canBuild(bp.id, sim.blueprints);
      const afford = ready && cores >= bp.cost;
      const hot = this.input.over(x + 6, ry, w - 12, ROW_H);
      const pulse = (this.pulses.get(bp.id) ?? 0) / PULSE_TICKS;
      if (hot) {
        const need = bp.requires && !sim.blueprints.has(bp.requires) ? ' ' + t('workshop.needs', blueprintName(bp.requires)) : '';
        const key = BLUEPRINT_ACTION[bp.id] ? s.keyName(BLUEPRINT_ACTION[bp.id] as AbilityId) : '';
        this.tip = owned ? blueprintText(bp.id, key) : t('workshop.tip', blueprintText(bp.id, key), bp.cost) + need;
      }
      const name = blueprintName(bp.id);
      const short = blueprintShort(bp.id, BLUEPRINT_ACTION[bp.id] ? s.keyName(BLUEPRINT_ACTION[bp.id] as AbilityId) : '');
      this.push((c) => {
        c.nine('ui_inset', x + 6, ry, w - 12, ROW_H, 4);
        if (hot) c.rect(x + 8, ry + 2, w - 16, ROW_H - 4, COLORS.white, 0.04);
        if (pulse > 0) c.rect(x + 8, ry + 2, w - 16, ROW_H - 4, COLORS.gold, 0.35 * pulse);
        c.nine('ui_slot', x + 10, ry + 5, 20, 20, 4);
        const lit = owned || ready;
        c.sprite(`icon_${bp.icon}`, x + 12, ry + 7, lit ? COLORS.white : RAMPS.ui[5], lit ? 1 : 0.7);
        c.text(name, x + 35, ry + 5, { font: 'bold', color: owned ? COLORS.gold : lit ? COLORS.cream : COLORS.faint });
        // the line under the name runs the whole width: the button sits beside the name
        c.text(short, x + 35, ry + 17, { color: lit ? COLORS.dim : COLORS.faint });
      });
      const bx = x + w - 52;
      if (owned) {
        this.button(`blueprint:${bp.id}`, bx, ry + 3, 42, 13, t('workshop.built'), 'off');
        return;
      }
      // the price: a core and a number, on a green button when it can be built
      if (this.button(`blueprint:${bp.id}`, bx + 12, ry + 3, 30, 13, String(bp.cost), afford ? 'go' : 'off')) s.blueprintQueue = bp.id;
      this.push((c) => c.sprite('icon_core', bx - 6, ry + 1, afford ? COLORS.white : RAMPS.ui[6], afford ? 1 : 0.7));
    });
  }

  /**
   * The factory: ingots in store, the Smelter's hopper and the next ingot,
   * then a row per floor (build or upgrade, what it does now and next).
   */
  private factoryTab(x: number, y: number, w: number): void {
    const s = this.session;
    const sim = s.sim;
    const f = sim.factory;
    const left = x + 10;
    const right = x + w - 10;
    const ingots = f.ingots;
    this.push((c) => {
      c.sprite('icon_ingot', left - 2, y);
      c.text(t('factory.ingots', formatNumber(ingots)), left + 17, y + 4, { font: 'bold', color: RAMPS.ingot[5] });
    });
    if (this.input.over(left - 2, y, w - 16, 16)) this.tip = t('factory.intro.more');
    let row = y + 20;
    if (f.built('smelter')) {
      // the hopper, and the melt toward the next ingot
      const hy = row;
      const fill = f.hopperSize > 0 ? Math.min(1, f.hopper / f.hopperSize) : 0;
      const melt = Math.min(1, f.melt / SMELT_UNITS_PER_INGOT);
      const hopper = t('factory.hopper.value', Math.floor(f.hopper), Math.round(f.hopperSize));
      const waiting = f.hopper <= 0 && f.melt <= 0;
      const barW = w - 20;
      this.push((c) => {
        c.text(t('factory.hopper'), left, hy, { color: COLORS.dim });
        c.text(hopper, right, hy, { align: 'right', color: COLORS.cream });
        c.nine('ui_bar', left, hy + 10, barW, 6, 3);
        if (fill > 0) c.rect(left + 1, hy + 11, Math.max(1, Math.round((barW - 2) * fill)), 4, RAMPS.brick[4]);
        c.text(waiting ? t('factory.waiting') : t('factory.next'), left, hy + 20, { color: waiting ? COLORS.faint : COLORS.dim });
        c.text(floorEffect('smelter', f.levels.smelter), right, hy + 20, { align: 'right', color: COLORS.faint });
        c.nine('ui_bar', left, hy + 30, barW, 6, 3);
        if (melt > 0) c.rect(left + 1, hy + 31, Math.max(1, Math.round((barW - 2) * melt)), 4, RAMPS.ingot[4]);
      });
      row += 42;
    } else {
      const intro = wrapText(t('factory.intro'), w - 20);
      const iy = row;
      this.push((c) => intro.forEach((line, i) => c.text(line, left, iy + i * 10, { color: COLORS.faint })));
      row += intro.length * 10 + 4;
    }

    FLOOR_IDS.forEach((id, i) => {
      const def = floorDef(id);
      const ry = row + i * (ROW_H + ROW_GAP);
      const level = f.levels[id];
      const open = f.open(id, sim.depth);
      const below = i > 0 && !f.built(FLOOR_IDS[i - 1]);
      const max = level >= FACTORY_MAX_LEVEL;
      const cost = f.cost(id);
      const afford = open && f.canBuy(id, sim.depth, sim.cash);
      const hot = this.input.over(x + 6, ry, w - 12, ROW_H);
      const name = t(`floor.${id}`);
      const now = level > 0 ? floorEffect(id, level) : '';
      const next = max ? '' : floorEffect(id, level + 1);
      if (hot) {
        const text = id === 'droneBay' ? t('floor.droneBay.text', DRONE_EVERY, DRONE_MAX) : t(`floor.${id}.text`);
        this.tip = max ? text : t('factory.tip', text, next);
      }
      // the second line: what it does now, or why it cannot be built yet
      let line = now;
      let lineColor: Color = COLORS.dim;
      if (level === 0) {
        if (below) {
          line = t('factory.needs', t(`floor.${FLOOR_IDS[i - 1]}`));
          lineColor = COLORS.faint;
        } else if (sim.depth < def.opensAt) {
          line = t('factory.locked', def.opensAt);
          lineColor = COLORS.faint;
        } else line = next;
      }
      const lit = level > 0 || open;
      const pulse = (this.pulses.get(`floor:${id}`) ?? 0) / PULSE_TICKS;
      this.push((c) => {
        c.nine('ui_inset', x + 6, ry, w - 12, ROW_H, 4);
        if (hot) c.rect(x + 8, ry + 2, w - 16, ROW_H - 4, COLORS.white, 0.04);
        if (pulse > 0) c.rect(x + 8, ry + 2, w - 16, ROW_H - 4, COLORS.gold, 0.35 * pulse);
        c.nine('ui_slot', x + 10, ry + 5, 20, 20, 4);
        c.sprite(`icon_${def.icon}`, x + 12, ry + 7, lit ? COLORS.white : RAMPS.ui[5], lit ? 1 : 0.7);
        c.text(name, x + 35, ry + 5, { font: 'bold', color: level > 0 ? COLORS.cream : lit ? COLORS.cream : COLORS.faint });
        if (level > 0) c.text(t('factory.level', level), x + 35 + measure(name, 'bold') + 4, ry + 5, { color: COLORS.gold });
        c.text(line, x + 35, ry + 17, { color: lineColor });
      });
      if (!open && level === 0) return;
      const bx = x + w - 52;
      if (max) {
        this.button(`floor:${id}`, bx, ry + 3, 42, 13, t('factory.max'), 'off');
        return;
      }
      // the price: a coin for the Smelter's foundations, ingots for everything else
      const label = cost.cash > 0 ? formatCash(cost.cash) : formatNumber(cost.ingots);
      if (this.button(`floor:${id}`, bx + 12, ry + 3, 30, 13, label, afford ? 'go' : 'off')) s.floorQueue = id;
      const icon = cost.cash > 0 ? 'icon_coin' : 'icon_ingot';
      this.push((c) => c.sprite(icon, bx - 6, ry + 1, afford ? COLORS.white : RAMPS.ui[6], afford ? 1 : 0.7));
    });

    // the swarm: every drone has a job; the ones without one mine
    const drones = sim.drones;
    if (drones.list.length > 0) this.swarm(x, row + FLOOR_IDS.length * (ROW_H + ROW_GAP) + 4, w);
  }

  /** The swarm's jobs: how many drones do each, and a - and + to move one between mining and a job. */
  private swarm(x: number, top: number, w: number): void {
    const s = this.session;
    const drones = s.sim.drones;
    const left = x + 10;
    const right = x + w - 10;
    const total = drones.list.length;
    this.push((c) => {
      c.text(t('swarm.title'), left, top, { font: 'bold', color: COLORS.gold });
      c.text(t(total === 1 ? 'swarm.one' : 'swarm.count', total), right, top, { align: 'right', color: COLORS.dim });
      c.rect(left, top + 10, w - 20, 1, RAMPS.ui[5]);
    });
    DRONE_ROLES.forEach((role, i) => {
      const ry = top + 14 + i * 15;
      if (ry + 14 > s.layout.dock.h - 4) return;
      const n = drones.count(role);
      const icon = SWARM_ICONS[role];
      const hot = this.input.over(x + 6, ry, w - 12, 14);
      if (hot) this.tip = t(`swarm.job.${role}.tip` as StringId);
      this.push((c) => {
        if (hot) c.rect(x + 8, ry, w - 16, 14, COLORS.white, 0.04);
        c.sprite(`icon_${icon}`, left - 2, ry - 1, n > 0 ? COLORS.white : RAMPS.ui[6], n > 0 ? 1 : 0.7);
        c.text(t(`swarm.job.${role}` as StringId), left + 17, ry + 3, { color: n > 0 ? COLORS.cream : COLORS.faint });
      });
      if (role === 'miner') {
        this.push((c) => c.text(String(n), right, ry + 3, { align: 'right', color: COLORS.cream }));
        return;
      }
      const job = role;
      const bx = right - 44;
      if (this.button(`drone:${job}:less`, bx, ry, 13, 13, '-', drones.jobs[job] > 0 ? 'normal' : 'off', t('swarm.less'))) s.droneJobQueue = { job, delta: -1 };
      this.push((c) => c.text(String(n), bx + 22, ry + 3, { align: 'center', color: n > 0 ? COLORS.gold : COLORS.dim }));
      if (this.button(`drone:${job}:more`, right - 13, ry, 13, 13, '+', drones.miners > 0 ? 'normal' : 'off', t('swarm.more'))) s.droneJobQueue = { job, delta: 1 };
    });
  }

  /** The machines and helpers: what each is doing right now. */
  private crewTab(x: number, y: number, w: number): void {
    const s = this.session;
    const sim = s.sim;
    const left = x + 10;
    const right = x + w - 10;
    let row = y + 2;
    const title = (text: string, side = ''): void => {
      const ty = row;
      this.push((c) => {
        c.text(text, left, ty, { font: 'bold', color: COLORS.gold });
        if (side) c.text(side, right, ty, { align: 'right', color: COLORS.dim });
        c.rect(left, ty + 10, w - 20, 1, RAMPS.ui[5]);
      });
      row += 16;
    };
    const line = (label: string, value = '', strong = false, valueColor: Color = COLORS.dim): void => {
      const ly = row;
      this.push((c) => {
        c.text(label, left, ly, { color: strong ? COLORS.cream : COLORS.dim });
        if (value) c.text(value, right, ly, { align: 'right', color: valueColor });
      });
      row += 12;
    };

    const d = sim.drill;
    const moles = sim.crew.moles;
    if (!d.installed && moles.length === 0 && !sim.hasDynamite) {
      const ty = row;
      this.push((c) => c.wrap(t('crew.none'), w - 20).forEach((text, i) => c.text(text, left, ty + i * 11, { color: COLORS.faint })));
      return;
    }
    if (d.installed) {
      title(t('crew.rig'));
      line(t('crew.rig.at', (d.row + 2) * METERS_PER_TILE), '', true);
      line(t('crew.rig.speed', formatNumber(sim.drillDps), d.width));
      let state: string;
      let color: Color = COLORS.dim;
      if (d.overdriving) {
        state = t('crew.overdrive.on', Math.ceil(d.overdrive * TICK_DT));
        color = COLORS.gold;
      } else if (d.cooldown > 0) state = t('crew.overdrive.wait', Math.ceil(d.cooldown * TICK_DT));
      else {
        state = t('crew.overdrive.ready', s.keyName('overdrive'));
        color = COLORS.good;
      }
      line(t('crew.overdrive'), state, false, color);
      row += 8;
    }
    if (moles.length > 0) {
      title(t('crew.moles'), t('crew.galleries', sim.crew.galleries));
      for (const m of moles) line(moleName(m.index), this.moleState(m), true, m.act === MoleAct.Daze ? COLORS.amber : COLORS.dim);
      row += 8;
    }
    if (sim.hasDynamite) {
      const ex = sim.explosives;
      const b = sim.blast;
      title(t('crew.dynamite'));
      const full = ex.charges >= b.maxCharges;
      line(t('crew.charges', ex.charges, b.maxCharges), full ? t('crew.charge.full') : t('crew.charge.next', Math.ceil(b.chargeTime - ex.timer)), true);
      if (ex.freeThrow) line(t('crew.free'), '', false);
    }
  }

  private moleState(m: Mole): string {
    if (m.act === MoleAct.Daze) return t('crew.mole.daze');
    const job = m.job;
    if (!job) return t('crew.mole.idle');
    switch (job.kind) {
      case 'gallery':
        if (job.stage === 'plant') return t('crew.mole.plant');
        if (job.stage === 'flee') return t('crew.mole.flee');
        if (job.stage === 'wait') return t('crew.mole.wait');
        return t('crew.mole.gallery', (job.row + 1) * METERS_PER_TILE);
      case 'ore':
        return t('crew.mole.ore');
      case 'gather':
        return t('crew.mole.gather');
      case 'deliver':
        return t('crew.mole.deliver', m.sackOre.length);
    }
  }

  /** The Journal: contracts, trophies, records and finds, a page each. */
  private journalTab(x: number, y: number, w: number): void {
    const s = this.session;
    const left = x + 10;
    // the pages: an icon each, like the shop's groups
    const gap = 2;
    const bw = 24;
    const total = JOURNAL_PAGES.length * bw + (JOURNAL_PAGES.length - 1) * gap;
    const gx = x + Math.floor((w - total) / 2);
    const open = s.depth >= CONTRACTS_FROM_M || s.sim.contracts.slots.some((c) => c !== null);
    const ready = open && s.sim.contracts.slots.some((c) => c !== null && c.progress >= c.target * 0.75);
    const blink = (s.ticks >> 4) % 2 === 0;
    JOURNAL_PAGES.forEach((pg, i) => {
      const bx = gx + i * (bw + gap);
      const on = this.journalPage === pg.id;
      const hot = this.input.over(bx, y, bw, 20);
      this.rects.set(`journal:${pg.id}`, { x: bx, y, w: bw, h: 20 });
      if (hot) this.tip = t(pg.label);
      if (hot && this.input.pressed && !on) {
        this.journalPage = pg.id;
        s.audio.click();
      }
      const mark = pg.id === 'contracts' && ready && !on;
      this.push((c) => {
        c.nine(on ? 'ui_tab_on' : 'ui_tab', bx, y, bw, 20, 4);
        c.sprite(`icon_${pg.icon}`, bx + Math.floor((bw - 16) / 2), y + 2, on || hot ? COLORS.white : COLORS.muted);
        if (mark) c.rect(bx + bw - 5, y + 15, 3, 3, blink ? COLORS.good : COLORS.gold);
      });
    });
    const headY = y + 24;
    const page = JOURNAL_PAGES.find((p) => p.id === this.journalPage) ?? JOURNAL_PAGES[0];
    this.push((c) => c.text(t(page.label), left, headY + 3, { font: 'bold', color: COLORS.gold }));
    const top = headY + 18;
    if (this.journalPage === 'contracts') this.journalContracts(left, top, w, headY);
    else if (this.journalPage === 'trophies') this.journalTrophies(left, top, w, headY);
    else if (this.journalPage === 'records') this.journalRecords(left, top, w);
    else this.journalFinds(left, top, w);
  }

  /** The Journal's contracts: each slot as a card with its goal, its progress, what it pays, and a swap. */
  private journalContracts(left: number, top: number, w: number, headY: number): void {
    const s = this.session;
    const sim = s.sim;
    const board = sim.contracts;
    const inner = w - 20;
    const right = left + inner;
    if (s.depth < CONTRACTS_FROM_M && board.slots.every((c) => c === null)) {
      const lines = wrapText(t('contract.locked', CONTRACTS_FROM_M), inner);
      this.push((c) => lines.forEach((line, i) => c.text(line, left, top + i * 11, { color: COLORS.faint })));
      return;
    }
    const done = t('contract.count', board.done);
    this.push((c) => c.text(done, right, headY + 3, { align: 'right', color: COLORS.dim }));
    let row = top;
    const swapLeft = Math.ceil(board.swapCooldown * TICK_DT);
    board.slots.forEach((ct, i) => {
      const cy = row;
      if (!ct) {
        const wait = t('contract.waiting', Math.max(1, Math.ceil(board.wait[i] * TICK_DT)));
        this.push((c) => {
          c.nine('ui_inset', left, cy, inner, 22, 4);
          c.text(wait, left + 8, cy + 8, { color: COLORS.faint });
        });
        row += 26;
        return;
      }
      const goal = wrapText(contractGoal(ct.kind, ct.target, ct.kind === 'deliver' ? oreName(oreDef(ct.ore).key) : ''), inner - 74, 'bold');
      const fill = Math.min(1, ct.progress / ct.target);
      const progress = t('contract.progress', formatNumber(Math.floor(ct.progress)), formatNumber(ct.target));
      const pay = t('contract.reward', formatCash(ct.cash + 1e-6));
      const extras: [string, Color][] = [];
      if (ct.cores > 0) extras.push([t('contract.core'), RAMPS.plateCore[4]]);
      if (ct.buff) extras.push([buffName(ct.buff), COLORS.gold]);
      const h = 10 + goal.length * 10 + 26;
      const icon = CONTRACT_ICONS[ct.kind];
      if (this.input.over(left, cy, inner, h) && ct.buff) this.tip = t('contract.buff', buffName(ct.buff), buffText(ct.buff));
      this.push((c) => {
        c.nine('ui_inset', left, cy, inner, h, 4);
        c.sprite(`icon_${icon}`, left + 4, cy + 4);
        goal.forEach((line, j) => c.text(line, left + 24, cy + 6 + j * 10, { font: 'bold', color: COLORS.cream }));
        const py = cy + 8 + goal.length * 10;
        c.rect(left + 24, py + 2, inner - 80, 4, COLORS.ink);
        c.rect(left + 25, py + 3, Math.round((inner - 82) * fill), 2, fill >= 1 ? COLORS.good : COLORS.amber);
        c.text(progress, right - 6, py, { align: 'right', color: COLORS.dim });
        let rx = left + 24;
        c.text(pay, rx, py + 11, { color: COLORS.gold });
        rx += c.textWidth(pay) + 6;
        for (const [text, color] of extras) {
          c.text(text, rx, py + 11, { color });
          rx += c.textWidth(text) + 6;
        }
      });
      const label = swapLeft > 0 ? t('ability.wait', swapLeft) : t('contract.swap');
      if (this.button(`contract:swap:${i}`, right - 42, cy + 4, 38, 13, label, swapLeft > 0 ? 'off' : 'normal', t('contract.swap.tip'))) s.swapQueue = i;
      row += h + 4;
    });
    // buffs running
    let by = row + 4;
    for (const [id, ticks] of board.buffs) {
      const lines = wrapText(t('buff.on', buffName(id), buffText(id), Math.ceil(ticks * TICK_DT)), inner - 22);
      const ly = by;
      this.push((c) => {
        c.sprite(`icon_${BUFF_ICONS[id] ?? 'star'}`, left, ly);
        lines.forEach((line, j) => c.text(line, left + 20, ly + 5 + j * 10, { color: COLORS.gold }));
      });
      by += Math.max(18, lines.length * 10 + 8);
    }
  }

  /** The Journal's trophies: every achievement as a slot, by group; secret ones hide until earned. */
  private journalTrophies(left: number, top: number, w: number, headY: number): void {
    const sim = this.session.sim;
    const have = sim.achievements;
    const right = left + w - 20;
    const count = t('ach.count', have.size, ACHIEVEMENTS.length);
    this.push((c) => c.text(count, right, headY + 3, { align: 'right', color: COLORS.dim }));
    let row = top;
    for (const g of ACHIEVEMENT_GROUPS) {
      const list = ACHIEVEMENTS.filter((a) => a.group === g);
      const earned = list.filter((a) => have.has(a.id)).length;
      const gy = row;
      const name = achievementGroupName(g);
      this.push((c) => {
        c.text(name, left, gy, { font: 'bold', color: earned === list.length ? COLORS.gold : COLORS.cream });
        c.text(`${earned}/${list.length}`, right, gy, { align: 'right', color: COLORS.dim });
      });
      const icon = `icon_${GROUP_ICONS[g]}`;
      list.forEach((a, i) => {
        const px = left + i * 18;
        const py = gy + 11;
        const got = have.has(a.id);
        const p = achievementProgress(a, sim);
        if (this.input.over(px, py, 18, 18)) {
          const fmt = (v: number): string => (g === 'wealth' ? formatCash(v + 1e-6) : formatNumber(Math.floor(v)));
          if (got) this.tip = `${achievementName(a.id)}: ${achievementText(a.id)} ${t('ach.trophy', trophyText(a.stat))}`;
          else if (a.secret) this.tip = `${t('ach.secret')}: ${t('ach.secret.text')}`;
          else this.tip = `${achievementName(a.id)}: ${achievementText(a.id)} ${t('ach.progress', fmt(Math.min(a.goal, a.value(sim))), fmt(a.goal))}`;
        }
        this.push((c) => {
          c.nine(got ? 'ui_tab_on' : 'ui_slot', px, py, 18, 18, 4);
          if (got) c.sprite(icon, px + 1, py + 1);
          else if (a.secret) c.text('?', px + 9, py + 5, { font: 'bold', align: 'center', color: COLORS.faint });
          else {
            c.sprite(icon, px + 1, py + 1, RAMPS.ui[3], 0.9);
            if (p > 0) c.rect(px + 2, py + 15, Math.max(1, Math.round(14 * p)), 1, COLORS.amber);
          }
        });
      });
      row += 32;
    }
  }

  /** The Journal's records: cave-ins, the mine, the work. */
  private journalRecords(left: number, top: number, w: number): void {
    const s = this.session;
    const sim = s.sim;
    const st = sim.stats;
    const right = left + w - 20;
    let row = top;
    const title = (text: string): void => {
      const ty = row;
      this.push((c) => {
        c.text(text, left, ty, { font: 'bold', color: COLORS.gold });
        c.rect(left, ty + 10, w - 20, 1, RAMPS.ui[5]);
      });
      row += 14;
    };
    const line = (label: string, value: string, strong = false): void => {
      const ly = row;
      this.push((c) => {
        c.text(label, left, ly, { color: COLORS.dim });
        c.text(value, right, ly, { align: 'right', color: strong ? COLORS.cream : COLORS.dim, font: strong ? 'bold' : 'body' });
      });
      row += 11;
    };

    title(t('journal.records'));
    if (st.caveIns === 0) {
      const ty = row;
      this.push((c) => c.wrap(t('journal.none'), w - 20).forEach((text, i) => c.text(text, left, ty + i * 11, { color: COLORS.faint })));
      row += 38;
    } else {
      line(t('journal.caveIns'), formatNumber(st.caveIns), true);
      line(t('journal.biggest'), t('journal.magnitude', st.biggestMagnitude.toFixed(1)), true);
      line(t('journal.most'), t('journal.tiles', formatNumber(st.biggestTiles)), true);
      line(t('journal.chain'), t('journal.links', st.bestChain), true);
      line(t('journal.bestBounty'), formatCash(st.bestBounty + 1e-6));
      line(t('journal.fallen'), t('journal.tiles', formatNumber(st.tilesFallen)));
      line(t('journal.shattered'), t('journal.tiles', formatNumber(st.shattered)));
      line(t('journal.quakes'), formatNumber(st.quakes));
    }
    row += 6;
    title(t('journal.mine'));
    line(t('journal.depth'), t('hud.meters', s.depth), true);
    line(t('journal.level'), formatNumber(sim.perks.level), true);
    line(t('journal.dug'), formatNumber(sim.world.tilesBroken));
    line(t('journal.earned'), formatCash(sim.earned + 1e-6));
    line(t('journal.bestSale'), formatCash(st.bestSale + 1e-6));
    const minutes = Math.floor((st.ticks * TICK_DT) / 60);
    line(t('journal.time'), t('journal.time.value', Math.floor(minutes / 60), minutes % 60));
    row += 6;
    title(t('journal.work'));
    line(t('journal.crits'), formatNumber(st.crits));
    line(t('journal.lucky'), formatNumber(st.lucky));
    line(t('journal.blasts'), formatNumber(st.blasts));
    line(t('journal.galleries'), formatNumber(st.galleries));
    line(t('journal.contracts'), formatNumber(st.contracts));
    line(t('journal.events'), formatNumber(st.events));
  }

  /** The Journal's finds: slabs, Plate Cores and everything that came out of the rock. */
  private journalFinds(left: number, top: number, w: number): void {
    const st = this.session.sim.stats;
    const right = left + w - 20;
    const lines: [string, string][] = [
      [t('journal.slabs'), formatNumber(st.slabs)],
      [t('journal.cores'), formatNumber(st.cores)],
      [t('journal.caches'), formatNumber(st.caches)],
      [t('journal.geodes'), formatNumber(st.geodes)],
      [t('journal.fossils'), formatNumber(st.fossils)],
      [t('journal.crystals'), formatNumber(st.crystals)],
      [t('journal.runes'), formatNumber(st.runes)],
      [t('journal.relics'), formatNumber(st.relics)],
      [t('journal.arches'), formatNumber(st.arches)],
      [t('journal.carts'), formatNumber(st.carts)],
      [t('journal.golden'), formatNumber(st.goldenHits)],
    ];
    this.push((c) => {
      lines.forEach(([label, value], i) => {
        c.text(label, left, top + i * 12, { color: COLORS.dim });
        c.text(value, right, top + i * 12, { align: 'right', color: COLORS.cream, font: i < 2 ? 'bold' : 'body' });
      });
    });
  }

  /** The Museum: nine sets, every piece in a case, and what each whole set gives. */
  private museumTab(x: number, y: number, w: number): void {
    const s = this.session;
    const sim = s.sim;
    const left = x + 10;
    const right = x + w - 10;
    const owned = piecesOwned(sim.collection);
    const whole = completeSets(sim.collection).length;
    const head = t('museum.count', owned, PIECE_IDS.length, whole, COLLECTION_SETS.length);
    this.push((c) => {
      c.sprite('icon_museum', left - 2, y);
      c.text(head, left + 17, y + 5, { color: COLORS.cream });
    });
    if (this.input.over(left - 2, y, w - 16, 16)) this.tip = t('museum.intro');
    let row = y + 21;
    for (const set of COLLECTION_SETS) {
      const have = set.pieces.filter((id) => (sim.collection.get(id) ?? 0) > 0).length;
      const done = have === set.pieces.length;
      const ry = row;
      const name = setName(set.id);
      const bonus = setBonus(set.id);
      if (this.input.over(left, ry, w - 20, 10)) this.tip = done ? t('museum.on', bonus) : t('museum.bonus', bonus);
      const slotsW = set.pieces.length * 20;
      const note = wrapText(bonus, w - 24 - slotsW);
      this.push((c) => {
        c.text(name, left, ry, { font: 'bold', color: done ? COLORS.gold : have > 0 ? COLORS.cream : COLORS.faint });
        c.text(`${have}/${set.pieces.length}`, right, ry, { align: 'right', color: done ? COLORS.gold : COLORS.dim });
        note.slice(0, 2).forEach((line, j) => c.text(line, left + slotsW + 4, ry + 12 + j * 9, { color: done ? COLORS.good : COLORS.faint }));
      });
      const from = t(`museum.from.${set.find}` as StringId, biomeName(BIOMES[set.biome].id));
      set.pieces.forEach((id, i) => {
        const px = left + i * 20;
        const py = ry + 11;
        const found = (sim.collection.get(id) ?? 0) > 0;
        if (this.input.over(px, py, 18, 18)) this.tip = found ? `${pieceName(id)}: ${pieceText(id)}` : t('museum.missing', from);
        this.push((c) => {
          c.nine(done ? 'ui_tab_on' : 'ui_slot', px, py, 18, 18, 4);
          c.sprite(`icon_piece_${id}`, px + 1, py + 1, found ? COLORS.white : RAMPS.ui[2], found ? 1 : 0.9);
        });
      });
      row += 32;
    }
  }

  // ------------------------------------------------------------ draw

  /** True when the pointer is over a panel rather than the shaft. */
  // ------------------------------------------------------------ the Tectonic Shift

  /** The Tectonics tab: Core Shards, the tree, what a Shift would give now, the cards taken, records of all runs. */
  private tectonicsTab(x: number, y: number, w: number): void {
    const s = this.session;
    const sim = s.sim;
    const lg = sim.legacy;
    const left = x + 10;
    const right = x + w - 10;
    const inner = w - 20;
    const shards = t('tectonics.shards', formatNumber(lg.shards));
    const stats = t('tectonics.stats', lg.shifts, formatNumber(lg.shardsEarned));
    this.push((c) => {
      c.sprite('icon_shard', left - 2, y);
      c.text(shards, left + 17, y + 1, { font: 'bold', color: RAMPS.corePink[4] });
      c.text(stats, left + 17, y + 11, { color: COLORS.faint });
    });
    let row = y + 24;
    const title = (text: string, note = ''): void => {
      const ty = row;
      this.push((c) => {
        c.text(text, left, ty, { font: 'bold', color: COLORS.gold });
        if (note) c.text(note, right, ty, { align: 'right', color: COLORS.dim });
        c.rect(left, ty + 10, inner, 1, RAMPS.ui[5]);
      });
      row += 14;
    };
    const para = (text: string, color: Color = COLORS.faint): void => {
      const lines = wrapText(text, inner);
      const py = row;
      this.push((c) => lines.forEach((line, i) => c.text(line, left, py + i * 10, { color })));
      row += lines.length * 10 + 2;
    };

    // the tree
    const takeable = TREE.some((n) => canTake(n.id, lg.tree, lg.shards));
    title(t('tectonics.tree'), t('tectonics.tree.count', lg.tree.size, TREE.length));
    if (this.button('tectonics:tree', left, row, inner, 14, t('tectonics.tree.open'), takeable ? 'go' : 'normal', t('tectonics.tree.tip'))) this.openTree();
    row += 20;

    // the Shift
    title(t('tectonics.shift'));
    if (!sim.shiftOpen) {
      para(t('tectonics.shift.locked', SHIFT_FROM_M));
      const k = Math.min(1, s.depth / SHIFT_FROM_M);
      const by = row;
      this.push((c) => {
        c.rect(left, by, inner, 4, COLORS.ink, 0.8);
        c.rect(left + 1, by + 1, Math.round((inner - 2) * k), 2, RAMPS.corePink[3]);
      });
      row += 10;
    } else {
      para(t('tectonics.shift.text'));
      let slabs = 0;
      for (let b = 0; b < BIOME_COUNT; b++) if (sim.slabs.isBroken(b)) slabs++;
      const cash = Math.floor(Math.sqrt(Math.max(0, sim.earned) / SHARDS_CASH_UNIT));
      const total = sim.shardsNow;
      const raw = SHARDS_BASE + SHARDS_PER_SLAB * slabs + cash + (sim.heartBroken ? SHARDS_HEART : 0);
      const parts: [string, number][] = [
        [t('tectonics.part.base'), SHARDS_BASE],
        [t('tectonics.part.slabs', slabs), SHARDS_PER_SLAB * slabs],
      ];
      if (cash > 0) parts.push([t('tectonics.part.cash'), cash]);
      if (sim.heartBroken) parts.push([t('tectonics.part.heart'), SHARDS_HEART]);
      if (total > raw) parts.push([t('tectonics.part.bonus'), total - raw]);
      const gy = row;
      const gain = t('tectonics.shift.gain', formatNumber(total));
      this.push((c) => {
        c.sprite('icon_shard', left - 2, gy - 2);
        c.text(gain, left + 17, gy + 2, { font: 'bold', color: RAMPS.corePink[4] });
        parts.forEach(([label, n], i) => {
          c.text(label, left + 4, gy + 18 + i * 10, { color: COLORS.dim });
          c.text(`+${n}`, right, gy + 18 + i * 10, { align: 'right', color: COLORS.cream });
        });
      });
      row += 18 + parts.length * 10 + 4;
      if (this.button('tectonics:shift', left, row, inner, 14, t('tectonics.shift.button'), 'go')) this.shiftConfirm = true;
      row += 20;
    }

    // the cards taken, each with how often
    title(t('tectonics.cards'), lg.cards.length > 0 ? String(lg.cards.length) : '');
    if (lg.cards.length === 0) para(t('tectonics.cards.none'));
    else {
      const kinds = CARD_IDS.filter((id) => lg.count(id) > 0);
      const per = Math.max(1, Math.floor(inner / 22));
      kinds.forEach((id, i) => {
        const cx0 = left + (i % per) * 22;
        const cy0 = row + Math.floor(i / per) * 22;
        const n = lg.count(id);
        if (this.input.over(cx0, cy0, 20, 20)) this.tip = `${cardName(id)}: ${cardGain(id)}. ${cardCost(id)}.`;
        this.push((c) => {
          c.nine('ui_slot', cx0, cy0, 20, 20, 4);
          c.sprite(`icon_${CARD_ICONS[id]}`, cx0 + 2, cy0 + 2);
          if (n > 1) c.text(String(n), cx0 + 19, cy0 + 12, { font: 'bold', outline: true, align: 'right', color: COLORS.gold });
        });
      });
      row += Math.ceil(kinds.length / per) * 22 + 2;
    }
    if (lg.heartBroken) para(t('tectonics.heart'), RAMPS.heart[5]);

    // records of all runs
    row += 2;
    title(t('journal.legacy'));
    const lines: [string, string][] = [
      [t('journal.bestDepth'), t('hud.meters', Math.max(lg.bestDepth, s.depth))],
      [t('journal.lifetime'), formatCash(lg.pastEarned + sim.earned + 1e-6)],
    ];
    if (lg.fastestCore > 0) {
      const minutes = Math.floor((lg.fastestCore * TICK_DT) / 60);
      lines.push([t('journal.fastest'), t('journal.time.value', Math.floor(minutes / 60), minutes % 60)]);
    }
    const ly = row;
    this.push((c) =>
      lines.forEach(([label, value], i) => {
        c.text(label, left, ly + i * 11, { color: COLORS.dim });
        c.text(value, right, ly + i * 11, { align: 'right', color: COLORS.cream });
      }),
    );
  }

  /** While the ground heaves before the cards: the play area takes no clicks. */
  private blockPlay(): void {
    const { play } = this.session.layout;
    if (this.session.input.over(play.x, play.y, play.w, play.h)) this.blocksPointer = true;
  }

  /**
   * The Tectonic Tree over the play area: a constellation of 45 nodes, a
   * spine and three branches. A lit node can be taken with a click; each
   * link shows whether the way to it is open.
   */
  private treeOverlay(): void {
    const s = this.session;
    const lg = s.sim.legacy;
    const { play } = s.layout;
    const input = this.input;
    this.blockPlay();
    const fade = Math.min(1, this.treeAge / 0.15);
    const cx = play.x + Math.floor(play.w / 2);
    const stepX = Math.min(TREE_STEP_X, Math.floor((play.w - 30) / (TREE_MAX_X - TREE_MIN_X + 1)));
    const stepY = Math.min(TREE_STEP_Y, Math.floor((play.h - 108) / (TREE_MAX_Y - TREE_MIN_Y + 1)));
    const top = 62;
    const at = (x: number, y: number): [number, number] => [cx + x * stepX, top + (TREE_MAX_Y - y) * stepY + 9];
    const shards = t('tree.shards', formatNumber(lg.shards));
    this.push((c) => {
      c.rect(play.x, 0, play.w, play.h, COLORS.ink, 0.9 * fade);
      c.text(t('tree.title'), cx, 10, { font: 'display', outline: true, align: 'center', color: RAMPS.corePink[4], alpha: fade });
      c.sprite('icon_shard', cx - Math.floor(c.textWidth(shards, 'bold') / 2) - 18, 31, COLORS.white, fade);
      c.text(shards, cx, 35, { font: 'bold', outline: true, align: 'center', color: COLORS.cream, alpha: fade });
      c.text(t('tree.sub'), cx, 47, { align: 'center', color: COLORS.faint, alpha: fade });
      // the links first, under the nodes
      for (const node of TREE) {
        if (!node.from) continue;
        const parent = treeNode(node.from);
        const [x0, y0] = at(parent.x, parent.y);
        const [x1, y1] = at(node.x, node.y);
        const lit = lg.tree.has(node.id);
        const open = lg.tree.has(parent.id);
        const color = lit ? BRANCH_COLORS[node.branch] : open ? COLORS.cream : RAMPS.ui[4];
        const alpha = (lit ? 0.9 : open ? 0.45 : 0.6) * fade;
        if (y0 === y1) c.rect(Math.min(x0, x1), y0 - 1, Math.abs(x1 - x0), 2, color, alpha);
        else c.rect(x0 - 1, Math.min(y0, y1), 2, Math.abs(y1 - y0), color, alpha);
      }
    });
    // the branches' names, in empty places of the grid beside their first nodes
    const labels: [Branch, number, number][] = [
      ['spine', 0, -1.1],
      ['force', -2.5, -0.35],
      ['fortune', 2, 4],
      ['machines', -1.5, 6],
    ];
    this.push((c) => {
      for (const [b, nx, ny] of labels) {
        const [lx, ly] = at(nx, ny);
        c.text(branchName(b).toUpperCase(), Math.round(lx), Math.round(ly) - 4, { align: 'center', color: BRANCH_COLORS[b], alpha: 0.85 * fade });
      }
    });
    const flash = this.nodeFlash;
    for (const node of TREE) {
      const [nx, ny] = at(node.x, node.y);
      const size = node.keystone ? 22 : 18;
      const x = nx - Math.floor(size / 2);
      const y = ny - Math.floor(size / 2);
      const id = `tree:${node.id}`;
      this.rects.set(id, { x, y, w: size, h: size });
      const owned = lg.tree.has(node.id);
      const open = reachable(node.id, lg.tree);
      const afford = !owned && open && lg.shards >= node.cost;
      const hot = input.over(x, y, size, size);
      if (hot && input.pressed) this.pressedId = id;
      if (input.released && this.pressedId === id) {
        this.pressedId = '';
        if (hot) {
          if (afford) s.treeQueue = node.id;
          else if (!owned) s.audio.deny();
        }
      }
      if (hot) {
        const head = `${nodeName(node.id)}${node.keystone ? ` (${t('tree.keystone')})` : ''}: ${nodeText(node.id)}.`;
        const state = owned
          ? t('tree.owned')
          : !open && node.from
            ? t('tree.needs', nodeName(node.from))
            : afford
              ? t('tree.price', node.cost)
              : `${t('tree.price', node.cost)}. ${t('tree.short')}`;
        this.tip = `${head} ${state}`;
      }
      const color = BRANCH_COLORS[node.branch];
      const glow = afford ? 0.5 + 0.5 * Math.sin(this.treeAge * 5 + node.x) : 0;
      const pop = flash && flash.id === node.id ? Math.max(0, 1 - flash.age / 0.5) : 0;
      const icon = `icon_${NODE_ICONS[node.id]}`;
      this.push((c) => {
        if (owned) c.rect(x - 2, y - 2, size + 4, size + 4, color, 0.18 * fade);
        if (afford) c.rect(x - 2, y - 2, size + 4, size + 4, color, (0.2 + glow * 0.35) * fade);
        c.nine(owned ? 'ui_tab_on' : 'ui_slot', x, y, size, size, 4, COLORS.white, fade);
        if (node.keystone) {
          c.rect(x + 1, y + 1, size - 2, 1, owned || afford ? COLORS.gold : RAMPS.ui[5], fade);
          c.rect(x + 1, y + size - 2, size - 2, 1, owned || afford ? COLORS.gold : RAMPS.ui[5], fade);
        }
        const ix = x + Math.floor((size - 16) / 2);
        const iy = y + Math.floor((size - 16) / 2);
        if (owned || afford) c.sprite(icon, ix, iy, COLORS.white, fade);
        else if (open) c.sprite(icon, ix, iy, RAMPS.ui[6], 0.75 * fade);
        else c.sprite(icon, ix, iy, RAMPS.ui[3], 0.8 * fade);
        if (hot) c.rect(x + 1, y + 1, size - 2, size - 2, COLORS.white, 0.12);
        if (pop > 0) c.rect(x - 3, y - 3, size + 6, size + 6, COLORS.white, 0.6 * pop);
        // what it costs, under the nodes that can be taken next
        if (!owned && open) c.text(String(node.cost), nx, y + size + 1, { align: 'center', outline: true, color: afford ? COLORS.cream : COLORS.faint, alpha: fade });
      });
    }
    const by = play.h - 20;
    if (this.button('tree:close', cx - 30, by, 60, 13, t('tree.close')) || input.keyPressed('Escape')) this.treeOpen = false;
  }

  /** "Make a Tectonic Shift?": what it gives, what it keeps and what it takes. */
  private confirmOverlay(): void {
    const s = this.session;
    const sim = s.sim;
    const { play } = s.layout;
    this.blockPlay();
    const cx = play.x + Math.floor(play.w / 2);
    const pw = Math.min(280, play.w - 20);
    const keeps = wrapText(t('shift.keeps'), pw - 24);
    const resets = wrapText(t('shift.resets'), pw - 24);
    const ph = 64 + (keeps.length + resets.length) * 10 + 24;
    const px = cx - Math.floor(pw / 2);
    const py = Math.max(40, Math.floor((play.h - ph) / 2) - 10);
    const gain = t('shift.confirm.gain', formatNumber(sim.shardsNow));
    this.push((c) => {
      c.rect(play.x, 0, play.w, play.h, COLORS.ink, 0.55);
      c.rect(px + 3, py + 3, pw, ph, COLORS.ink, 0.5);
      c.nine('ui_panel', px, py, pw, ph, 6);
      c.text(t('shift.confirm.title'), cx, py + 10, { font: 'bold', align: 'center', color: RAMPS.corePink[4] });
      c.sprite('icon_shard', px + 12, py + 26);
      c.text(gain, px + 32, py + 30, { color: COLORS.cream });
      keeps.forEach((line, i) => c.text(line, px + 12, py + 50 + i * 10, { color: COLORS.good }));
      resets.forEach((line, i) => c.text(line, px + 12, py + 54 + (keeps.length + i) * 10, { color: COLORS.dim }));
    });
    const by = py + ph - 22;
    if (this.button('shift:go', cx - 66, by, 62, 14, t('shift.go'), 'go')) {
      this.shiftConfirm = false;
      this.treeOpen = false;
      s.beginShift();
    }
    if (this.button('shift:cancel', cx + 4, by, 62, 14, t('shift.cancel')) || this.input.keyPressed('Escape')) this.shiftConfirm = false;
  }

  /**
   * The Shift's three cards over the whole screen: each a rule for every
   * world from now on, what it gives and what it costs. One must be taken
   * for the Shift to happen; Back returns to the run as it was.
   */
  private cardOverlay(): void {
    const s = this.session;
    const lg = s.sim.legacy;
    const input = this.input;
    const { play } = s.layout;
    const offer = s.shiftCards;
    const age = this.cardsAge;
    const fade = Math.min(1, age / 0.3);
    const W = s.display.w;
    const H = s.display.h;
    const cx = play.x + Math.floor(play.w / 2);
    const cw = CARD_W + 6;
    const ch = CARD_H;
    const gap = 10;
    const total = offer.length * cw + (offer.length - 1) * gap;
    const x0 = cx - Math.floor(total / 2);
    const y0 = Math.max(70, Math.floor((H - ch) / 2) - 6);
    const ready = age >= CARD_GUARD;
    this.push((c) => {
      c.rect(0, 0, W, H, COLORS.ink, 0.8 * fade);
      c.text(t('shift.cards.title'), cx, y0 - 46, { font: 'display', outline: true, align: 'center', color: RAMPS.corePink[4], alpha: fade });
      c.text(t('shift.cards.sub'), cx, y0 - 22, { align: 'center', outline: true, color: COLORS.cream, alpha: fade });
    });
    offer.forEach((id, i) => {
      const k = Math.max(0, Math.min(1, (age - 0.1 - i * 0.12) / 0.3));
      const ease = 1 - (1 - k) * (1 - k);
      const x = x0 + i * (cw + gap);
      const hot = ready && input.over(x, y0, cw, ch);
      const y = y0 + Math.round((1 - ease) * 26) - (hot ? 3 : 0);
      const key = `card:${i}`;
      this.rects.set(key, { x, y: y0, w: cw, h: ch });
      if (hot && input.pressed) this.pressedId = key;
      if (input.released && this.pressedId === key) {
        this.pressedId = '';
        if (hot) s.chooseCard(id);
      }
      const name = wrapText(cardName(id), cw - 14, 'bold');
      const gain = wrapText(cardGain(id), cw - 14);
      const cost = wrapText(cardCost(id), cw - 14);
      const n = lg.count(id);
      const mid = x + Math.floor(cw / 2);
      this.push((c) => {
        if (k <= 0) return;
        const a = ease;
        c.rect(x + 3, y + 3, cw, ch, COLORS.ink, 0.5 * a);
        c.nine('ui_panel', x, y, cw, ch, 6, COLORS.white, a);
        // a stone tablet: the frame in the core's color
        c.rect(x + 3, y + 3, cw - 6, 1, RAMPS.corePink[3], a);
        c.rect(x + 3, y + ch - 4, cw - 6, 1, RAMPS.corePink[3], a);
        c.rect(x + 3, y + 3, 1, ch - 6, RAMPS.corePink[3], a);
        c.rect(x + cw - 4, y + 3, 1, ch - 6, RAMPS.corePink[3], a);
        if (hot) c.rect(x + 4, y + 4, cw - 8, ch - 8, COLORS.white, 0.07);
        c.text(t('card.label'), mid, y + 9, { align: 'center', color: RAMPS.corePink[4], alpha: a });
        const ix = mid - 12;
        const iy = y + 22;
        c.rect(ix - 4, iy - 4, 32, 32, RAMPS.corePink[3], 0.1 * a);
        c.nine('ui_slot', ix, iy, 24, 24, 4, COLORS.white, a);
        c.sprite(`icon_${CARD_ICONS[id]}`, ix + 4, iy + 4, COLORS.white, a);
        name.forEach((line, j) => c.text(line, mid, y + 54 + j * 10, { font: 'bold', align: 'center', color: COLORS.cream, alpha: a }));
        let ly = y + 58 + name.length * 10;
        gain.forEach((line, j) => c.text(line, mid, ly + j * 10, { align: 'center', color: COLORS.good, alpha: a }));
        ly += gain.length * 10 + 4;
        cost.forEach((line, j) => c.text(line, mid, ly + j * 10, { align: 'center', color: COLORS.bad, alpha: a }));
        if (n > 0) c.text(t('card.taken', n), mid, y + ch - 15, { align: 'center', color: COLORS.gold, alpha: a });
      });
    });
    const by = y0 + ch + 12;
    if (this.button('shift:back', cx - 30, by, 60, 13, t('shift.back')) || (ready && input.keyPressed('Escape'))) s.cancelShift();
  }

  /** Welcome back: how long the game was closed and what the mine earned meanwhile. */
  private welcomeOverlay(): void {
    const s = this.session;
    const gain = s.welcome;
    if (!gain) return;
    const { play } = s.layout;
    const W = s.display.w;
    const H = s.display.h;
    const cx = play.x + Math.floor(play.w / 2);
    const pw = Math.min(260, play.w - 20);
    const ph = 104;
    const px = cx - Math.floor(pw / 2);
    const py = Math.floor((H - ph) / 2) - 16;
    const away = t('welcome.away', awayText(gain.seconds));
    const earned = wrapText(t('welcome.earned', formatCash(gain.cash + 1e-6)), pw - 24);
    const rate = t('welcome.rate', `${Math.round(gain.efficiency * 100)}%`, Math.round(OFFLINE_CAP_SECONDS / 3600));
    const amount = formatCash(gain.cash + 1e-6);
    this.push((c) => {
      c.rect(0, 0, W, H, COLORS.ink, 0.6);
      c.rect(px + 3, py + 3, pw, ph, COLORS.ink, 0.5);
      c.nine('ui_panel', px, py, pw, ph, 6);
      c.text(t('welcome.title'), cx, py + 10, { font: 'bold', align: 'center', color: COLORS.gold });
      c.text(away, cx, py + 24, { align: 'center', color: COLORS.cream });
      const aw = c.textWidth(amount, 'display') + 20;
      c.sprite('icon_coin', cx - Math.floor(aw / 2), py + 38);
      c.text(amount, cx - Math.floor(aw / 2) + 20, py + 40, { font: 'display', outline: true, color: COLORS.gold });
      earned.slice(0, 1).forEach((line) => c.text(line, cx, py + 60, { align: 'center', color: COLORS.dim }));
      c.text(rate, cx, py + 70, { align: 'center', color: COLORS.faint });
    });
    if (this.button('welcome:collect', cx - 32, py + ph - 22, 64, 14, t('welcome.collect'), 'go') || this.input.keyPressed('Escape')) s.collectWelcome();
  }

  /** The credits, after the Heart: lines rising over a dark screen; a click (after a moment) goes on. */
  private creditsOverlay(): void {
    const s = this.session;
    const age = s.credits ?? 0;
    const W = s.display.w;
    const H = s.display.h;
    const cx = Math.floor(W / 2);
    const fade = Math.min(1, age / 1.5);
    const scroll = age * CREDIT_SPEED;
    // rolled from the title by someone who has not broken the Heart, the credits say nothing of it (or of the Abyss)
    const lines = s.menus.titleAfterCredits && !s.sim.legacy.heartBroken ? CREDIT_LINES.filter((id) => !HEART_CREDITS.includes(id)) : CREDIT_LINES;
    this.push((c) => {
      c.rect(0, 0, W, H, COLORS.ink, 0.92 * fade);
      lines.forEach((id, i) => {
        const y = Math.round(H * 0.75 - scroll + i * CREDIT_GAP + (i > 0 ? 16 : 0));
        if (y < -20 || y > H) return;
        const edge = Math.min(1, Math.max(0, (y + 10) / 50), Math.max(0, (H - y) / 50));
        if (i === 0) c.text(t(id), cx, y, { font: 'display', outline: true, align: 'center', color: RAMPS.corePink[4], alpha: edge * fade });
        else c.text(t(id), cx, y, { align: 'center', color: id === 'credits.6' ? RAMPS.abyssGlow[4] : COLORS.cream, alpha: edge * fade });
      });
      if (age > 2) c.text(t('credits.skip'), cx, H - 16, { align: 'center', color: COLORS.faint, alpha: Math.min(1, age - 2) * 0.8 });
    });
    const done = H * 0.75 + lines.length * CREDIT_GAP + 40 < scroll;
    if (done || (age > 1 && (s.input.pressed || s.input.keyPressed('Escape')))) s.endCredits();
  }

  get hasTip(): boolean {
    return this.tip !== '';
  }

  /** The interface under the floating numbers and banners. */
  draw(c: UICanvas): void {
    for (const cmd of this.cmds) cmd(c);
  }

  /** What lies over them: the perk choice, the achievement toast, and the tooltip on top of all. */
  drawTop(c: UICanvas, pointerX: number, pointerY: number, viewW: number, viewH: number): void {
    for (const cmd of this.topCmds) cmd(c);
    if (this.tip) {
      const lines = c.wrap(this.tip, 150);
      const w = Math.max(...lines.map((l) => c.textWidth(l))) + 12;
      const h = lines.length * 10 + 9;
      let x = pointerX + 12;
      let y = pointerY + 14;
      if (x + w > viewW - 2) x = pointerX - w - 6;
      if (y + h > viewH - 2) y = pointerY - h - 6;
      c.rect(x + 2, y + 2, w, h, COLORS.ink, 0.45);
      c.nine('ui_tip', x, y, w, h, 4);
      lines.forEach((line, i) => c.text(line, x + 6, y + 5 + i * 10));
    }
  }
}
