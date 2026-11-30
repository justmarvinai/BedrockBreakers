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

export const Mat = { Soil: 0, Rock: 1, Rubble: 2, SoilRubble: 3, Sand: 4, Shale: 5 } as const;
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

/** Rubble: loose, small stones in the colors of the rock it came from. */
export function rubble(wx: number, wy: number, seed: number, from: MatId): void {
  worley(wx / 5.5, wy / 5, seed + 21, 1);
  const edge = cell.f2 - cell.f1;
  const stone = ((cell.id >>> 8) & 255) / 255;
  let s = 0.42 + (stone - 0.5) * 0.5 + Math.max(-0.1, Math.min(0.1, -cell.dy * 0.5));
  let h = 0.25 + smoothstep(0, 0.4, edge) * 0.6;
  if (edge < 0.12) {
    s = 0.08;
    h = 0;
  }
  sample.color = pick(from === Mat.Rock ? RAMPS.rock : RAMPS.soil, clamp01(s), wx, wy, 0.2);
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
  if (id === Mat.Rock) rock(wx, wy, seed, wall);
  else if (id === Mat.Rubble) rubble(wx, wy, seed, Mat.Rock);
  else if (id === Mat.SoilRubble) rubble(wx, wy, seed, Mat.Soil);
  else if (id === Mat.Sand) sand(wx, wy, seed);
  else if (id === Mat.Shale) shale(wx, wy, seed);
  else soil(wx, wy, seed, wall);
}

/** The ramp a material is painted from (outlines, chips, dust). */
export function matRamp(id: MatId): Ramp {
  if (id === Mat.Rock || id === Mat.Rubble) return RAMPS.rock;
  if (id === Mat.Sand) return RAMPS.sand;
  if (id === Mat.Shale) return RAMPS.shale;
  return RAMPS.soil;
}

/** True for the materials that are stone rather than earth (sound, dust and sparks differ). */
export function isStone(id: MatId): boolean {
  return id === Mat.Rock || id === Mat.Rubble || id === Mat.Shale;
}

/** Three representative colors of a material, for chips and dust. */
export function chipColors(id: MatId): readonly Color[] {
  const ramp = matRamp(id);
  return [ramp[2], ramp[4], ramp[5]];
}
