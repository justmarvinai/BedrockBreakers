/**
 * The string table: every piece of text the player can read. Game data
 * refers to things by stable ids (`pickPower`, `topsoil`, `coal`); the words
 * for them live here, so the game can be reworded or translated in one file.
 * `{0}`, `{1}` are filled in by `t()`.
 */
import { LIFT_IDLE_SECONDS, lanternRadius } from '../game/balance';
import { formatNumber } from '../game/format';
import { upgradeDef, type ExtraId, type Unlock, type UpgradeGroup, type UpgradeId } from '../game/shop';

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
  'ore.amber': 'Amber',
  'ore.gold': 'Gold',
  'ore.amethyst': 'Amethyst',
  'ore.sapphire': 'Sapphire',
  'ore.obsidian': 'Obsidian',
  'ore.ruby': 'Ruby',
  'ore.jade': 'Jade',
  'ore.sunGold': 'Sun Gold',
  'ore.coreOre': 'Core Ore',
  'ore.starDiamond': 'Star Diamond',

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
  'tab.display.tip': 'Display, sound and the saved game',
  'tab.journal': 'Journal',
  'tab.crew': 'Crew',
  'tab.workshop': 'Workshop',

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
  'unlock.line': 'Get {0} to level {1}',
  'shop.new': 'NEW',
  'shop.bulk.one': 'x1',
  'shop.bulk.ten': 'x10',
  'shop.bulk.hundred': 'x100',
  'shop.bulk.max': 'Max',
  'shop.bulk.tip': 'How many levels a click buys. Max buys all you can afford.',
  'shop.bulk.count': '+{0}',
  'shop.tip.bulk': 'Buy {0} levels: {1} to {2}. Now: {3}. After: {4}.',
  'shop.tip.milestone': 'Level {0}: {1}. {2}',
  'shop.group.locked': '{0}: {1} to open it.',
  'shop.group.tip': '{0}',
  'group.pick': 'Pick',
  'group.lift': 'Lift',
  'group.drills': 'Drills',
  'group.crew': 'Crew',
  'group.explosives': 'Explosives',
  'group.gravity': 'Gravity',
  'group.geology': 'Geology',
  'group.kit': 'Biome kit',
  'group.ledger': 'Ledger',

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
  'upgrade.critChance.name': 'Critical Eye',
  'upgrade.critChance.blurb': 'Chance of a crit',
  'upgrade.critChance.effect': '{0} crit chance',
  'upgrade.critDamage.name': 'Heavy Head',
  'upgrade.critDamage.blurb': 'Crits hit harder',
  'upgrade.critDamage.effect': 'crits hit x{0}',
  'upgrade.splinter.name': 'Splinter',
  'upgrade.splinter.blurb': 'Broken tiles hit others',
  'upgrade.splinter.effect': '{0} splinter chance',
  'upgrade.luck.name': "Prospector's Luck",
  'upgrade.luck.blurb': 'Chance of double ore',
  'upgrade.luck.effect': '{0} double ore',
  'upgrade.winch.name': 'Winch',
  'upgrade.winch.blurb': 'A faster lift cage',
  'upgrade.winch.effect': '{0} m/s',
  'upgrade.cageSize.name': 'Cage Size',
  'upgrade.cageSize.blurb': 'More gems per trip',
  'upgrade.cageSize.effect': '{0} gems',
  'upgrade.magnet.name': 'Magnet Coil',
  'upgrade.magnet.blurb': 'Pulls in far gems',
  'upgrade.magnet.effect': '{0} tiles',
  'upgrade.market.name': 'Market Contact',
  'upgrade.market.blurb': 'Ore sells for more',
  'upgrade.market.effect': 'x{0} sale price',
  'upgrade.quickHands.name': 'Quick Hands',
  'upgrade.quickHands.blurb': 'The cage leaves sooner',
  'upgrade.quickHands.effect': 'leaves after {0} s',
  'upgrade.drillPower.name': 'Drill Power',
  'upgrade.drillPower.blurb': 'A rig bores the shaft',
  'upgrade.drillPower.effect': '{0} damage/s',
  'upgrade.drillPower.effect0': 'no rig yet',
  'upgrade.bitWidth.name': 'Bit Width',
  'upgrade.bitWidth.blurb': 'A wider drill bit',
  'upgrade.bitWidth.effect': '{0} columns',
  'upgrade.overdrive.name': 'Overdrive',
  'upgrade.overdrive.blurb': 'A longer Overdrive',
  'upgrade.overdrive.effect': '{0} s at x5',
  'upgrade.headcount.name': 'Headcount',
  'upgrade.headcount.blurb': 'One more mole',
  'upgrade.headcount.effect': '{0} moles',
  'upgrade.headcount.effect1': '1 mole',
  'upgrade.headcount.effect0': 'no moles yet',
  'upgrade.claws.name': 'Claws',
  'upgrade.claws.blurb': 'Moles dig faster',
  'upgrade.claws.effect': '{0} damage/s',
  'upgrade.legs.name': 'Legs',
  'upgrade.legs.blurb': 'Moles move faster',
  'upgrade.legs.effect': '{0} tiles/s',
  'upgrade.sacks.name': 'Sacks',
  'upgrade.sacks.blurb': 'Moles carry gems',
  'upgrade.sacks.effect': '{0} gems per mole',
  'upgrade.sacks.effect0': 'they carry nothing',
  'upgrade.nose.name': 'Nose',
  'upgrade.nose.blurb': 'Moles sniff out ore',
  'upgrade.nose.effect': '{0} go for ore',
  'upgrade.nose.effect0': 'no nose for ore',
  'upgrade.powder.name': 'Powder',
  'upgrade.powder.blurb': 'Dynamite (key 1)',
  'upgrade.powder.effect': '{0} blast damage',
  'upgrade.powder.effect0': 'no dynamite yet',
  'upgrade.blastRadius.name': 'Blast Radius',
  'upgrade.blastRadius.blurb': 'Bigger blasts',
  'upgrade.blastRadius.effect': '{0} tiles',
  'upgrade.fuseFactory.name': 'Fuse Factory',
  'upgrade.fuseFactory.blurb': 'Charges come faster',
  'upgrade.fuseFactory.effect': '{0} s per charge',
  'upgrade.stockpile.name': 'Stockpile',
  'upgrade.stockpile.blurb': 'Store more charges',
  'upgrade.stockpile.effect': '{0} charges',
  'upgrade.stockpile.effect1': '1 charge',
  'upgrade.shapedCharge.name': 'Shaped Charge',
  'upgrade.shapedCharge.blurb': 'Blasts crush keystones',
  'upgrade.shapedCharge.effect': 'x{0} on keystones',
  'upgrade.valueTopsoil.name': 'Topsoil Ore',
  'upgrade.valueTopsoil.blurb': 'Coal, copper sell higher',
  'upgrade.valueTopsoil.effect': 'x{0} value',
  'upgrade.valueStone.name': 'Stone Ore',
  'upgrade.valueStone.blurb': 'Iron, silver sell higher',
  'upgrade.valueStone.effect': 'x{0} value',
  'upgrade.valueFossil.name': 'Fossil Ore',
  'upgrade.valueFossil.blurb': 'Fossil ore pays more',
  'upgrade.valueFossil.effect': 'x{0} value',
  'upgrade.valueCrystal.name': 'Crystal Ore',
  'upgrade.valueCrystal.blurb': 'Crystal ore pays more',
  'upgrade.valueCrystal.effect': 'x{0} value',
  'upgrade.valueMagma.name': 'Magma Ore',
  'upgrade.valueMagma.blurb': 'Magma ore pays more',
  'upgrade.valueMagma.effect': 'x{0} value',
  'upgrade.valueRuins.name': 'Ruins Ore',
  'upgrade.valueRuins.blurb': 'Ruins ore pays more',
  'upgrade.valueRuins.effect': 'x{0} value',
  'upgrade.valueCore.name': 'Core Ore',
  'upgrade.valueCore.blurb': 'Core ore pays more',
  'upgrade.valueCore.effect': 'x{0} value',
  'upgrade.lanternOil.name': 'Lantern Oil',
  'upgrade.lanternOil.blurb': 'A wider lantern light',
  'upgrade.lanternOil.effect': '{0}% wider',
  'upgrade.geodeCracker.name': 'Geode Cracker',
  'upgrade.geodeCracker.blurb': 'More gems per geode',
  'upgrade.geodeCracker.effect': '+{0} gems per geode',
  'upgrade.fossilBrush.name': 'Fossil Brush',
  'upgrade.fossilBrush.blurb': 'Find more fossils',
  'upgrade.fossilBrush.effect': 'x{0} find chance',
  'upgrade.heatShield.name': 'Heat Shield',
  'upgrade.heatShield.blurb': 'Less heat per hit',
  'upgrade.heatShield.effect': 'x{0} heat',
  'upgrade.fieldNotes.name': 'Field Notes',
  'upgrade.fieldNotes.blurb': 'More experience',
  'upgrade.fieldNotes.effect': 'x{0} XP',
  'upgrade.nightShift.name': 'Night Shift',
  'upgrade.nightShift.blurb': 'Earn more while away',
  'upgrade.nightShift.effect': '{0} while away',
  'upgrade.contractBoard.name': 'Contract Board',
  'upgrade.contractBoard.blurb': 'Contracts pay more',
  'upgrade.contractBoard.effect': 'x{0} rewards',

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

  // milestone extras: a name, and one line of what it does
  'extra.sparkStrike': 'Spark Strike',
  'extra.sparkStrike.text': 'Every hit throws a spark at a tile nearby.',
  'extra.fullSwing': 'Full Swing',
  'extra.fullSwing.text': 'The edge of a swing hits as hard as its middle.',
  'extra.momentum': 'Momentum',
  'extra.momentum.text': 'Holding the button speeds swings up by half.',
  'extra.crackle': 'Crackle',
  'extra.crackle.text': 'Crits crack the four tiles around them.',
  'extra.doubleCrit': 'Double Crit',
  'extra.doubleCrit.text': 'A crit can crit once more, for double damage.',
  'extra.chainSplinter': 'Chain Splinter',
  'extra.chainSplinter.text': 'Splinters can splinter again.',
  'extra.triple': 'Triple Find',
  'extra.triple.text': 'Some lucky finds are triple, not double.',
  'extra.expressSale': 'Express Sale',
  'extra.expressSale.text': 'The cage sells 50 m below the surface.',
  'extra.cageTier1': 'Reinforced Cage',
  'extra.cageTier1.text': 'The lift gets a bigger cage.',
  'extra.cageTier2': 'Double Deck',
  'extra.cageTier2.text': 'The lift gets a bigger cage again.',
  'extra.cageTier3': 'Ore Hauler',
  'extra.cageTier3.text': 'The biggest cage there is.',
  'extra.deepMagnet': 'Deep Magnet',
  'extra.deepMagnet.text': 'The magnet pulls ore out of rubble.',
  'extra.bonusTrip': 'Bonus Trip',
  'extra.bonusTrip.text': 'Every 10th trip sells at double.',
  'extra.instantUnload': 'Instant Unload',
  'extra.instantUnload.text': 'The cage unloads in no time.',
  'extra.sparkBit': 'Spark Bit',
  'extra.sparkBit.text': 'The bit cracks the row below the next.',
  'extra.secondBit': 'Second Bit',
  'extra.secondBit.text': 'A second bit: the drill works twice as fast.',
  'extra.overdriveLift': 'Hot Cables',
  'extra.overdriveLift.text': 'Overdrive speeds up the lift too.',
  'extra.moleCrit': 'Sharp Claws',
  'extra.moleCrit.text': 'Moles land critical hits.',
  'extra.leap': 'Leap',
  'extra.leap.text': 'Moles jump gaps and drop down faster.',
  'extra.collector': 'Collector',
  'extra.collector.text': 'Moles pick up every gem they pass.',
  'extra.veinFollow': 'Vein Follow',
  'extra.veinFollow.text': 'A mole that finds ore digs out the vein.',
  'extra.burningGround': 'Burning Ground',
  'extra.burningGround.text': 'Blasts leave the rock burning.',
  'extra.aftermath': 'Aftermath',
  'extra.aftermath.text': 'A second, smaller blast follows.',
  'extra.freeThrow': 'Free Throw',
  'extra.freeThrow.text': 'After a cave-in, the next throw is free.',
  'extra.pillarBreaker': 'Pillar Breaker',
  'extra.pillarBreaker.text': 'Blasts always break keystones.',
  'extra.splash': 'Splash',
  'extra.splash.text': 'Falling rock also hits the tiles beside it.',
  'extra.selfSweep': 'Self-Sweep',
  'extra.selfSweep.text': 'Rubble near the dig front falls apart.',
  'extra.jackpot': 'Jackpot',
  'extra.jackpot.text': 'Some cave-ins pay five times as much.',
  'extra.crackSupports': 'Crack Supports',
  'extra.crackSupports.text': 'Impacts crack the keystones nearby.',
  'extra.echoCharge': 'Echo Charge',
  'extra.echoCharge.text': 'Chains fill the seismograph twice as fast.',
  'extra.fallNumbers': 'Fall Numbers',
  'extra.fallNumbers.text': 'Keystones show how many tiles they hold.',
  'extra.richVeins': 'Rich Veins',
  'extra.richVeins.text': 'Veins grow larger below the dig front.',
  'extra.brightLantern': 'Bright Lantern',
  'extra.brightLantern.text': 'The lantern throws a second, wider light.',
  'extra.luckyCrack': 'Lucky Crack',
  'extra.luckyCrack.text': 'Geodes roll their rarity twice and keep the better.',
  'extra.cleanCut': 'Clean Cut',
  'extra.cleanCut.text': 'Fossils survive falls, blasts and machines as well as the pick.',
  'extra.coolHead': 'Cool Head',
  'extra.coolHead.text': 'An overheated pick cools down twice as fast.',

  // things that happen
  'unlock.toast': 'New in the shop: {0}',
  'unlock.toast.more': 'New in the shop: {0} and {1} more',
  'crit.text': '{0}!',
  'crit.double': '{0}!!',
  'lucky.text': 'x{0} ore!',
  'sale.bonus': 'BONUS TRIP x2',
  'cavein.jackpot': 'JACKPOT x5   +{0}   {1} tiles',
  'overdrive.on': 'OVERDRIVE!',
  'charge.ready': 'Dynamite ready',

  // abilities
  'ability.dynamite': 'Dynamite',
  'ability.dynamite.tip': 'Key 1: throw a stick of dynamite where you point. It hits buried rock too.',
  'ability.dynamite.empty': 'No charge. The next one is ready in {0} s.',
  'ability.free': 'FREE',
  'ability.overdrive': 'Overdrive',
  'ability.overdrive.tip': 'Key 2: the drill works five times as fast for {0} s.',
  'ability.overdrive.wait': 'Overdrive is ready again in {0} s.',
  'ability.overdrive.none': 'Needs the drill rig.',
  'ability.flare.tip': 'Key 3: throw a flare where you point. It burns for 20 s and lights the rock.',
  'ability.pillar.tip': 'Key 4: blow the tile near the pointer that holds up the most rock.',
  'ability.hammer.tip': 'Key 5: a shockwave around the pointer. Every keystone there breaks.',
  'ability.wait': 'Ready again in {0} s.',
  'ability.ready': 'Ready',
  'pillar.none': 'Nothing hangs here',
  'heat.label': 'Heat',
  'heat.over': 'Too hot!',
  'heat.cool': 'Cool enough',
  'heat.tooHot': 'The pick is too hot',
  'hint.heat': 'An overheated pick has to rest. Rock you drop never overheats.',
  'lava.spill': 'Lava!',
  'lava.seep': 'Lava seeps up',
  'arch.fall': 'The arch gives way',
  'lock.broken': 'Rune lock broken: {0} left',
  'lock.last': 'The seal is broken',
  'lock.sealed': 'Sealed: break the rune locks first',
  'slab.phase': 'The Bedrock: {0}',
  'phase.0': 'it grows back',
  'phase.1': 'armored',
  'phase.2': 'only where lit',
  'phase.3': 'venting heat',
  'phase.4': 'sealed with rune locks',
  'deepCore.text': '+1 Plate Core: first {0}-tile cave-in in {1}',
  'finale.title': 'Something beats below',
  'finale.sub': 'The heart of the world is close.',
  'shop.auto': 'AUTO',
  'shop.auto.tip': 'Auto-Buyer: buy the cheapest level in this group by itself. Click to switch it on or off.',
  'mortar.fire': 'Mortar',
  'boss.locks': 'Sealed: break its rune locks ({0} left)',
  'hint.aimOther': 'Click where it should go. Right-click cancels.',
  'cavein.lens': '{0} tiles, magnitude {1}',
  'pillar.holds': 'holds {0}',
  'hint.aim': 'Click where the dynamite should go. Right-click cancels.',

  // crew tab
  'crew.none': 'No machines yet. The drill rig comes at 25 m, moles at 50 m, dynamite at 75 m.',
  'crew.rig': 'Drill rig',
  'crew.rig.at': 'Drilling at {0} m',
  'crew.rig.speed': '{0} damage/s, {1} columns',
  'crew.overdrive': 'Overdrive',
  'crew.overdrive.ready': 'ready, key 2',
  'crew.overdrive.on': 'on, {0} s left',
  'crew.overdrive.wait': 'ready in {0} s',
  'crew.moles': 'Moles',
  'crew.galleries': 'Galleries: {0}',
  'crew.mole.idle': 'resting',
  'crew.mole.gallery': 'cutting at {0} m',
  'crew.mole.plant': 'setting a charge',
  'crew.mole.flee': 'getting clear',
  'crew.mole.wait': 'waiting for the bang',
  'crew.mole.ore': 'digging out ore',
  'crew.mole.gather': 'collecting gems',
  'crew.mole.deliver': 'carrying {0} gems up',
  'crew.mole.daze': 'seeing stars',
  'crew.dynamite': 'Dynamite',
  'crew.charges': '{0} of {1} charges',
  'crew.charge.next': 'next in {0} s',
  'crew.charge.full': 'store is full',
  'crew.free': 'next throw is free',
  'mole.0': 'Digby',
  'mole.1': 'Molly',
  'mole.2': 'Burrows',
  'mole.3': 'Pip',
  'mole.4': 'Clod',
  'mole.5': 'Nibs',
  'mole.6': 'Tunnelda',
  'mole.7': 'Grub',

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
  'journal.work': 'Hands and machines',
  'journal.crits': 'Critical hits',
  'journal.lucky': 'Lucky finds',
  'journal.blasts': 'Blasts',
  'journal.galleries': 'Galleries cut by moles',
  'journal.finds': 'Slabs and finds',
  'journal.slabs': 'Slabs broken',
  'journal.caches': 'Caches opened',
  'journal.geodes': 'Geodes cracked',
  'journal.fossils': 'Fossils found',
  'journal.crystals': 'Crystal clusters broken',
  'journal.cores': 'Plate Cores earned',
  'journal.collection': 'Collection',
  'journal.runes': 'Rune stones read',
  'journal.relics': 'Relic chests opened',
  'journal.arches': 'Arches brought down',
  'journal.set': '{0}: {1} of {2}',

  // ---- Workshop
  'workshop.cores': 'Plate Cores: {0}',
  'workshop.intro': 'Built once, with Plate Cores: from slabs, relics, the best chests and big cave-ins deep down.',
  'workshop.build': 'Build',
  'workshop.built': 'Built',
  'workshop.needs': 'Needs the {0} first.',
  'workshop.tip': '{0} Costs {1} Plate Cores.',
  'workshop.picks': 'Picks',
  'workshop.group.picks': 'Picks',
  'workshop.group.machines': 'Machines',
  'workshop.group.abilities': 'Abilities',
  'workshop.group.comfort': 'Comfort',
  'workshop.intro.more': 'A run does not earn enough for all of them: choose.',
  'blueprint.copperPick.name': 'Copper Pick',
  'blueprint.copperPick.text': 'x3 pick power. Ore gives way twice as fast.',
  'blueprint.ironPick.name': 'Iron Pick',
  'blueprint.ironPick.text': 'x3 pick power. A hit carries on into the tile behind.',
  'blueprint.bonePick.name': 'Bone Pick',
  'blueprint.bonePick.text': 'x3 pick power. Slabs take double from it.',
  'blueprint.crystalPick.name': 'Crystal Pick',
  'blueprint.crystalPick.text': 'x3 pick power. Crits flash and light the rock for 3 s.',
  'blueprint.obsidianPick.name': 'Obsidian Pick',
  'blueprint.obsidianPick.text': 'x3 pick power. Crits hit half again as hard.',
  'blueprint.runePick.name': 'Rune Pick',
  'blueprint.runePick.text': 'x3 pick power. Every 20th hit is a small blast.',
  'blueprint.corePick.name': 'Core Pick',
  'blueprint.corePick.text': 'x3 pick power. Rock you bring down hits twice as hard.',
  'blueprint.built': '{0} built',
  'blueprint.coolantPump.name': 'Coolant Pump',
  'blueprint.coolantPump.short': 'Heat drains twice as fast',
  'blueprint.coolantPump.text': 'Coolant runs through the pick\'s head: heat drains twice as fast.',
  'blueprint.lanternRig.name': 'Lantern Rig',
  'blueprint.lanternRig.short': 'A strong lamp on the cage',
  'blueprint.lanternRig.text': 'The cage carries a big lamp. Its light reaches much further, and the Mirror Plate counts it.',
  'blueprint.oreScanner.name': 'Ore Scanner',
  'blueprint.oreScanner.short': 'See ore through rock',
  'blueprint.oreScanner.text': 'Ore shows through rock you have not reached yet, in its own color.',
  'blueprint.conveyor.name': 'Conveyor',
  'blueprint.conveyor.short': 'Gems and rubble creep to the lift',
  'blueprint.conveyor.text': 'Gems on a floor roll toward the shaft, and now and then a rubble tile near the dig front moves a cell toward it.',
  'blueprint.rubbleChute.name': 'Rubble Chute',
  'blueprint.rubbleChute.short': 'Shaft rubble pours into the cage',
  'blueprint.rubbleChute.text': 'Rubble under and beside the parked cage crumbles straight into it, ore and all.',
  'blueprint.slabBit.name': 'Slab Bit',
  'blueprint.slabBit.short': 'The rig hits slabs x3',
  'blueprint.slabBit.text': 'A bit made for plates: the drill rig hits slabs three times as hard.',
  'blueprint.secondCage.name': 'Second Cage',
  'blueprint.secondCage.short': 'Two cages on one rope',
  'blueprint.secondCage.text': 'A twin on the same rope: as the full cage rides up, the empty one comes down and fills while the first unloads.',
  'blueprint.flare.name': 'Flare',
  'blueprint.flare.short': 'Key 3: a light that burns 20 s',
  'blueprint.flare.text': 'Key 3 throws a flare at the pointer. It drops to the floor and burns for 20 s, a light the Mirror Plate counts. Ready again after 25 s.',
  'blueprint.pillarCharges.name': 'Pillar Charges',
  'blueprint.pillarCharges.short': 'Key 4: blow the prop of a mass',
  'blueprint.pillarCharges.text': 'Key 4 blows the tile near the pointer that holds up the most rock. Ready again after 20 s.',
  'blueprint.autoOverdrive.name': 'Auto-Overdrive',
  'blueprint.autoOverdrive.short': 'Overdrive starts by itself',
  'blueprint.autoOverdrive.text': 'The rig starts Overdrive by itself whenever it is ready.',
  'blueprint.autoMortar.name': 'Auto-Mortar',
  'blueprint.autoMortar.short': 'Dynamite fires at keystones',
  'blueprint.autoMortar.text': 'While the dynamite store is full, a mortar lobs a stick at the keystone near the dig front that holds the most rock.',
  'blueprint.seismicHammer.name': 'Seismic Hammer',
  'blueprint.seismicHammer.short': 'Key 5: drop all hanging rock',
  'blueprint.seismicHammer.text': 'Key 5 sends a shockwave through the rows around the pointer: every exposed tile takes four pick hits, then every keystone there breaks. Ready again after 120 s.',
  'blueprint.seamFinder.name': 'Seam Finder',
  'blueprint.seamFinder.short': 'Seams show through rock',
  'blueprint.seamFinder.text': 'Soft seams show as a faint line in rock you have not reached yet.',
  'blueprint.stressLens.name': 'Stress Lens',
  'blueprint.stressLens.short': 'Exact fall sizes and magnitudes',
  'blueprint.stressLens.text': 'The stress view numbers every keystone, and the pointer tells the magnitude of what it would bring down.',
  'blueprint.sweeperMoles.name': 'Sweeper Moles',
  'blueprint.sweeperMoles.short': 'Moles clear rubble near them',
  'blueprint.sweeperMoles.text': 'Every few seconds each mole pulls apart a rubble tile near it.',
  'blueprint.autoBuyer.name': 'Auto-Buyer',
  'blueprint.autoBuyer.short': 'Buys the cheapest level itself',
  'blueprint.autoBuyer.text': 'Twice a second it buys the cheapest level it can in the shop groups you switch on (AUTO beside a group\'s name).',
  'blueprint.copperPick.short': 'Ore gives way twice as fast',
  'blueprint.ironPick.short': 'Hits carry into the next tile',
  'blueprint.bonePick.short': 'Double damage to slabs',
  'blueprint.crystalPick.short': 'Crits light up the rock',
  'blueprint.obsidianPick.short': 'Crits half again as hard',
  'blueprint.runePick.short': 'Every 20th hit blasts',
  'blueprint.corePick.short': 'Your falls hit twice as hard',
  'journal.page.records': 'Records',
  'journal.page.finds': 'Collection',
  'piece.unknown': 'Not found yet.',

  // ---- slabs
  'slab.hardpan': 'Hardpan',
  'slab.hardpan.rule': 'Falling rock hits it three times as hard.',
  'slab.granite': 'Granite Shelf',
  'slab.granite.rule': 'Grows back unless hit every few seconds.',
  'slab.bone': 'Bone Plate',
  'slab.bone.rule': 'Armored: only falling rock hits in full.',
  'slab.mirror': 'Mirror Plate',
  'slab.mirror.rule': 'Only cracks where lit. Lanterns bounce off.',
  'slab.basalt': 'Basalt Cap',
  'slab.basalt.rule': 'Vents heat into the pick. Lava seeps up as it cracks.',
  'slab.sealed': 'Sealed Floor',
  'slab.sealed.rule': 'Takes nothing until its four rune locks break.',
  'slab.bedrock': 'The Bedrock',
  'slab.bedrock.rule': 'Takes the rule of each slab above, in turn.',
  'slab.met': 'A slab blocks the way down. Break it!',
  'slab.broken': '{0} BROKEN',
  'slab.reward': '+{0}   +{1} Plate Cores',
  'slab.hp': '{0} / {1}',
  'slab.unlit': 'Unlit!',
  'slab.armor': 'Armored',
  'hud.cores.tip': 'Plate Cores: the Workshop builds with them. Slabs drop them.',

  // ---- finds
  'rarity.common': 'Common',
  'rarity.rare': 'Rare',
  'rarity.epic': 'Epic',
  'rarity.legendary': 'Legendary',
  'find.cache': '{0} cache',
  'find.geode': '{0} geode',
  'find.cores': '+{0} Plate Cores',
  'find.core': '+1 Plate Core',
  'find.gems': '{0} gems',
  'find.fossil': 'Fossil found: {0}',
  'find.fossil.set': '{0}, {1} of {2}',
  'find.duplicate': 'A second {0}: sold for {1}',
  'find.dust': 'The fossil crumbled',
  'find.crystal': 'Crystal cluster',
  'set.lostTablets': 'Lost Tablets',
  'set.royalRegalia': 'Royal Regalia',
  'piece.sunTablet': 'Sun Tablet',
  'piece.sunTablet.text': 'The first page of a law nobody remembers.',
  'piece.moonTablet': 'Moon Tablet',
  'piece.moonTablet.text': 'Half of it is missing. The half with the answer.',
  'piece.starTablet': 'Star Tablet',
  'piece.starTablet.text': 'A map of a sky that looked different then.',
  'piece.riverTablet': 'River Tablet',
  'piece.riverTablet.text': 'Two rivers, carved by someone who missed them.',
  'piece.kingTablet': 'King\'s Tablet',
  'piece.kingTablet.text': 'A king\'s name, scratched out by the next king.',
  'piece.crown': 'Crown',
  'piece.crown.text': 'Heavy enough to explain the ruins.',
  'piece.scepter': 'Jade Scepter',
  'piece.scepter.text': 'It still points at whoever holds it.',
  'piece.signet': 'Signet Ring',
  'piece.signet.text': 'It sealed the floor below. Probably.',
  'piece.chalice': 'Chalice',
  'piece.chalice.text': 'Something red dried in it long ago.',
  'piece.mask': 'Gold Mask',
  'piece.mask.text': 'A king who did not want to be forgotten.',
  'find.rune': 'Tablet found: {0}',
  'find.relic': 'Relic found: {0}',
  'set.seaFloor': 'Sea Floor',
  'set.thunderLizard': 'Thunder Lizard',
  'piece.ammonite': 'Ammonite',
  'piece.ammonite.text': 'A coiled shell from a sea that dried up long ago.',
  'piece.trilobite': 'Trilobite',
  'piece.trilobite.text': 'It crawled the sea floor before there were fish.',
  'piece.crinoid': 'Sea Lily',
  'piece.crinoid.text': 'Not a plant at all: an animal on a stalk.',
  'piece.sharkTooth': 'Shark Tooth',
  'piece.sharkTooth.text': 'Sharks lose thousands of these. This one stayed.',
  'piece.skull': 'Lizard Skull',
  'piece.skull.text': 'Too many teeth for a lizard, too big for a bird.',
  'piece.claw': 'Hooked Claw',
  'piece.claw.text': 'The thunder lizard kept it sharp.',
  'piece.vertebra': 'Vertebra',
  'piece.vertebra.text': 'One of more than two hundred.',
  'piece.rib': 'Rib',
  'piece.rib.text': 'As long as a miner is tall.',
  'piece.femur': 'Thigh Bone',
  'piece.femur.text': 'It carried an animal the size of a house.',
  'piece.egg': 'Stone Egg',
  'piece.egg.text': 'It never hatched. Something is still inside.',

  // ---- biomes reached
  'biome.topsoil.text': 'Soft ground, and whatever people buried in it.',
  'biome.stone.text': 'The ground turns to stone. Look for geodes.',
  'biome.fossil.text': 'Old seas and older bones. The rock here is brittle.',
  'biome.crystal.text': 'No daylight reaches this far. Bring your own light.',
  'biome.magma.text': 'The pick heats up here. Rock you drop does not.',
  'biome.ruins.text': 'Someone built here. Their arches still hold.',
  'biome.core.text': 'The rock grows back. Something beats below.',
  'biome.depth': '{0} m',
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

