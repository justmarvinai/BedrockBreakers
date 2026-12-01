/**
 * Procedural terrain materials.
 *
 * A material is a pure function of a *world* pixel: it returns a color from
 * its ramp, a height (which becomes the normal map) and an emissive amount.
 * Sampling in world space is what makes rock read as one continuous mass
 * instead of a grid of identical squares.
 */
import { bayer, cell, clamp01, fbm, rnd, smoothstep, vnoise, worley } from './noise';
import { RAMPS, type Color, type Ramp } from './ramps';
import { ABYSS_TOP, TILE } from '../config';

export const Mat = {
  Soil: 0,
  Rock: 1,
  Rubble: 2,
  SoilRubble: 3,
  Sand: 4,
  Shale: 5,
  Sandstone: 6,
  Indigo: 7,
  SandstoneRubble: 8,
  IndigoRubble: 9,
  Hardpan: 10,
  Granite: 11,
  Bone: 12,
  Mirror: 13,
  Basalt: 14,
  Magma: 15,
  MagmaRubble: 16,
  Slag: 17,
  Ruin: 18,
  RuinRubble: 19,
  Masonry: 20,
  Core: 21,
  CoreRubble: 22,
  Bedrock: 23,
  Sealed: 24,
  LavaCrust: 25,
  Heart: 26,
} as const;
export type MatId = (typeof Mat)[keyof typeof Mat];

/** Output of the last material call (module-level to avoid allocation). */
export const sample = { color: 0 as Color, height: 0.5, emissive: 0 };

/** Ramp color for a shade in 0..1, with ordered dithering at band borders. */
export function pick(ramp: Ramp, shade: number, wx: number, wy: number, dither = 0.3): Color {
  const n = ramp.length;
  const i = Math.floor(shade * n + (bayer(wx, wy) - 0.5) * dither);
  return ramp[i < 0 ? 0 : i >= n ? n - 1 : i];
}

/** Topsoil: clods of earth, fine grain, embedded pebbles. */
export function soil(wx: number, wy: number, seed: number, wall: boolean): void {
  if (wall) {
    // back wall: packed earth, smoother and larger-featured than the soil in front
    const t = fbm(wx / 34, wy / 44, seed + 31, 3);
    let w = 0.5 + (t - 0.5) * 0.7 + (vnoise(wx / 7, wy / 5, seed + 33) - 0.5) * 0.22;
    const pit = rnd(wx, wy, seed + 32);
    if (pit < 0.02) w -= 0.2;
    else if (pit > 0.985) w += 0.16;
    sample.color = pick(RAMPS.soilWall, clamp01(w), wx, wy, 0.1);
    sample.height = 0.1 + t * 0.12;
    sample.emissive = 0;
    return;
  }
  const tone = fbm(wx / 46, wy / 28, seed + 1, 3);
  worley(wx / 9, wy / 7, seed + 2);
  const edge = cell.f2 - cell.f1;
  const clod = ((cell.id >>> 8) & 255) / 255;
  let s = 0.47 + (tone - 0.5) * 0.62 + (clod - 0.5) * 0.14;
  let h = 0.35 + smoothstep(0, 0.4, edge) * 0.35 + (tone - 0.5) * 0.2;
  // a few gaps between clods; most of the form comes from the height field
  if (edge < 0.05 && vnoise(wx / 30, wy / 30, seed + 3) > 0.58) {
    s -= 0.13;
    h -= 0.2;
  }
  const grain = rnd(wx, wy, seed + 4);
  if (grain < 0.03) s -= 0.14;
  else if (grain > 0.978) s += 0.12;

  // pebbles: about three in four cells of a coarser lattice carry one
  worley(wx / 23, wy / 23, seed + 5, 0.8);
  const radius = 0.07 + (((cell.id >>> 4) & 15) / 15) * 0.08;
  if (cell.f1 < radius && (cell.id & 3) !== 0) {
    const k = cell.f1 / radius; // 0 at the center, 1 at the rim
    const lit = (-cell.dy - cell.dx * 0.5) / radius; // soft form shading from above
    sample.color = pick(RAMPS.pebble, clamp01(0.52 + lit * 0.2 - k * k * 0.25), wx, wy, 0.15);
    sample.height = clamp01(h + (1 - k * k) * 0.5);
    sample.emissive = 0;
    return;
  }
  sample.color = pick(RAMPS.soil, clamp01(s), wx, wy);
  sample.height = clamp01(h);
  sample.emissive = 0;
}

