/**
 * /fx - the effects lab. The real game view over a prepared cave, plus a
 * panel with a button for every effect that exists so far and switches for
 * the two open style choices. Use it to judge effects at each quality level
 * (docs/RENDERING.md, sections 6 and 9).
 */
import { Mat, type MatId } from '../art/materials';
import { COLORS, RAMPS, RARITY_COLORS, rgb01 } from '../art/ramps';
import { boot } from '../app/boot';
import { TILE } from '../config';
import { BIOMES } from '../game/biomes';
import { ORES } from '../game/ores';
import { BLUEPRINTS } from '../game/workshop';
import { QUALITY_ORDER } from '../render/quality';
import { GOLDEN_SECONDS } from '../game/balance';
import {
  biomeName,
  biomeText,
  blueprintName,
  blueprintText,
  buffName,
  buffText,
  perkEffect,
  perkName,
  phaseName,
  pieceName,
  rarityName,
  setBonus,
  setName,
  slabName,
  slabRule,
  t,
} from '../ui/strings';

export function mountFxLab(root: HTMLElement): void {
  const game = boot(root, { persist: false });
  if (!game) return;
  document.title = 'BEDROCK Breakers - effects lab';

  // a cave in the Stone biome with a gallery and a pit, so light has corners to turn (the Hardpan is out of the way)
  const world = game.world;
  game.sim.slabs.breakSlab(0);
  const mid = Math.floor(world.cols / 2);
  const top = 108;
  for (let r = 0; r < top + 12; r++) {
    const half = r < top ? 1 : 5;
    for (let c = mid - half; c <= mid + half; c++) world.damage(c, r, Infinity);
  }
  for (let c = 3; c < world.cols - 3; c++) for (let r = top + 3; r < top + 6; r++) world.damage(c, r, Infinity);
  for (let c = mid - 8; c < mid - 5; c++) for (let r = top + 6; r < top + 11; r++) world.damage(c, r, Infinity);
  game.refresh();

  const panel = document.createElement('div');
  panel.className = 'lab';
  root.appendChild(panel);

  /** Effects go off where the pointer last was, or in the middle of the cave. */
  const at = (): [number, number] => {
    if (game.hover) return [game.input.x + game.camX, game.input.y + game.camera.y];
    return [mid * TILE + 8, (top + 6) * TILE];
  };
  const section = (title: string): HTMLElement => {
    const h = document.createElement('h3');
    h.textContent = title;
    const box = document.createElement('div');
    panel.append(h, box);
    return box;
  };
  const button = (box: HTMLElement, label: string, run: () => void): HTMLButtonElement => {
    const b = document.createElement('button');
    b.textContent = label;
    b.addEventListener('click', () => {
      game.audio.unlock();
      run();
    });
    box.appendChild(b);
    return b;
  };

  const fx = section('Effects (at the pointer)');
  button(fx, 'Pick hit', () => game.fx.hit(...at(), Mat.Rock));
  button(fx, 'Tile breaks', () => {
    game.fx.breakTile(...at(), Mat.Rock);
    game.audio.crumble(1);
  });
  button(fx, 'Soil breaks', () => {
    game.fx.breakTile(...at(), Mat.Soil);
    game.audio.crumble(0.15);
  });
  button(fx, 'Blast', () => {
    game.fx.blast(...at(), 0.7);
    game.audio.boom();
  });
  button(fx, 'Big blast + hit-stop', () => {
    game.loop?.hitStop(0.09);
    game.fx.blast(...at(), 1.4);
    game.audio.boom();
  });
  button(fx, 'Dust cloud', () => {
    const [x, y] = at();
    game.fx.dust.splat(x, y, 80, 1.2, 60, 0, -10);
  });
  button(fx, 'Shake', () => game.fx.shake(0.8));
  button(fx, 'Flash', () => {
    game.fx.flash = 0.6;
  });
  button(fx, 'Ten breaks in a row', () => {
    const [x, y] = at();
    for (let i = 0; i < 10; i++) setTimeout(() => game.fx.breakTile(x + (i - 5) * 14, y, Mat.Rock), i * 70);
  });

  const loot = section('Ore, lift and money');
  let streak = 0;
  for (const ore of ORES.slice(1)) {
    button(loot, `${ore.key}: burst + gems`, () => {
      const [x, y] = at();
      game.fx.oreBurst(x, y, ore.light, ore.rare ? 1 : 0.3);
      game.audio.crumble(0.5);
      for (let i = 0; i < 4; i++) game.sim.gems.spawn(x, y, (Math.random() - 0.5) * 150, -70 - Math.random() * 120, ore.id, 1, i % 2);
    });
  }
  button(loot, 'Gem lands in the cage', () => {
    const lift = game.sim.lift;
    game.fx.catch(lift.centerX, lift.y - 9, ORES[2].light);
    game.audio.pickup(streak++ % 12);
  });
  button(loot, 'Sale: coin fountain', () => {
    game.fx.coins(...at(), 5000);
    game.audio.sale();
    game.floaters.add('+$5.0K', ...at(), undefined, true, true);
  });
  button(loot, 'Depth flag banner', () => {
    game.floaters.showBanner('125 m', 'Depth flag reached   +$267');
    game.audio.flag();
  });
  button(loot, 'Pick swing', () => {
    game.sim.sinceSwing = 0;
  });
  button(loot, 'Buy / denied sounds', () => {
    game.audio.buy();
    setTimeout(() => game.audio.deny(), 500);
  });

  // cave-ins: the lab's gallery leaves the rock above it standing on the strips along both walls
  const gravity = section('Cave-ins');
  const cutPillar = (cols: number[]): void => {
    for (const c of cols) for (let r = top + 3; r < top + 6; r++) world.damage(c, r, Infinity);
  };
  button(gravity, 'Drop the left roof (3 rows)', () => cutPillar([0, 1, 2]));
  button(gravity, 'Drop the right roof', () => cutPillar([world.cols - 1, world.cols - 2, world.cols - 3]));
  button(gravity, 'Drop both: a chain', () => {
    cutPillar([0, 1, 2]);
    setTimeout(() => cutPillar([world.cols - 1, world.cols - 2, world.cols - 3]), 900);
  });
  button(gravity, 'Crumble (a few tiles)', () => {
    // cut a small ledge loose just above the gallery
    const c = mid - 7;
    for (let r = top; r < top + 3; r++) world.damage(c - 1, r, Infinity);
    for (let k = 0; k < 3; k++) world.damage(c + k, top - 1, Infinity);
    for (let r = top; r < top + 3; r++) world.damage(c + 2, r, Infinity);
  });
  button(gravity, 'Quake', () => game.sim.startQuake());
  button(gravity, 'Fill the seismograph to 95 %', () => {
    game.sim.seismo = 0.95;
  });
  button(gravity, 'Rumble, crash, chain sounds', () => {
    game.audio.rumble(0.7);
    setTimeout(() => game.audio.crash(0.8), 600);
    setTimeout(() => game.audio.chain(2), 1500);
  });
  button(gravity, 'New cave (rebuild)', () => window.location.reload());

  // machines, abilities and the new hits: the real systems where there is one, the bare effect where not
  const machines = section('Machines and abilities');
  const own = (levels: Partial<Record<'drillPower' | 'headcount' | 'powder' | 'stockpile', number>>): void => {
    Object.assign(game.sim.levels, levels);
    game.sim.recompute();
  };
  button(machines, 'Crit', () => {
    const [x, y] = at();
    game.fx.crit(x, y, false);
    game.audio.crit(false);
    game.floaters.add('84!', x, y - 10, undefined, true);
  });
  button(machines, 'Double crit + hit-stop', () => {
    const [x, y] = at();
    game.fx.crit(x, y, true);
    game.audio.crit(true);
    game.floaters.add('1.2K!!', x, y - 10, undefined, true, true);
    game.loop?.hitStop(0.06);
  });
  button(machines, 'Spark Strike', () => {
    const [x, y] = at();
    game.fx.sparkJump(x, y, x + 30, y - 18);
    game.audio.splinter();
  });
  button(machines, 'Splinter', () => {
    game.fx.splinter(...at(), Mat.Rock);
    game.audio.splinter();
  });
  button(machines, 'Lucky find', () => {
    const [x, y] = at();
    game.fx.lucky(x, y);
    game.audio.lucky();
    game.floaters.add('x2 ore!', x, y - 12, undefined, true);
  });
  button(machines, 'Install the drill rig', () => own({ drillPower: Math.max(5, game.sim.levels.drillPower) }));
  button(machines, 'Overdrive', () => {
    own({ drillPower: Math.max(5, game.sim.levels.drillPower) });
    game.sim.drill.cooldown = 0;
    game.requestOverdrive();
  });
  button(machines, 'Hire two moles', () => own({ headcount: Math.min(8, game.sim.levels.headcount + 2) }));
  button(machines, 'Dynamite at the pointer', () => {
    own({ powder: Math.max(1, game.sim.levels.powder), stockpile: 4 });
    const [x, y] = at();
    const b = game.sim.blast;
    game.sim.explosives.charges = b.maxCharges;
    if (game.sim.explosives.throw(game.world, x, y, b.radius, b.damage)) {
      game.audio.whoosh();
      game.audio.hiss(1.2);
    }
  });
  button(machines, 'Mole charge pops', () => {
    game.fx.pop(...at());
    game.audio.pop();
  });
  button(machines, 'Deep Magnet beam', () => {
    const lift = game.sim.lift;
    game.fx.magnetBeam(lift.centerX, lift.y - 10, ...at());
    game.audio.zap();
  });
  button(machines, 'Milestone banner', () => {
    game.floaters.showBanner('Spark Strike', 'Every hit throws a spark at a tile nearby.');
    game.audio.milestone();
  });
  button(machines, 'Shop toast', () => {
    game.ui.toast('New in the shop: Drill Power', 'drill');
    game.audio.chime();
  });

  // milestone 5: the bare effects and sounds of slabs, finds, the Workshop and the biomes
  const slabs = section('Slabs, finds and biomes');
  const plates: [string, MatId][] = [
    ['Hardpan', Mat.Hardpan],
    ['Granite', Mat.Granite],
    ['Bone', Mat.Bone],
    ['Mirror', Mat.Mirror],
  ];
  for (const [name, mat] of plates) {
    button(slabs, `${name}: pick hit`, () => {
      game.fx.slabHit(...at(), mat, false);
      game.audio.slabHit(false);
    });
  }
  button(slabs, 'Slab hit by falling rock', () => {
    const [x, y] = at();
    game.fx.slabHit(x, y, Mat.Granite, true);
    game.audio.slabHit(true);
    game.floaters.add('3.1K', x, y - 12, undefined, true, true);
  });
  button(slabs, 'Armored (Bone Plate)', () => {
    const [x, y] = at();
    game.fx.slabHit(x, y, Mat.Bone, false);
    game.fx.deflect(x, y, false);
    game.audio.deflect(false);
    game.floaters.add(t('slab.armor'), x, y - 24, undefined, true);
  });
  button(slabs, 'Unlit (Mirror Plate)', () => {
    const [x, y] = at();
    game.fx.deflect(x, y, true);
    game.audio.deflect(true);
    game.floaters.add(t('slab.unlit'), x, y - 24, undefined, true);
  });
  button(slabs, 'Granite regrows', () => {
    const [x, y] = at();
    for (let i = 0; i < 8; i++) setTimeout(() => game.fx.regrow(x + (Math.random() - 0.5) * 120, y), i * 60);
  });
  button(slabs, 'Mirror glints', () => {
    const [x, y] = at();
    for (let i = 0; i < 16; i++) setTimeout(() => game.fx.glint(Math.round(x + (Math.random() - 0.5) * 90), Math.round(y + Math.random() * 30)), i * 40);
  });
  button(slabs, 'A slab is met', () => {
    game.floaters.showBanner(slabName('granite'), t('slab.met'), BIOMES[1].color, 3.4);
    game.audio.slabMet();
    game.fx.shake(0.4);
  });
  button(slabs, 'A slab breaks', () => {
    const [x, y] = at();
    game.fx.slabBreak(x - 80, x + 80, y, Mat.Granite);
    game.fx.coins(x, y - 8, 90000);
    game.fx.cores(x, y, 3);
    game.audio.slabBreak();
    game.floaters.shout(t('slab.broken', slabName('granite').toUpperCase()), t('slab.reward', '$93.6K', 3));
    game.loop?.hitStop(0.15);
  });
  for (let r = 0; r < 4; r++) {
    button(slabs, `${rarityName(r)} chest`, () => {
      const [x, y] = at();
      game.fx.chest(x, y, r);
      game.fx.coins(x, y - 6, 500 * (r + 1));
      game.audio.chest(r);
      game.floaters.add(t('find.cache', rarityName(r)), x, y - 24, RARITY_COLORS[r], true, r >= 2);
    });
  }
  for (let r = 0; r < 4; r++) {
    button(slabs, `${rarityName(r)} geode`, () => {
      const [x, y] = at();
      game.fx.geode(x, y, r);
      game.audio.geode(r);
      game.floaters.add(t('find.geode', rarityName(r)), x, y - 18, RARITY_COLORS[r], true, r >= 2);
      for (let i = 0; i < 6; i++) game.sim.gems.spawn(x, y, (Math.random() - 0.5) * 150, -70 - Math.random() * 120, ORES[4].id, 1, i % 2);
    });
  }
  button(slabs, 'Fossil found', () => {
    game.fx.fossil(...at());
    game.audio.fossil(true);
    game.floaters.showBanner(t('find.fossil', pieceName('trilobite')), t('find.fossil.set', setName('seaFloor'), 2, 4), RAMPS.bone[4]);
  });
  button(slabs, 'Fossil crumbles', () => {
    const [x, y] = at();
    game.audio.fossil(false);
    game.floaters.add(t('find.dust'), x, y - 12, undefined, true);
  });
  button(slabs, 'Crystal cluster: cyan', () => {
    game.fx.crystalBreak(...at(), false);
    game.audio.crystal();
  });
  button(slabs, 'Crystal cluster: magenta', () => {
    game.fx.crystalBreak(...at(), true);
    game.audio.crystal();
  });
  button(slabs, 'Plate Cores', () => {
    game.fx.cores(...at(), 3);
    game.audio.cores();
  });
  button(slabs, 'Crystal Pick flash', () => {
    const [r, g, b] = rgb01(RAMPS.crystalCyan[4]);
    game.fx.crit(...at(), false);
    game.fx.lamp(...at(), 72, r, g, b, 1.3, 3);
    game.audio.crit(false);
  });
  button(slabs, 'Next pick tier', () => {
    const next = BLUEPRINTS.find((bp) => !game.sim.blueprints.has(bp.id));
    if (!next) return;
    game.sim.blueprints.add(next.id);
    game.sim.recompute();
    game.audio.anvil();
    game.floaters.showBanner(t('blueprint.built', blueprintName(next.id)), blueprintText(next.id));
  });
  button(slabs, 'Wooden pick again', () => {
    game.sim.blueprints.clear();
    game.sim.recompute();
  });
  for (let b = 0; b < BIOMES.length; b++) {
    button(slabs, `Biome banner: ${biomeName(BIOMES[b].id)}`, () => {
      game.floaters.showBanner(biomeName(BIOMES[b].id), `${t('biome.depth', b * 100)}   ${biomeText(BIOMES[b].id)}`, BIOMES[b].color, 3.8);
      game.audio.sting(b);
    });
  }

  const deep = section('Magma, Ruins, Core and the Workshop');
  const cell = (): [number, number] => {
    const [x, y] = at();
    return [Math.floor(x / TILE), Math.floor(y / TILE)];
  };
  button(deep, 'A lava pocket bursts', () => {
    const [c, r] = cell();
    game.sim.lava.pour(c, r, 3);
    game.fx.lavaSpill(...at(), false);
    game.audio.lava();
    game.floaters.add(t('lava.spill'), at()[0], at()[1] - 14, RAMPS.lava[5], true);
  });
  button(deep, 'Lava seeps up (Basalt Cap)', () => {
    game.fx.lavaSpill(...at(), true);
    game.audio.lava();
  });
  button(deep, 'Steam', () => {
    game.fx.steam(...at(), 1);
    game.audio.steam(1);
  });
  button(deep, 'The pick overheats', () => {
    game.sim.heat.add(2);
    game.fx.overheat(...at());
    game.audio.overheat();
    game.floaters.add(t('heat.over'), at()[0], at()[1] - 16, COLORS.bad, true, true);
  });
  button(deep, 'An arch gives way', () => {
    game.fx.archFall(...at(), 20);
    game.audio.arch();
    game.floaters.add(t('arch.fall'), at()[0], at()[1] - 14, COLORS.gold, true, true);
  });
  button(deep, 'Rune stone', () => {
    game.fx.rune(...at());
    game.audio.rune();
    game.floaters.showBanner(t('find.rune', pieceName('starTablet')), t('find.fossil.set', setName('lostTablets'), 3, 5), RAMPS.rune[4]);
  });
  button(deep, 'Relic chest', () => {
    game.fx.chest(...at(), 3);
    game.fx.cores(...at(), 1);
    game.audio.relic();
    game.floaters.showBanner(t('find.relic', pieceName('crown')), t('find.fossil.set', setName('royalRegalia'), 1, 5), COLORS.gold);
  });
  button(deep, 'A rune lock breaks', () => {
    game.fx.lockBreak(...at(), false);
    game.audio.lockBreak(false);
    game.floaters.add(t('lock.broken', 2), at()[0], at()[1] - 16, RAMPS.rune[4], true, true);
  });
  button(deep, 'The last rune lock', () => {
    game.fx.lockBreak(...at(), true);
    game.audio.lockBreak(true);
    game.floaters.shout(t('lock.last').toUpperCase(), slabName('sealed'), RAMPS.rune[4]);
  });
  button(deep, 'The Bedrock changes its rule', () => {
    game.fx.phase(...at());
    game.audio.phase();
    game.floaters.showBanner(t('slab.phase', phaseName(1)), slabRule('bone'), BIOMES[6].color, 2.6);
  });
  button(deep, 'Core rock grows back', () => {
    game.fx.coreGrow(...at());
    game.audio.regrow();
  });
  button(deep, 'Heartbeat', () => {
    game.audio.heartbeat(1);
    game.fx.ripple(...at(), 300, 1.6);
  });
  button(deep, 'Plate Core from a deep cave-in', () => {
    game.fx.cores(...at(), 1);
    game.audio.cores();
    game.floaters.add(t('deepCore.text', 60, biomeName('magma')), at()[0], at()[1] - 30, RAMPS.plateCore[4], true, true);
  });
  button(deep, 'Flare', () => {
    const [x, y] = at();
    game.sim.flares.push({ x, y, prevY: y, vy: 0, ticks: 20 * 60 });
    game.fx.flareLit(x, y);
    game.audio.flare();
  });
  button(deep, 'Pillar charge', () => {
    game.fx.pillar(...at());
    game.audio.pillar();
    game.loop?.hitStop(0.04);
  });
  button(deep, 'Seismic Hammer', () => {
    game.fx.hammer(...at());
    game.audio.hammer();
    game.loop?.hitStop(0.1);
  });
  button(deep, 'Every Workshop blueprint', () => {
    for (const bp of BLUEPRINTS) game.sim.blueprints.add(bp.id);
    game.sim.cores += 10;
    game.sim.recompute();
    game.audio.anvil();
  });

  const meta = section('Levels, museum, contracts and events');
  button(meta, 'Level up (the perk cards follow)', () => {
    const pk = game.sim.perks;
    pk.level++;
    pk.offers.push(pk.deal(Math.random, () => true));
    game.fx.levelUp(...at());
    game.audio.levelUp();
    game.floaters.add(t('level.up', pk.level), at()[0], at()[1] - 22, COLORS.gold, true, true);
    setTimeout(() => game.ui.openPerks(), 600);
  });
  button(meta, 'A legendary perk is taken', () => {
    game.audio.perk(3);
    game.floaters.showBanner(perkName('bonanza'), perkEffect('bonanza', 5), RARITY_COLORS[3], 2.2);
  });
  button(meta, 'Museum piece', () => {
    game.fx.piece(...at());
    game.audio.piece();
    game.floaters.showBanner(t('find.piece', pieceName('pocketWatch')), t('find.fossil.set', setName('topsoilOddities'), 2, 4), COLORS.gold);
  });
  button(meta, 'A museum set is whole', () => {
    game.fx.setComplete(...at());
    game.audio.setComplete();
    game.floaters.showBanner(t('museum.setDone'), `${setName('fireGlass')}: ${setBonus('fireGlass')}`, COLORS.gold, 3.6);
    game.loop?.hitStop(0.08);
  });
  button(meta, 'A contract pays', () => {
    game.audio.contractDone();
    game.ui.contractPaid(0, t('contract.hud.done', '$12.4K'));
    game.fx.coins(...at(), 12400);
  });
  button(meta, 'Buff starts / ends', () => {
    game.audio.buff(true);
    game.floaters.showBanner(buffName('goldRush').toUpperCase(), t('buff.banner', buffText('goldRush'), 60), COLORS.gold, 2.4);
    setTimeout(() => game.audio.buff(false), 1800);
  });
  button(meta, 'Achievement', () => {
    game.ui.achievement('caveIn100');
    game.audio.achievement();
  });
  button(meta, 'Golden vein here', () => {
    const [c, r] = cell();
    const ev = game.sim.randomEvents;
    const w = game.sim.world;
    for (let k = -3; k <= 3; k++) if (w.isSolid(c + k, r + (k & 1))) ev.golden.add((r + (k & 1)) * w.cols + c + k);
    ev.active = 'goldenVein';
    ev.ticks = GOLDEN_SECONDS * 60;
    game.audio.event('goldenVein');
    game.floaters.showBanner(t('event.goldenVein'), t('event.goldenVein.sub', GOLDEN_SECONDS), COLORS.gold, 3.2);
  });
  button(meta, 'A golden tile breaks', () => {
    game.fx.goldenHit(...at(), 25000);
    game.audio.goldenHit();
    game.floaters.add(t('event.golden.hit', '$25.0K'), at()[0], at()[1] - 16, COLORS.gold, true, true);
  });
  button(meta, 'Gem rain', () => {
    const ev = game.sim.randomEvents;
    ev.active = 'gemRain';
    ev.ticks = 10 * 60;
    game.audio.event('gemRain');
    game.floaters.showBanner(t('event.gemRain'), t('event.gemRain.sub'), COLORS.cyan, 2.8);
  });
  button(meta, 'Lost cart on the floor under the pointer', () => {
    const [c, r0] = cell();
    const w = game.sim.world;
    let r = r0;
    while (r < w.rows - 1 && !w.isSolid(c, r + 1)) r++;
    const x = c * TILE + 8;
    game.sim.randomEvents.cart = { x, prevX: x, y: (r + 1) * TILE, dir: 1, endX: x + 6 * TILE };
    game.audio.event('lostCart');
    game.floaters.showBanner(t('event.lostCart'), t('event.lostCart.sub'), COLORS.gold, 2.8);
  });
  button(meta, 'The cart is caught', () => {
    game.fx.cartHit(...at());
    game.fx.chest(...at(), 1);
    game.audio.cartHit();
    game.audio.chest(1);
    game.floaters.add(t('event.cartHit'), at()[0], at()[1] - 30, COLORS.gold, true, true);
  });
  button(meta, 'Tremor', () => {
    const [x, y] = at();
    game.fx.tremorShake(x - 150, x + 150, y - 100, y + 100);
    game.audio.event('tremor');
    game.floaters.showBanner(t('event.tremor'), t('event.tremor.sub'), COLORS.bad, 2.6);
  });

  const shift = section('The Heart, the Tectonic Shift and coming back');
  button(shift, 'A blow on the Heart (pick / falling rock)', () => {
    game.fx.heartHit(...at(), false);
    game.audio.heartHit(false);
    setTimeout(() => {
      game.fx.heartHit(...at(), true);
      game.audio.heartHit(true);
    }, 400);
  });
  button(shift, "The Heart's chamber opens", () => {
    game.audio.heartMet();
    game.floaters.showBanner(t('heart.met.title'), t('heart.met.sub'), RAMPS.heart[5], 4);
  });
  button(shift, 'The Heart breaks', () => {
    game.fx.heartBreak(...at());
    game.audio.heartBreak();
    game.floaters.showBanner(t('heart.break.title'), t('heart.break.sub'), RAMPS.heart[5], 5);
    game.loop?.hitStop(0.3);
  });
  button(shift, 'The credits', () => {
    game.credits = 0;
    game.audio.credits();
  });
  button(shift, 'A slab fragment (Plate Tectonics)', () => {
    game.fx.fragment(...at());
    game.audio.cores();
    game.floaters.add(t('fragment.text'), at()[0], at()[1] - 30, RAMPS.plateCore[4], true, true);
  });
  button(shift, 'A node of the tree / a keystone', () => {
    game.audio.node(false);
    setTimeout(() => game.audio.node(true), 500);
  });
  button(shift, 'The ground heaves, the Shift', () => {
    const [x, y] = at();
    game.audio.shiftRumble();
    let k = 0;
    const heave = setInterval(() => {
      k += 1 / 24;
      game.fx.shiftHeave(x - 180, x + 180, y - 120, y + 120, Math.min(1, k));
      if (k >= 1) {
        clearInterval(heave);
        game.fx.shiftFlash(x, y);
        game.audio.card();
        game.audio.shift();
      }
    }, 66);
  });
  button(shift, 'Welcome back', () => {
    game.welcome = { seconds: 3 * 3600 + 720, paidSeconds: 3 * 3600 + 720, cash: 1.234e9, efficiency: 0.62 };
  });

  const quality = section('Quality');
  for (const q of QUALITY_ORDER) button(quality, q, () => game.setQuality(q));
  button(quality, 'auto', () => game.setQuality('auto'));

  const style = section('Style choices');
  button(style, 'Light: smooth', () => game.setBanded(false));
  button(style, 'Light: banded', () => game.setBanded(true));
  button(style, 'Glow: pixel grid', () => game.setSoftGlow(false));
  button(style, 'Glow: soft', () => game.setSoftGlow(true));

  const info = document.createElement('p');
  panel.appendChild(info);
  setInterval(() => {
    info.textContent =
      `${game.frameMs.toFixed(1)} ms per frame - quality ${game.frame.quality.name} - ` +
      `light ${game.settings.banded ? 'banded' : 'smooth'} - glow ${game.settings.softGlow ? 'soft' : 'pixel grid'} - hold Shift over the cave for the stress view - F3 overlay, F4 render targets`;
  }, 400);
}
