/**
 * The string table: every piece of text the player can read. Game data
 * refers to things by stable ids (`pickPower`, `topsoil`, `coal`); the words
 * for them live here, so the game can be reworded or translated in one file.
 * `{0}`, `{1}` are filled in by `t()`.
 */
import { formatNumber } from '../game/format';
import { upgradeDef, type Unlock, type UpgradeId } from '../game/shop';

const EN = {
  'game.title': 'BEDROCK Breakers',

  // biomes
  'biome.topsoil': 'Topsoil',
  'biome.stone': 'Stone',
  'biome.fossil': 'Fossil Beds',
  'biome.crystal': 'Crystal Caves',
  'biome.magma': 'Magma',
  'biome.ruins': 'Ancient Ruins',
  'biome.core': 'Core',
  'biome.range': '{0}: {1}-{2} m',

  // ores
  'ore.coal': 'Coal',
  'ore.copper': 'Copper',
  'ore.iron': 'Iron',
  'ore.silver': 'Silver',

  // heads-up display
  'hud.depth': 'Depth {0} m',
  'hud.depthShort': '{0}m',
  'hud.meters': '{0} m',
  'hud.gain': '+{0}',
  'hud.load': '{0}/{1}',
  'hud.lift.docked': 'loading',
  'hud.lift.rising': 'going up',
  'hud.lift.unloading': 'selling',
  'hud.lift.descending': 'coming down',
  'hud.debugPick': 'Debug pick x{0}',
  'hint.dig': 'Hold the mouse button on the ground to dig',
  'hint.sweep': 'Sweep the pointer over loose ore to send it to the lift',
  'hint.shaft': 'Dig out the middle of the shaft so the lift can follow you down',
  'flag.reached': 'Depth flag reached   +{0}',

  // cave-ins
  'cavein.magnitude': 'MAGNITUDE {0}',
  'cavein.tiles': '+{0}   {1} tiles came down',
  'cavein.chain': 'CHAIN x{0}   +{1}   {2} tiles',
  'cavein.preview': '{0} tiles will fall',
  'quake.title': 'QUAKE!',
  'quake.sub': 'Ore is worth double while it lasts',
  'quake.left': 'QUAKE {0}s',
  'chain.open': 'CHAIN: the next one is x{0}',
  'seismo.tip': 'Seismograph: every cave-in fills it. When it is full the mine quakes: ore is worth double and the rock cracks by itself.',
  'stress.hint': 'Hold Shift to see what holds the rock up',
  'stress.on': 'Stress view: red tiles are keystones, yellow rock hangs on one',
  'tutorial.step': '{0}/4',
  'tutorial.1': 'Rock needs something to stand on. Dig along the pale sand seam, from your shaft toward a wall.',
  'tutorial.2': 'Keep going. When a single tile is all that holds the rock above, it lights up.',
  'tutorial.3': 'That is a keystone. Break it and everything in the outline comes down.',
  'tutorial.4': 'Cave-in! Fallen rock is rubble: soft, with its ore still inside. A longer drop shatters more of it into loot.',

  // dock
  'tab.shop': 'Shop',
  'tab.display': 'Display',
  'tab.journal': 'Journal',

  // shop
  'shop.level': 'Lv {0}',
  'shop.max': 'MAX',
  'shop.tip.locked': 'Locked. {0} to open it.',
  'shop.tip.maxed': '{0} is at its limit: {1}.',
  'shop.tip.next': 'Now: {0}. Next: {1}.',
  'shop.onLift': 'On the lift',
  'shop.loose': 'Loose ore',
  'shop.earned': 'Earned in all',
  'shop.amount': '{0}  ({1})',
  'unlock.firstSale': 'Sell your first ore',
  'unlock.depth': 'Reach {0} m',
  'unlock.caveIn': 'Cause a cave-in',
  'shop.page.mine': 'Mine',
  'shop.page.gravity': 'Gravity',
  'shop.page.gravity.tip': 'Everything that makes cave-ins pay.',

  'upgrade.pickPower.name': 'Pick Power',
  'upgrade.pickPower.blurb': 'More damage per hit',
  'upgrade.pickPower.effect': '{0} damage',
  'upgrade.reach.name': 'Reach',
  'upgrade.reach.blurb': 'A wider swing',
  'upgrade.reach.effect': '{0} tiles around',
  'upgrade.reach.effect0': 'one tile',
  'upgrade.swingSpeed.name': 'Swing Speed',
  'upgrade.swingSpeed.blurb': 'Faster hold-digging',
  'upgrade.swingSpeed.effect': '{0} hits/s',
  'upgrade.winch.name': 'Winch',
  'upgrade.winch.blurb': 'A faster lift cage',
  'upgrade.winch.effect': '{0} m/s',
  'upgrade.cageSize.name': 'Cage Size',
  'upgrade.cageSize.blurb': 'More gems per trip',
  'upgrade.cageSize.effect': '{0} gems',
  'upgrade.magnet.name': 'Magnet Coil',
  'upgrade.magnet.blurb': 'Pulls in far gems',
  'upgrade.magnet.effect': '{0} tiles',
  'upgrade.valueTopsoil.name': 'Topsoil Ore',
  'upgrade.valueTopsoil.blurb': 'Coal, copper sell higher',
  'upgrade.valueTopsoil.effect': 'x{0} value',
  'upgrade.valueStone.name': 'Stone Ore',
  'upgrade.valueStone.blurb': 'Iron, silver sell higher',
  'upgrade.valueStone.effect': 'x{0} value',

  'upgrade.collapsePower.name': 'Collapse Power',
  'upgrade.collapsePower.blurb': 'Falling rock hits harder',
  'upgrade.collapsePower.effect': '{0} impact per row',
  'upgrade.looseGround.name': 'Loose Ground',
  'upgrade.looseGround.blurb': 'Rubble is softer',
  'upgrade.looseGround.effect': 'rubble {0}% softer',
  'upgrade.dividend.name': 'Dividend',
  'upgrade.dividend.blurb': 'Cave-in ore pays more',
  'upgrade.dividend.effect': '+{0}% value',
  'upgrade.aftershock.name': 'Aftershock',
  'upgrade.aftershock.blurb': 'Impacts reach wider',
  'upgrade.aftershock.effect': '{0} tiles around',
  'upgrade.aftershock.effect0': 'one tile',
  'upgrade.longEcho.name': 'Long Echo',
  'upgrade.longEcho.blurb': 'More time to chain',
  'upgrade.longEcho.effect': '{0} s to chain',
  'upgrade.stressSense.name': 'Stress Sense',
  'upgrade.stressSense.blurb': 'Keystones light up',
  'upgrade.stressSense.effect': 'within {0} tiles',
  'upgrade.stressSense.effect0': 'off',

  // journal tab
  'journal.records': 'Cave-in records',
  'journal.caveIns': 'Cave-ins',
  'journal.biggest': 'Strongest',
  'journal.magnitude': 'magnitude {0}',
  'journal.most': 'Largest',
  'journal.tiles': '{0} tiles',
  'journal.chain': 'Longest chain',
  'journal.links': 'x{0}',
  'journal.fallen': 'Rock brought down',
  'journal.shattered': 'Shattered into loot',
  'journal.quakes': 'Quakes',
  'journal.mine': 'The mine',
  'journal.depth': 'Depth',
  'journal.dug': 'Tiles broken',
  'journal.earned': 'Earned in all',
  'journal.none': 'Nothing has come down yet. Cut the ground out from under a block of rock.',

  // display tab
  'display.quality': 'Graphics quality',
  'display.quality.auto': 'Auto',
  'display.quality.low': 'Low',
  'display.quality.medium': 'Med',
  'display.quality.high': 'High',
  'display.quality.ultra': 'Ultra',
  'display.quality.auto.tip': 'Picks a level from how fast your machine draws.',
  'display.quality.low.tip': 'No shadows or distortion. For older machines.',
  'display.quality.medium.tip': 'Shadows from four lights, light dust.',
  'display.quality.high.tip': 'Shadows from eight lights and the flowing dust field.',
  'display.quality.ultra.tip': 'Everything, with finer shadows.',
  'display.light': 'Light',
  'display.light.smooth': 'Smooth',
  'display.light.banded': 'Banded',
  'display.light.smooth.tip': 'Soft gradients of light.',
  'display.light.banded.tip': 'Light in dithered steps, like hand-drawn pixel art.',
  'display.glow': 'Glow',
  'display.glow.grid': 'Pixel grid',
  'display.glow.soft': 'Soft',
  'display.glow.grid.tip': 'Glow stays on the art-pixel grid.',
  'display.glow.soft.tip': 'Glow is smoothed at screen resolution.',
  'display.scale': 'Pixel size',
  'display.scale.auto': 'Auto',
  'display.scale.times': '{0}x',
  'display.scale.auto.tip': 'Chosen from the window height.',
  'display.shake': 'Screen shake',
  'display.shake.off': 'Off',
  'display.shake.half': 'Half',
  'display.shake.full': 'Full',
  'display.sound': 'Sound',
  'display.sound.on': 'On',
  'display.sound.off': 'Off',
  'display.sound.off.tip': 'Also the M key.',
  'display.save': 'Saved game',
  'display.save.now': 'Save now',
  'display.save.now.tip': 'The game also saves by itself every ten seconds.',
  'display.save.reset': 'New game',
  'display.save.confirm': 'Really?',
  'display.save.reset.tip': 'Erases the saved game and starts over. Click twice.',
  'display.save.none': 'This run is not saved.',
  'display.info.saved': 'Saved {0} s ago',
  'display.info.unsaved': 'Seeded or test run',
  'display.info.view': 'View {0}x{1} at {2}x',
  'display.info.quality': 'Quality in use: {0}',
  'display.info.frame': 'Frame {0} ms ({1} fps)',

  // shown instead of the game when the browser cannot run it
  'boot.noWebGL': 'This game needs WebGL2, which this browser or graphics driver does not provide.',
  'boot.noWebGL.help': 'Try a current version of Chrome, Edge, Firefox or Safari, and make sure hardware acceleration is turned on.',
} as const;