/** Stone: stacked blocks with cracks between them, slightly different tones. */
export function rock(wx: number, wy: number, seed: number, wall: boolean): void {
  if (wall) {
    // back wall: big, flat slabs with thin joints, clearly a different surface
    const t = fbm(wx / 70, wy / 50, seed + 41, 2);
    const bend = (vnoise(wx / 31, wy / 31, seed + 42) - 0.5) * 12;
    worley((wx + bend) / 27, (wy + bend * 0.5) / 19, seed + 43, 0.9);
    const joint = cell.f2 - cell.f1;
    let w = 0.52 + (t - 0.5) * 0.7 + ((((cell.id >>> 8) & 255) / 255) - 0.5) * 0.3;
    if (joint < 0.045) w -= 0.3;
    sample.color = pick(RAMPS.rockWall, clamp01(w), wx, wy, 0.1);
    sample.height = joint < 0.045 ? 0.05 : 0.14 + t * 0.08;
    sample.emissive = 0;
    return;
  }
  const tone = fbm(wx / 64, wy / 34, seed + 11, 3);
  const warp = (vnoise(wx / 19, wy / 19, seed + 12) - 0.5) * 7;
  worley((wx + warp) / 15, (wy - warp * 0.4) / 10.5, seed + 13, 0.95);
  const edge = cell.f2 - cell.f1;
  const stone = ((cell.id >>> 8) & 255) / 255;
  let s = 0.5 + (tone - 0.5) * 0.5 + (stone - 0.5) * 0.28;
  // soft form shading: the upper part of each block is a touch lighter
  s += Math.max(-0.09, Math.min(0.09, -cell.dy * 0.35));
  let h = 0.3 + smoothstep(0.03, 0.34, edge) * 0.5 + (stone - 0.5) * 0.15;
  if (edge < 0.075) {
    s = Math.min(s, 0.24) - 0.06; // crack between blocks
    h = 0.05;
  }
  const grain = rnd(wx, wy, seed + 14);
  if (grain < 0.028) s -= 0.12;
  else if (grain > 0.986) s += 0.1;

  // lichen: a few mossy flecks on the odd block
  if ((cell.id & 63) === 0 && edge > 0.14 && vnoise(wx / 2.6, wy / 2.6, seed + 15) > 0.62) {
    sample.color = pick(RAMPS.lichen, clamp01(s * 0.8), wx, wy, 0.3);
    sample.height = clamp01(h + 0.05);
    sample.emissive = 0;
    return;
  }
  sample.color = pick(RAMPS.rock, clamp01(s), wx, wy);
  sample.height = clamp01(h);
  sample.emissive = 0;
}

function frac(x: number): number {
  return x - Math.floor(x);
}

/**
 * Fossil Beds: ochre sandstone laid down in strata of uneven thickness.
 * Neighboring strata share their tone more often than not, so the visible
 * bands come in irregular widths, and a line shows only where the tone
 * jumps. Wind-worn hollows, a few long cracks and fragments of shell
 * break it up. The back wall is broad, smooth bands of burnt sienna.
 */
export function sandstone(wx: number, wy: number, seed: number, wall: boolean): void {
  if (wall) {
    const t = fbm(wx / 60, wy / 30, seed + 131, 3);
    const wave = (vnoise(wx / 40, 1, seed + 132) - 0.5) * 14;
    const band = Math.sin((wy + wave) / 9) * 0.5 + 0.5;
    const w = 0.47 + (t - 0.5) * 0.6 + (band - 0.5) * 0.22;
    sample.color = pick(RAMPS.sandstoneWall, clamp01(w), wx, wy, 0.1);
    sample.height = 0.1 + band * 0.08;
    sample.emissive = 0;
    return;
  }
  const y = wy + (vnoise(wx / 50, 3, seed + 121) - 0.5) * 9 + (vnoise(wx / 13, 7, seed + 122) - 0.5) * 1.6;
  const li = Math.floor(y / 3.5);
  const toneOf = (k: number): number => vnoise(k * 0.42, 0.5, seed + 123);
  const layerTone = toneOf(li);
  const step = layerTone - toneOf(li - 1);
  const band = y / 3.5 - li;
  const tone = fbm(wx / 44, wy / 22, seed + 124, 2);
  // sandy grain, in specks of a few pixels
  const grit = vnoise(wx / 2.3, wy / 2.3, seed + 128) - 0.5;
  let s = 0.22 + layerTone * 0.6 + (tone - 0.5) * 0.22 + grit * 0.14;
  let h = 0.4 + (layerTone - 0.5) * 0.35;
  // a line between strata only where the tone really changes
  if (band < 0.3 && Math.abs(step) > 0.11) {
    s -= 0.16;
    h -= 0.14;
  }
  // cross-bedding: faint slanted laminae in some strata
  if (rnd(li, 5, seed + 127) > 0.55 && (Math.floor(wx + y * 1.7) & 7) < 2) s -= 0.05;
  // wind-worn hollows
  worley(wx / 13, wy / 11, seed + 125, 0.9);
  if (cell.f1 < 0.2 && (cell.id & 15) === 0) {
    s = Math.min(s, 0.3) - (cell.f1 < 0.12 ? 0.1 : 0);
    h = 0.12 + cell.f1;
  }
  // a few long cracks
  worley(wx / 41, wy / 27, seed + 126, 0.9);
  if (cell.f2 - cell.f1 < 0.02 && (cell.id & 7) === 0) {
    s = 0.08;
    h = 0.06;
  }
  // shell fragments, a few pixels each
  worley(wx / 19, wy / 19, seed + 129, 0.8);
  if (cell.f1 < 0.065 && (cell.id & 7) === 0) {
    sample.color = pick(RAMPS.bone, 0.55 + (-cell.dy - cell.dx) * 2, wx, wy, 0.2);
    sample.height = clamp01(h + 0.25);
    sample.emissive = 0;
    return;
  }
  sample.color = pick(RAMPS.sandstone, clamp01(s), wx, wy, 0.25);
  sample.height = clamp01(h);
  sample.emissive = 0;
}

/**
 * Crystal Caves: massive indigo rock with large glassy facets. A facet is
 * told from its neighbor by the way it leans, not by an outline (outlined
 * cells read as cobblestone): a moving lantern catches them one at a time,
 * and some facet edges catch it as a pale ridge. Thin pale veins cross it.
 * The back wall is big dark panes, almost black.
 */