/** A fraction as a percentage with at most one decimal: 0.05 -> "5%", 0.065 -> "6.5%". */
function percent(v: number): string {
  const p = Math.round(v * 1000) / 10;
  return `${Number.isInteger(p) ? p : p.toFixed(1)}%`;
}

/** A factor with up to two decimals: 1.25 -> "1.25", 1.5 -> "1.5", 2 -> "2". */
function factor(v: number): string {
  return v.toFixed(2).replace(/\.?0+$/, '');
}

/** What a line does at a level, in words: "1.2 damage", "x1.25 value". */
export function upgradeEffect(id: UpgradeId, level: number): string {
  const v = upgradeDef(id).stat(level);
  const key = (suffix = ''): string => `upgrade.${id}.effect${suffix}`;
  switch (id) {
    case 'pickPower':
    case 'collapsePower':
    case 'claws':
      return lookup(key(), formatNumber(v));
    case 'drillPower':
    case 'powder':
      return level <= 0 ? lookup(key('0')) : lookup(key(), formatNumber(v));
    case 'reach':
    case 'aftershock':
      return level <= 0 ? lookup(key('0')) : lookup(key(), v.toFixed(1));
    case 'stressSense':
    case 'sacks':
      return level <= 0 ? lookup(key('0')) : lookup(key(), v);
    case 'headcount':
    case 'stockpile':
      return v === 0 ? lookup(key('0')) : v === 1 ? lookup(key('1')) : lookup(key(), v);
    case 'cageSize':
    case 'bitWidth':
    case 'geodeCracker':
      return lookup(key(), v);
    case 'critChance':
    case 'splinter':
    case 'luck':
    case 'nightShift':
      return lookup(key(), percent(v));
    case 'nose':
      return level <= 0 ? lookup(key('0')) : lookup(key(), percent(v));
    case 'looseGround':
    case 'dividend':
      return lookup(key(), Math.round(v * 100));
    case 'quickHands':
      return lookup(key(), (LIFT_IDLE_SECONDS * v).toFixed(1));
    case 'lanternOil':
      return lookup(key(), Math.round((v / lanternRadius(0) - 1) * 100));
    case 'critDamage':
    case 'market':
    case 'shapedCharge':
    case 'fossilBrush':
    case 'heatShield':
    case 'fieldNotes':
    case 'contractBoard':
    case 'valueTopsoil':
    case 'valueStone':
    case 'valueFossil':
    case 'valueCrystal':
    case 'valueMagma':
    case 'valueRuins':
    case 'valueCore':
      return lookup(key(), factor(v));
    case 'fuseFactory':
      return lookup(key(), v.toFixed(1));
    default:
      return lookup(key(), v.toFixed(1));
  }
}

