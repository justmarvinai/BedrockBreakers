/**
 * /fx - the effects lab. The real game view over a prepared cave, plus a
 * panel with a button for every effect that exists so far and switches for
 * the two open style choices. Use it to judge effects at each quality level
 * (docs/RENDERING.md, sections 6 and 9).
 */
import { Mat, type MatId } from '../art/materials';
import { RAMPS, RARITY_COLORS, rgb01 } from '../art/ramps';
import { boot } from '../app/boot';
import { TILE } from '../config';
import { BIOMES } from '../game/biomes';
import { ORES } from '../game/ores';
import { BLUEPRINTS } from '../game/workshop';
import { QUALITY_ORDER } from '../render/quality';
import { biomeName, biomeText, blueprintName, blueprintText, fossilName, rarityName, setName, slabName, t } from '../ui/strings';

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
    game.floaters.showBanner(t('find.fossil', fossilName('trilobite')), t('find.fossil.set', setName('seaFloor'), 2, 4), RAMPS.bone[4]);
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
  for (let b = 0; b < 4; b++) {
    button(slabs, `Biome banner: ${biomeName(BIOMES[b].id)}`, () => {
      game.floaters.showBanner(biomeName(BIOMES[b].id), `${t('biome.depth', b * 100)}   ${biomeText(BIOMES[b].id)}`, BIOMES[b].color, 3.8);
      game.audio.sting(b);
    });
  }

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