export function indigo(wx: number, wy: number, seed: number, wall: boolean): void {
  if (wall) {
    const t = fbm(wx / 56, wy / 56, seed + 141, 3);
    worley(wx / 31, wy / 23, seed + 142, 0.9);
    const joint = cell.f2 - cell.f1;
    let w = 0.45 + (t - 0.5) * 0.6 + (((cell.id >>> 8) & 255) / 255 - 0.5) * 0.25;
    if (joint < 0.04) w -= 0.3;
    sample.color = pick(RAMPS.indigoWall, clamp01(w), wx, wy, 0.1);
    sample.height = joint < 0.04 ? 0.05 : 0.15 + t * 0.06;
    sample.emissive = 0;
    return;
  }
  const warp = (vnoise(wx / 29, wy / 29, seed + 143) - 0.5) * 8;
  worley((wx + warp) / 19, (wy + warp) / 17, seed + 144, 1);
  const edge = cell.f2 - cell.f1;
  const id = cell.id;
  const ang = (((id >>> 4) & 255) / 255) * Math.PI * 2;
  const lean = cell.dx * Math.cos(ang) + cell.dy * Math.sin(ang);
  const tone = fbm(wx / 70, wy / 40, seed + 145, 2);
  let s = 0.44 + (((id >>> 12) & 255) / 255 - 0.5) * 0.16 + (tone - 0.5) * 0.3 + lean * 0.18;
  let h = 0.45 + lean * 0.55;
  if (edge < 0.05 && (id & 3) === 0) {
    s += 0.16; // an edge that catches the light
    h += 0.08;
  }
  // thin pale veins
  const vein = Math.abs(frac((wx * 0.8 - wy + (vnoise(wx / 21, wy / 21, seed + 146) - 0.5) * 18) / 53) - 0.5);
  if (vein < 0.012) {
    s = 0.62;
    h += 0.05;
  }
  const grain = rnd(wx, wy, seed + 147);
  if (grain < 0.02) s -= 0.1;
  sample.color = pick(RAMPS.indigo, clamp01(s), wx, wy, 0.18);
  sample.height = clamp01(h);
  sample.emissive = 0;
}

/**
 * Hardpan (the Topsoil slab): soil cemented into one sheet, laid down in thin
 * layers with iron streaks and pebbles set in it. It has no cracks of its own,
 * so the cracks of the fight read on it.
 */
function hardpan(wx: number, wy: number, seed: number): void {
  const y = wy + (vnoise(wx / 30, 2, seed + 201) - 0.5) * 6;
  const li = Math.floor(y / 3);
  let s = 0.5 + (rnd(li, 0, seed + 202) - 0.5) * 0.14 + (fbm(wx / 30, wy / 12, seed + 203, 2) - 0.5) * 0.32;
  let h = 0.5 + (rnd(li, 1, seed + 204) - 0.5) * 0.16;
  // iron streaks, broken into lengths (unbroken ones read as wood grain)
  const streak = Math.abs(frac((y + (vnoise(wx / 9, 4, seed + 205) - 0.5) * 3) / 13) - 0.5) < 0.04;
  if (streak && vnoise(wx / 16, Math.floor(y / 13), seed + 207) > 0.42) {
    s -= 0.22;
    h -= 0.08;
  }
  // pebbles cemented in: round, raised, each its own tone
  worley(wx / 7, wy / 6, seed + 206, 0.9);
  if ((cell.id & 3) === 0 && cell.f1 < 0.34) {
    s = 0.3 + ((cell.id >>> 4) & 7) * 0.07 + (0.34 - cell.f1) * 0.5;
    h = 0.62 + (0.34 - cell.f1) * 1.1;
  }
  sample.color = pick(RAMPS.hardpan, clamp01(s), wx, wy, 0.2);
  sample.height = clamp01(h);
  sample.emissive = 0;
}

/** Granite (the Stone slab): one massive sheet, speckled with feldspar, quartz and mica in grains of a few pixels. */
function granite(wx: number, wy: number, seed: number): void {
  const tone = fbm(wx / 80, wy / 40, seed + 211, 2);
  worley(wx / 3.4, wy / 3.1, seed + 212, 0.95);
  const mineral = cell.id % 20;
  let s = 0.48 + (tone - 0.5) * 0.25;
  let h = 0.55 + (tone - 0.5) * 0.1;
  if (mineral < 3) {
    s = 0.12; // mica and hornblende
    h -= 0.05;
  } else if (mineral < 8) {
    s = 0.82 + (tone - 0.5) * 0.2; // quartz
    h += 0.05;
  } else {
    s += (((cell.id >>> 8) & 255) / 255 - 0.5) * 0.25;
  }
  // a few long fractures across the sheet
  const crack = Math.abs(frac((wx * 0.6 + wy + (vnoise(wx / 17, wy / 17, seed + 213) - 0.5) * 9) / 37) - 0.5);
  if (crack < 0.012) {
    s = 0.05;
    h = 0.05;
  }
  sample.color = pick(RAMPS.granite, clamp01(s), wx, wy, 0.1);
  sample.height = clamp01(h);
  sample.emissive = 0;
}

/**
 * Bone Plate (the Fossil Beds slab): a slab of fossil bone. Patches of
 * spongy bone with large pores sit in smooth compact bone that shows its
 * long fibers.
 */