export function groupName(group: UpgradeGroup): string {
  return lookup(`group.${group}`);
}

export function extraName(extra: ExtraId): string {
  return lookup(`extra.${extra}`);
}

export function extraText(extra: ExtraId): string {
  return lookup(`extra.${extra}.text`);
}

export function blueprintName(id: string): string {
  return lookup(`blueprint.${id}.name`);
}

export function blueprintShort(id: string): string {
  return lookup(`blueprint.${id}.short`);
}

export function blueprintText(id: string): string {
  return lookup(`blueprint.${id}.text`);
}

export function slabName(id: string): string {
  return lookup(`slab.${id}`);
}

export function slabRule(id: string): string {
  return lookup(`slab.${id}.rule`);
}

export function pieceName(id: string): string {
  return lookup(`piece.${id}`);
}

export function pieceText(id: string): string {
  return lookup(`piece.${id}.text`);
}

/** What The Bedrock does in a phase, in a few words. */
export function phaseName(phase: number): string {
  return lookup(`phase.${phase}`);
}

export function setName(id: string): string {
  return lookup(`set.${id}`);
}

export function rarityName(r: number): string {
  return lookup(`rarity.${['common', 'rare', 'epic', 'legendary'][r] ?? 'common'}`);
}

export function biomeText(id: string): string {
  return lookup(`biome.${id}.text`);
}

export function moleName(index: number): string {
  return lookup(`mole.${index % 8}`);
}

/** What the player has to do to open a locked shop line. */
export function unlockText(u: Unlock): string {
  if (u.kind === 'firstSale') return t('unlock.firstSale');
  if (u.kind === 'depth') return t('unlock.depth', u.meters);
  if (u.kind === 'caveIn') return t('unlock.caveIn');
  if (u.kind === 'line') return t('unlock.line', upgradeName(u.id), u.level);
  return '';
}