export type StringId = keyof typeof EN;

/** Every string, for tests (glyph coverage, completeness). */
export const ALL_STRINGS: Readonly<Record<string, string>> = EN;

/** Looks up a string and fills in `{0}`, `{1}`, ... */
export function t(id: StringId, ...args: (string | number)[]): string {
  const s: string = EN[id];
  if (args.length === 0) return s;
  return s.replace(/\{(\d)\}/g, (_, i: string) => String(args[Number(i)] ?? ''));
}

/** A string whose id is put together at run time. Returns the id itself if it is missing, so the gap is visible. */
function lookup(id: string, ...args: (string | number)[]): string {
  return id in EN ? t(id as StringId, ...args) : id;
}

export function biomeName(id: string): string {
  return lookup(`biome.${id}`);
}

export function oreName(key: string): string {
  return lookup(`ore.${key}`);
}

export function upgradeName(id: UpgradeId): string {
  return lookup(`upgrade.${id}.name`);
}

export function upgradeBlurb(id: UpgradeId): string {
  return lookup(`upgrade.${id}.blurb`);
}

/** What a line does at a level, in words: "1.2 damage", "x1.25 value". */
export function upgradeEffect(id: UpgradeId, level: number): string {
  const v = upgradeDef(id).stat(level);
  switch (id) {
    case 'pickPower':
      return t('upgrade.pickPower.effect', formatNumber(v));
    case 'reach':
    case 'aftershock':
      return level <= 0 ? lookup(`upgrade.${id}.effect0`) : lookup(`upgrade.${id}.effect`, v.toFixed(1));
    case 'stressSense':
      return level <= 0 ? t('upgrade.stressSense.effect0') : t('upgrade.stressSense.effect', v);
    case 'collapsePower':
      return t('upgrade.collapsePower.effect', formatNumber(v));
    case 'looseGround':
    case 'dividend':
      return lookup(`upgrade.${id}.effect`, Math.round(v * 100));
    case 'cageSize':
      return t('upgrade.cageSize.effect', v);
    case 'valueTopsoil':
    case 'valueStone':
      return lookup(`upgrade.${id}.effect`, v.toFixed(2).replace(/0$/, ''));
    default:
      return lookup(`upgrade.${id}.effect`, v.toFixed(1));
  }
}

/** What the player has to do to open a locked shop line. */
export function unlockText(u: Unlock): string {
  if (u.kind === 'firstSale') return t('unlock.firstSale');
  if (u.kind === 'depth') return t('unlock.depth', u.meters);
  if (u.kind === 'caveIn') return t('unlock.caveIn');
  return '';
}