function bonePlate(wx: number, wy: number, seed: number): void {
  const fiber = vnoise(wx / 16, wy / 2.4, seed + 221);
  let s = 0.6 + (fiber - 0.5) * 0.3 + (fbm(wx / 50, wy / 30, seed + 222, 2) - 0.5) * 0.18;
  let h = 0.58 + (fiber - 0.5) * 0.16;
  const spongy = fbm(wx / 34, wy / 22, seed + 225, 2);
  if (spongy > 0.52) {
    worley(wx / 8, wy / 6.5, seed + 223, 0.85);
    const pore = 0.2 + (((cell.id >>> 8) & 255) / 255) * 0.16 + (spongy - 0.52) * 0.5;
    if (cell.f1 < pore) {
      s = cell.f1 < pore * 0.6 ? 0.06 : 0.24; // a pore, darker in its depth
      h = 0.16;
    } else if (cell.f1 < pore + 0.08) {
      s += 0.08; // the rim of a pore catches the light
      h += 0.06;
    }
  }
  // a few long splits along the grain
  if (Math.abs(frac((wy + (vnoise(wx / 25, 1, seed + 224) - 0.5) * 6) / 16) - 0.5) < 0.022 && fiber > 0.55) {
    s = 0.12;
    h = 0.08;
  }
  sample.color = pick(RAMPS.bone, clamp01(s), wx, wy, 0.15);
  sample.height = clamp01(h);
  sample.emissive = 0;
}

/**
 * Mirror Plate (the Crystal Caves slab): black glass in large panes. Pale
 * reflections run across it diagonally, and the pane edges glow faintly
 * cyan: a boss is something to find in the dark.
 */
function mirror(wx: number, wy: number, seed: number): void {
  worley(wx / 26, wy / 15, seed + 231, 0.9);
  const edge = cell.f2 - cell.f1;
  const pane = ((cell.id >>> 8) & 255) / 255;
  const sheen = frac((wx + wy * 1.7 + pane * 40) / 46);
  let s = 0.2 + pane * 0.12;
  let e = 0;
  if (sheen < 0.08) s += 0.35;
  else if (sheen < 0.14) s += 0.18;
  if (edge < 0.05) {
    s = 0.78;
    e = 0.35;
  }
  sample.color = pick(RAMPS.mirror, clamp01(s), wx, wy, 0.1);
  sample.height = edge < 0.05 ? 0.6 : 0.5;
  sample.emissive = e;
}

/** Basalt (the slabs of the deep biomes, until they get their own): dark columns with tight joints. */
function basalt(wx: number, wy: number, seed: number): void {
  worley(wx / 9, wy / 15, seed + 241, 0.7);
  const edge = cell.f2 - cell.f1;
  let s = 0.5 + (((cell.id >>> 8) & 255) / 255 - 0.5) * 0.4 + Math.max(-0.12, Math.min(0.12, -cell.dx * 0.4));
  let h = 0.5 + smoothstep(0.02, 0.3, edge) * 0.3;
  if (edge < 0.06) {
    s = 0.05;
    h = 0.05;
  }
  sample.color = pick(RAMPS.basalt, clamp01(s), wx, wy, 0.15);
  sample.height = clamp01(h);
  sample.emissive = 0;
}

/**
 * Magma: massive charcoal basalt. Its form comes from flow bands (wavy,
 * mostly level streaks where the lava ran before it set) and from gas
 * bubbles frozen into it, not from cells; thin seams of dark red show where
 * lava last ran. Nothing in it glows: the lava pockets do. The back wall is
 * smooth maroon with vertical heat stains.
 */
export function magma(wx: number, wy: number, seed: number, wall: boolean): void {
  if (wall) {
    const t = fbm(wx / 48, wy / 30, seed + 301, 3);
    const stain = vnoise(wx / 6, wy / 40, seed + 302);
    const w = 0.45 + (t - 0.5) * 0.7 + (stain - 0.5) * 0.25;
    sample.color = pick(RAMPS.magmaWall, clamp01(w), wx, wy, 0.15);
    sample.height = 0.15 + t * 0.08;
    sample.emissive = 0;
    return;
  }
  const flowY = wy + (fbm(wx / 34, wy / 60, seed + 303, 2) - 0.5) * 18;
  const band = vnoise(wx / 70, flowY / 5, seed + 304);
  const tone = fbm(wx / 40, wy / 26, seed + 305, 3);
  let s = 0.4 + (band - 0.5) * 0.32 + (tone - 0.5) * 0.3;
  let h = 0.5 + (tone - 0.5) * 0.35 + (band - 0.5) * 0.12;
  // vesicles: round pores a few pixels wide, a lit lower rim, more of them in some bands
  worley(wx / 6, wy / 5, seed + 306, 1);
  if ((cell.id & 15) < (band > 0.6 ? 3 : 1) && cell.f1 < 0.3) {
    const rim = cell.dy > 0.12;
    s = rim ? s + 0.1 : Math.min(s, 0.1);
    h = rim ? h : h - 0.3;
  }
  // a seam where lava last ran: dark red, cold
  const seam = Math.abs(frac((wy * 0.9 + wx * 0.3 + (vnoise(wx / 13, wy / 13, seed + 307) - 0.5) * 16) / 61) - 0.5);
  if (seam < 0.01) {
    sample.color = RAMPS.lava[1];
    sample.height = clamp01(h - 0.1);
    sample.emissive = 0;
    return;
  }
  sample.color = pick(RAMPS.magma, clamp01(s), wx, wy, 0.18);
  sample.height = clamp01(h);
  sample.emissive = 0;
}

/**
 * A lava pocket in the Magma rock: plates of dark crust over molten rock
 * that glows through every crack between them. Sampled in world space, so a
 * pocket of several tiles reads as one pool.
 */
function lavaCrust(wx: number, wy: number, seed: number): void {
  const warp = (vnoise(wx / 9, wy / 9, seed + 311) - 0.5) * 3;
  worley((wx + warp) / 5.5, (wy + warp) / 4.8, seed + 312, 0.9);
  const gap = cell.f2 - cell.f1;
  if (gap < 0.1) {
    sample.color = RAMPS.lava[gap < 0.045 ? 5 : 4];
    sample.height = 0.15;
    sample.emissive = gap < 0.045 ? 1 : 0.75;
    return;
  }
  const plate = ((cell.id >>> 8) & 255) / 255;
  const glow = gap < 0.18;
  sample.color = glow ? RAMPS.lava[2] : pick(RAMPS.slag, 0.25 + plate * 0.35 - cell.dy * 0.2, wx, wy, 0.2);
  sample.height = 0.55 + plate * 0.15 - cell.f1 * 0.2;
  sample.emissive = glow ? 0.35 : 0;
}

/**
 * Ancient Ruins: moss teal stone in thick beds; moss gathers on the upper
 * part of each bed. The back wall is deep teal with carved panels: someone
 * worked this rock.
 */
export function ruin(wx: number, wy: number, seed: number, wall: boolean): void {
  if (wall) {
    const t = fbm(wx / 40, wy / 40, seed + 321, 3);
    const px = ((wx % 48) + 48) % 48;
    const py = ((wy % 40) + 40) % 40;
    const inPanel = px > 6 && px < 42 && py > 6 && py < 34;
    const rim = inPanel && (px < 8 || px > 40 || py < 8 || py > 32);
    let w = 0.45 + (t - 0.5) * 0.5;
    if (rim) w += 0.15;
    else if (inPanel) w -= 0.1;
    sample.color = pick(RAMPS.ruinWall, clamp01(w), wx, wy, 0.12);
    sample.height = inPanel ? (rim ? 0.3 : 0.1) : 0.2;
    sample.emissive = 0;
    return;
  }
  const y = wy + (vnoise(wx / 40, 3, seed + 322) - 0.5) * 10;
  const bed = Math.floor(y / 11);
  const inBed = y - bed * 11;
  const tone = fbm(wx / 30, wy / 22, seed + 323, 2);
  let s = 0.45 + (rnd(bed, 0, seed + 324) - 0.5) * 0.2 + (tone - 0.5) * 0.3;
  let h = 0.5 + (tone - 0.5) * 0.2;
  // the top of a bed catches the light; the parting under it is dark
  if (inBed < 1.2) {
    s += 0.12;
    h += 0.1;
  } else if (inBed > 10.2) {
    s -= 0.18;
    h -= 0.15;
  }
  if (inBed < 3.5 && vnoise(wx / 7, wy / 5, seed + 325) > 0.56) {
    sample.color = pick(RAMPS.lichen, clamp01(0.3 + rnd(wx, wy, seed + 326) * 0.6), wx, wy, 0.3);
    sample.height = clamp01(h + 0.05);
    sample.emissive = 0;
    return;
  }
  sample.color = pick(RAMPS.ruin, clamp01(s), wx, wy, 0.18);
  sample.height = clamp01(h);
  sample.emissive = 0;
}

/** Built stone in the Ruins: dressed blocks laid in courses, mortar between them, a band of gold inlay every fifth course. */
function masonry(wx: number, wy: number, seed: number): void {
  const course = Math.floor(wy / 8);
  const off = (course & 1) * 9;
  const bx = Math.floor((wx + off) / 18);
  const lx = wx + off - bx * 18;
  const ly = wy - course * 8;
  if (ly === 7 || lx === 17) {
    sample.color = RAMPS.masonry[0];
    sample.height = 0.1;
    sample.emissive = 0;
    return;
  }
  if (course % 5 === 0 && ly === 3) {
    sample.color = RAMPS.brass[(wx >> 1) % 3 === 0 ? 4 : 3];
    sample.height = 0.6;
    sample.emissive = 0;
    return;
  }
  let s = 0.45 + (rnd(bx, course, seed + 341) - 0.5) * 0.25 + (fbm(wx / 12, wy / 12, seed + 342, 2) - 0.5) * 0.2;
  let h = 0.62;
  if (ly === 0 || lx === 0) {
    s += 0.15;
    h = 0.72;
  } else if (ly === 6 || lx === 16) {
    s -= 0.12;
    h = 0.5;
  }
  if (rnd(wx, wy, seed + 343) < 0.025) {
    s -= 0.2; // a chip out of the face
    h -= 0.15;
  }
  sample.color = pick(RAMPS.masonry, clamp01(s), wx, wy, 0.14);
  sample.height = clamp01(h);
  sample.emissive = 0;
}

/**
 * Core: plum-violet rock, smooth and glassy, run through with veins of hot
 * pink light. The veins glow: the Core's light is part of its rock. The
 * back wall is void purple with faint branching veins.
 */
export function core(wx: number, wy: number, seed: number, wall: boolean): void {
  if (wy >= ABYSS_TOP * TILE) {
    abyss(wx, wy, seed, wall);
    return;
  }
  if (wall) {
    const t = fbm(wx / 50, wy / 50, seed + 361, 3);
    const vein = Math.abs(fbm(wx / 30, wy / 30, seed + 362, 2) - 0.5);
    if (vein < 0.012) {
      sample.color = RAMPS.corePink[1];
      sample.height = 0.2;
      sample.emissive = 0.12;
      return;
    }
    sample.color = pick(RAMPS.coreWall, clamp01(0.45 + (t - 0.5) * 0.6), wx, wy, 0.12);
    sample.height = 0.15 + t * 0.06;
    sample.emissive = 0;
    return;
  }
  const warp = (vnoise(wx / 31, wy / 31, seed + 363) - 0.5) * 9;
  worley((wx + warp) / 24, (wy + warp) / 19, seed + 364, 1);
  const lean = -cell.dx * 0.6 - cell.dy;
  const tone = fbm(wx / 64, wy / 48, seed + 365, 2);
  let s = 0.42 + (((cell.id >>> 12) & 255) / 255 - 0.5) * 0.14 + (tone - 0.5) * 0.28 + lean * 0.16;
  const h = 0.5 + lean * 0.3 - cell.f1 * 0.1;
  const vein = Math.abs(fbm(wx / 28, wy / 26, seed + 366, 3) - 0.5);
  if (vein < 0.016) {
    sample.color = RAMPS.corePink[vein < 0.007 ? 3 : 2];
    sample.height = clamp01(h + 0.04);
    sample.emissive = vein < 0.007 ? 0.5 : 0.25;
    return;
  }
  if (vein < 0.03) s -= 0.12; // the vein's dark halo
  sample.color = pick(RAMPS.core, clamp01(s), wx, wy, 0.16);
  sample.height = clamp01(h);
  sample.emissive = 0;
}

/**
 * The Abyss (the Core's rock under the Heart): cold indigo stone in long
 * glassy facets, crossed by thin veins of pale cyan light. Not near-black:
 * the darkness down here comes from the light, as everywhere else.
 */
function abyss(wx: number, wy: number, seed: number, wall: boolean): void {
  const G = RAMPS.abyssGlow;
  if (wall) {
    const t = fbm(wx / 56, wy / 56, seed + 371, 3);
    const vein = Math.abs(fbm(wx / 34, wy / 34, seed + 372, 2) - 0.5);
    if (vein < 0.01) {
      sample.color = G[1];
      sample.height = 0.2;
      sample.emissive = 0.15;
      return;
    }
    sample.color = pick(RAMPS.abyssWall, clamp01(0.45 + (t - 0.5) * 0.6), wx, wy, 0.12);
    sample.height = 0.15 + t * 0.06;
    sample.emissive = 0;
    return;
  }
  const warp = (vnoise(wx / 37, wy / 37, seed + 373) - 0.5) * 8;
  worley((wx + warp) / 30, (wy + warp) / 17, seed + 374, 1);
  const lean = -cell.dx * 0.5 - cell.dy;
  const tone = fbm(wx / 70, wy / 44, seed + 375, 2);
  let s = 0.44 + (((cell.id >>> 12) & 255) / 255 - 0.5) * 0.16 + (tone - 0.5) * 0.26 + lean * 0.16;
  const h = 0.5 + lean * 0.3 - cell.f1 * 0.1;
  // cold veins, wide apart: they run only where a slow noise lets them, so the rock between stays quiet
  const vein = Math.abs(fbm(wx / 52, wy / 36, seed + 376, 3) - 0.5);
  const reach = fbm(wx / 150, wy / 110, seed + 377, 2);
  if (vein < 0.011 && reach > 0.52) {
    sample.color = G[vein < 0.005 ? 4 : 3];
    sample.height = clamp01(h + 0.04);
    sample.emissive = vein < 0.005 ? 0.55 : 0.28;
    return;
  }
  if (vein < 0.022 && reach > 0.46) s -= 0.12;
  sample.color = pick(RAMPS.abyss, clamp01(s), wx, wy, 0.16);
  sample.height = clamp01(h);
  sample.emissive = 0;
}

/**
 * The Heart: lobes of dark crimson flesh-crystal, each lobe lit from inside,
 * the seams between them glowing hot pink. It stands proud of everything
 * around it (high relief) and beats with the light the view puts on it.
 */
function heart(wx: number, wy: number, seed: number): void {
  worley(wx / 14, wy / 12, seed + 391, 1);
  const edge = cell.f2 - cell.f1;
  const lobe = ((cell.id >>> 10) & 255) / 255;
  const lit = clamp01(0.5 - cell.dy * 0.7 - cell.dx * 0.3);
  // some seams carry the core's glow, like veins; the others are dark creases between the lobes of rock
  if (edge < 0.08) {
    const vein = fbm(wx / 42, wy / 30, seed + 392, 2);
    if (vein > 0.48) {
      sample.color = RAMPS.corePink[edge < 0.04 ? 3 : 2];
      sample.height = 0.45;
      sample.emissive = edge < 0.04 ? 0.75 : 0.4;
    } else {
      sample.color = RAMPS.heart[1];
      sample.height = 0.3;
      sample.emissive = 0;
    }
    return;
  }
  const s = 0.18 + lobe * 0.2 + lit * 0.3;
  sample.color = pick(RAMPS.heart, clamp01(s), wx, wy, 0.18);
  sample.height = clamp01(0.55 + smoothstep(0.1, 0.5, edge) * 0.4);
  sample.emissive = lit > 0.8 ? 0.1 : 0.03;
}

/** The Bedrock (the last slab): one massive piece of near-black plum, with a few thin veins of glowing pink. */
function bedrock(wx: number, wy: number, seed: number): void {
  const tone = fbm(wx / 70, wy / 30, seed + 381, 3);
  let s = 0.45 + (tone - 0.5) * 0.55;
  const h = 0.5 + (tone - 0.5) * 0.3;
  const vein = Math.abs(fbm(wx / 34, wy / 18, seed + 382, 2) - 0.5);
  if (vein < 0.01) {
    sample.color = RAMPS.corePink[vein < 0.005 ? 3 : 2];
    sample.height = h;
    sample.emissive = vein < 0.005 ? 0.45 : 0.2;
    return;
  }
  if (rnd(wx, wy, seed + 383) < 0.02) s += 0.18; // glassy specks
  sample.color = pick(RAMPS.bedrock, clamp01(s), wx, wy, 0.15);
  sample.height = clamp01(h);
  sample.emissive = 0;
}

/** The Sealed Floor: large dressed panels with a carved ring in each. */
function sealed(wx: number, wy: number, seed: number): void {
  const px = ((wx % 48) + 48) % 48;
  const py = ((wy % 48) + 48) % 48;
  if (px === 0 || py === 0) {
    sample.color = RAMPS.masonry[0];
    sample.height = 0.2;
    sample.emissive = 0;
    return;
  }
  const r = Math.hypot(px - 24, py - 24);
  const ring = Math.abs(r - 14) < 0.8 || Math.abs(r - 9) < 0.6;
  let s = 0.4 + (fbm(wx / 26, wy / 26, seed + 391, 2) - 0.5) * 0.3 + (rnd(Math.floor(wx / 48), Math.floor(wy / 48), seed + 392) - 0.5) * 0.12;
  let h = 0.6;
  if (ring) {
    s = 0.12;
    h = 0.3;
  } else if (px === 1 || py === 1) {
    s += 0.12;
    h = 0.7;
  }
  sample.color = pick(RAMPS.masonry, clamp01(s), wx, wy, 0.12);
  sample.height = clamp01(h);
  sample.emissive = 0;
}

/** Rubble: loose, small stones in the colors of the rock it came from. */
export function rubble(wx: number, wy: number, seed: number, from: MatId, ramp: Ramp = matRamp(from)): void {
  worley(wx / 5.5, wy / 5, seed + 21, 1);
  const edge = cell.f2 - cell.f1;
  const stone = ((cell.id >>> 8) & 255) / 255;
  let s = 0.42 + (stone - 0.5) * 0.5 + Math.max(-0.1, Math.min(0.1, -cell.dy * 0.5));
  let h = 0.25 + smoothstep(0, 0.4, edge) * 0.6;
  if (edge < 0.12) {
    s = 0.08;
    h = 0;
  }
  sample.color = pick(ramp, clamp01(s), wx, wy, 0.2);
  sample.height = clamp01(h);
  sample.emissive = 0;
}

/** Sand seam: fine, pale, in thin wavy layers. Soft to the eye as well as to the pick. */
export function sand(wx: number, wy: number, seed: number): void {
  const wave = (vnoise(wx / 21, 3, seed + 71) - 0.5) * 5 + (vnoise(wx / 6, 9, seed + 72) - 0.5) * 1.6;
  const layer = (wy + wave) / 3.2;
  const band = layer - Math.floor(layer); // 0..1 across one thin layer
  const tone = fbm(wx / 40, wy / 12, seed + 73, 2);
  let s = 0.5 + (tone - 0.5) * 0.4 + (rnd(Math.floor(layer), 0, seed + 74) - 0.5) * 0.3;
  let h = 0.42 + band * 0.12;
  if (band < 0.2) {
    s -= 0.2; // the shadow line between two layers
    h -= 0.12;
  }
  const grain = rnd(wx, wy, seed + 75);
  if (grain < 0.05) s -= 0.12;
  else if (grain > 0.96) s += 0.14;
  sample.color = pick(RAMPS.sand, clamp01(s), wx, wy, 0.25);
  sample.height = clamp01(h);
  sample.emissive = 0;
}

/** Shale seam: dark, flat plates stacked like pages, split by short vertical breaks. */
export function shale(wx: number, wy: number, seed: number): void {
  const tilt = (vnoise(wx / 48, 5, seed + 81) - 0.5) * 4;
  const layer = (wy + tilt) / 2.6;
  const li = Math.floor(layer);
  const band = layer - li;
  // each plate is broken into pieces of its own length
  const len = 7 + (rnd(li, 1, seed + 82) * 9);
  const piece = (wx + rnd(li, 2, seed + 83) * 40) / len;
  const cut = piece - Math.floor(piece);
  let s = 0.45 + (rnd(li, Math.floor(piece), seed + 84) - 0.5) * 0.5;
  let h = 0.4 + (1 - band) * 0.2;
  if (band < 0.3 || cut < 0.1) {
    s = 0.1; // the gap between plates
    h = 0.08;
  } else if (band < 0.55) {
    s += 0.14; // the lit top edge of a plate
  }
  sample.color = pick(RAMPS.shale, clamp01(s), wx, wy, 0.15);
  sample.height = clamp01(h);
  sample.emissive = 0;
}

/** Evaluates a material by id into `sample`. */
export function material(id: MatId, wx: number, wy: number, seed: number, wall: boolean): void {
  switch (id) {
    case Mat.Rock:
      return rock(wx, wy, seed, wall);
    case Mat.Rubble:
      return rubble(wx, wy, seed, Mat.Rock);
    case Mat.SoilRubble:
      return rubble(wx, wy, seed, Mat.Soil);
    case Mat.Sand:
      return sand(wx, wy, seed);
    case Mat.Shale:
      return shale(wx, wy, seed);
    case Mat.Sandstone:
      return sandstone(wx, wy, seed, wall);
    case Mat.Indigo:
      return indigo(wx, wy, seed, wall);
    case Mat.SandstoneRubble:
      return rubble(wx, wy, seed, Mat.Sandstone);
    case Mat.IndigoRubble:
      return rubble(wx, wy, seed, Mat.Indigo);
    case Mat.Hardpan:
      return hardpan(wx, wy, seed);
    case Mat.Granite:
      return granite(wx, wy, seed);
    case Mat.Bone:
      return bonePlate(wx, wy, seed);
    case Mat.Mirror:
      return mirror(wx, wy, seed);
    case Mat.Basalt:
      return basalt(wx, wy, seed);
    case Mat.Magma:
      return magma(wx, wy, seed, wall);
    case Mat.MagmaRubble:
      return rubble(wx, wy, seed, Mat.Magma);
    case Mat.Slag:
      return rubble(wx, wy, seed, Mat.Slag);
    case Mat.Ruin:
      return ruin(wx, wy, seed, wall);
    case Mat.RuinRubble:
      return rubble(wx, wy, seed, Mat.Ruin);
    case Mat.Masonry:
      return masonry(wx, wy, seed);
    case Mat.Core:
      return core(wx, wy, seed, wall);
    case Mat.CoreRubble:
      return rubble(wx, wy, seed, Mat.Core, wy >= ABYSS_TOP * TILE ? RAMPS.abyss : undefined);
    case Mat.Heart:
      return heart(wx, wy, seed);
    case Mat.Bedrock:
      return bedrock(wx, wy, seed);
    case Mat.Sealed:
      return sealed(wx, wy, seed);
    case Mat.LavaCrust:
      return lavaCrust(wx, wy, seed);
    default:
      return soil(wx, wy, seed, wall);
  }
}

/** The ramp a material is painted from (outlines, chips, dust). */
export function matRamp(id: MatId): Ramp {
  switch (id) {
    case Mat.Rock:
    case Mat.Rubble:
      return RAMPS.rock;
    case Mat.Sand:
      return RAMPS.sand;
    case Mat.Shale:
      return RAMPS.shale;
    case Mat.Sandstone:
    case Mat.SandstoneRubble:
      return RAMPS.sandstone;
    case Mat.Indigo:
    case Mat.IndigoRubble:
      return RAMPS.indigo;
    case Mat.Hardpan:
      return RAMPS.hardpan;
    case Mat.Granite:
      return RAMPS.granite;
    case Mat.Bone:
      return RAMPS.bone;
    case Mat.Mirror:
      return RAMPS.mirror;
    case Mat.Basalt:
      return RAMPS.basalt;
    case Mat.Magma:
    case Mat.MagmaRubble:
      return RAMPS.magma;
    case Mat.Slag:
    case Mat.LavaCrust:
      return RAMPS.slag;
    case Mat.Ruin:
    case Mat.RuinRubble:
      return RAMPS.ruin;
    case Mat.Masonry:
    case Mat.Sealed:
      return RAMPS.masonry;
    case Mat.Core:
    case Mat.CoreRubble:
      return RAMPS.core;
    case Mat.Bedrock:
      return RAMPS.bedrock;
    case Mat.Heart:
      return RAMPS.heart;
    default:
      return RAMPS.soil;
  }
}

/** The back-wall ramp behind a wall material (contact shadows). */
export function wallRamp(id: MatId): Ramp {
  if (id === Mat.Rock) return RAMPS.rockWall;
  if (id === Mat.Sandstone) return RAMPS.sandstoneWall;
  if (id === Mat.Indigo) return RAMPS.indigoWall;
  if (id === Mat.Magma) return RAMPS.magmaWall;
  if (id === Mat.Ruin) return RAMPS.ruinWall;
  if (id === Mat.Core) return RAMPS.coreWall;
  return RAMPS.soilWall;
}

/** The materials only slabs are made of. */
export function isSlabMat(id: MatId): boolean {
  return (id >= Mat.Hardpan && id <= Mat.Basalt) || id === Mat.Bedrock || id === Mat.Sealed;
}

/** True for the materials that are stone rather than earth (sound, dust and sparks differ). */
export function isStone(id: MatId): boolean {
  return id !== Mat.Soil && id !== Mat.SoilRubble && id !== Mat.Sand;
}

/** Three representative colors of a material, for chips and dust. */
export function chipColors(id: MatId): readonly Color[] {
  const ramp = matRamp(id);
  return [ramp[2], ramp[4], ramp[5]];
}
