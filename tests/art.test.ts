import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AtlasBuilder } from '../src/art/atlas';
import { TerrainBaker, type BakeSource } from '../src/art/bake';
import { FONTS, GLYPHS, buildFonts, glyphName, measure } from '../src/art/font';
import { Mat, material, rubble, sample } from '../src/art/materials';
import { BIOME_LOOKS, RAMPS, blue, green, red } from '../src/art/ramps';
import { buildSprites } from '../src/art/sprites';
import { ICON_NAMES, buildUiKit } from '../src/art/uikit';
import { BIOME_COUNT } from '../src/config';
import { ORES } from '../src/game/ores';

const luminance = (c: number): number => 0.299 * red(c) + 0.587 * green(c) + 0.114 * blue(c);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return path.endsWith('.ts') ? [path] : [];
  });
}

/** A flat ground with a rectangular room dug into it. */
function roomSource(): BakeSource {
  const open = (c: number, r: number): boolean => r >= 2 && r <= 4 && c >= 3 && c <= 8;
  return {
    seed: 99,
    casing: [-1, 24],
    solid: (c, r) => r >= 0 && !open(c, r),
    ground: (c) => (c % 5 === 0 ? Mat.Rock : Mat.Soil),
    wall: () => Mat.Soil,
    ore: (c, r) => ((c + r * 3) % 7 === 0 ? ORES[1 + ((c + r) % 4)] : null),
    find: (c, r) => ((c * 3 + r) % 11 === 0 ? 1 + ((c + r) % 4) : 0),
    slabCrack: () => 0,
  };
}

describe('color', () => {
  it('ramps run from dark to light', () => {
    for (const [name, ramp] of Object.entries(RAMPS)) {
      expect(ramp.length, name).toBeGreaterThanOrEqual(2);
      for (let i = 1; i < ramp.length; i++) expect(luminance(ramp[i]), `${name}[${i}]`).toBeGreaterThan(luminance(ramp[i - 1]));
    }
  });

  it('has a color script for every biome', () => {
    expect(BIOME_LOOKS).toHaveLength(BIOME_COUNT);
  });

  it('lives in src/art only (plus debug pages)', () => {
    const offenders: string[] = [];
    for (const file of sourceFiles('src')) {
      if (/src[\\/](art|debug)[\\/]/.test(file)) continue;
      readFileSync(file, 'utf8')
        .split('\n')
        .forEach((line, i) => {
          if (/imul|0x7fffffff/.test(line)) return; // hashing constants, not colors
          if (/0x[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{6}\b|\brgba?\(/.test(line)) offenders.push(`${file}:${i + 1}: ${line.trim()}`);
        });
    }
    expect(offenders).toEqual([]);
  });
});

describe('fonts', () => {
  it('have well-formed glyphs', () => {
    for (const [ch, src] of Object.entries(GLYPHS)) {
      const rows = src.split('/');
      expect([7, 9], `rows of '${ch}'`).toContain(rows.length);
      for (const row of rows) {
        expect(row, `'${ch}'`).toMatch(/^[#.]+$/);
        expect(row.length, `'${ch}'`).toBe(rows[0].length);
      }
    }
  });

  it('cover upper case, lower case, digits and the symbols the game prints', () => {
    for (const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 .,:!?+-/%$()x') expect(GLYPHS[ch], ch).toBeDefined();
  });

  it('keep digits the same width so counters do not jitter', () => {
    const atlas = new AtlasBuilder();
    buildFonts(atlas);
    for (const font of ['body', 'bold', 'display'] as const) {
      const widths = new Set('0123456789'.split('').map((d) => FONTS[font].widths.get(d)));
      expect(widths.size, font).toBe(1);
    }
    expect(measure('')).toBe(0);
    expect(measure('A')).toBe(5);
    expect(measure('AB')).toBe(11);
    expect(measure('A', 'display')).toBe(10);
  });
});

describe('atlas', () => {
  const builder = new AtlasBuilder();
  buildSprites(builder, ORES);
  buildFonts(builder);
  buildUiKit(builder);
  const atlas = builder.build(1024);

  it('packs every sprite inside the page without overlap', () => {
    const rects = [...atlas.rects.values()];
    expect(rects.length).toBeGreaterThan(500);
    for (const r of rects) {
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.y).toBeGreaterThanOrEqual(0);
      expect(r.x + r.w).toBeLessThanOrEqual(atlas.w);
      expect(r.y + r.h).toBeLessThanOrEqual(atlas.h);
    }
    // tall sprites are few: check them pairwise
    const big = rects.filter((r) => r.w * r.h > 400);
    for (let i = 0; i < big.length; i++) {
      for (let j = i + 1; j < big.length; j++) {
        const a = big[i];
        const b = big[j];
        const apart = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
        expect(apart).toBe(true);
      }
    }
  });

  it('contains what the game asks for by name', () => {
    for (const name of ['white', 'sky', 'sun', 'headframe', 'cursor_arrow', 'select', 'hills_far', 'hills_mid', 'hills_near', 'cage', 'cage_back', 'cage_front', 'cage_front_squash', 'rope', 'flag', 'hole_soil', 'hole_rock', 'block_soil', 'block_rock', 'streak', 'keystone', 'point_left', 'point_right', 'point_down', 'icon_collapse', 'icon_rubble', 'icon_dividend', 'icon_aftershock', 'icon_echo', 'icon_stress', 'icon_journal', 'icon_quake', 'pick_0', 'pick_9', 'pick_swoosh', 'gem_1_0', 'gem_4_1']) {
      expect(atlas.rects.has(name), name).toBe(true);
    }
    for (let s = 0; s < 4; s++) for (let v = 0; v < 2; v++) expect(atlas.rects.has(`crack_${s}_${v}`)).toBe(true);
    expect(ICON_NAMES.length).toBeGreaterThanOrEqual(12);
    for (const n of ICON_NAMES) expect(atlas.rects.has(`icon_${n}`), n).toBe(true);
    for (const n of ['ui_panel', 'ui_inset', 'ui_tip', 'ui_btn', 'ui_btn_hover', 'ui_btn_down', 'ui_btn_off', 'ui_tab', 'ui_tab_on', 'ui_bar']) {
      expect(atlas.rects.has(n), n).toBe(true);
    }
    expect(atlas.rects.has(glyphName('body', false, 'a'))).toBe(true);
    expect(atlas.rects.has(glyphName('display', true, 'Q'))).toBe(true);
  });

  it('marks the headframe lamp as emissive and nothing as an occluder', () => {
    const r = atlas.rects.get('headframe')!;
    let emissive = 0;
    for (let y = 0; y < r.h; y++) {
      for (let x = 0; x < r.w; x++) {
        const o = ((r.y + y) * atlas.w + r.x + x) * 4;
        if (atlas.aux[o + 2] > 0) emissive++;
        expect(atlas.aux[o + 3]).toBe(0);
      }
    }
    expect(emissive).toBeGreaterThan(8);
  });
});

describe('materials', () => {
  const all = new Set<number>(Object.values(RAMPS).flat());

  it('only use ramp colors and keep height in range', () => {
    for (const wall of [false, true]) {
      for (const id of [Mat.Soil, Mat.Rock]) {
        for (let i = 0; i < 600; i++) {
          material(id, i * 7 - 900, i * 3 + 40, 5, wall);
          expect(all.has(sample.color)).toBe(true);
          expect(sample.height).toBeGreaterThanOrEqual(0);
          expect(sample.height).toBeLessThanOrEqual(1);
        }
      }
    }
    rubble(10, 10, 5, Mat.Rock);
    expect(all.has(sample.color)).toBe(true);
  });

  it('are deterministic', () => {
    material(Mat.Rock, 123, 456, 9, false);
    const a = { ...sample };
    material(Mat.Soil, 1, 2, 9, false);
    material(Mat.Rock, 123, 456, 9, false);
    expect(sample).toEqual(a);
  });
});

describe('terrain baker', () => {
  it('bakes sky as empty, ground as an occluder and dug space as back wall', () => {
    const out = new TerrainBaker(roomSource()).bake(0, -32, 192, 128);
    const at = (x: number, y: number): number => ((y + 32) * 192 + x) * 4;
    expect(out.color[at(40, -24) + 3]).toBe(0); // open sky
    expect(out.color[at(40, 20) + 3]).toBe(255); // ground
    expect(out.aux[at(40, 20) + 3]).toBe(255); // ...blocks light
    expect(out.color[at(88, 56) + 3]).toBe(255); // middle of the room: back wall
    expect(out.aux[at(88, 56) + 3]).toBe(0); // ...does not block light
  });

  it('gives a partial re-bake exactly the pixels of a full bake', () => {
    const baker = new TerrainBaker(roomSource());
    const full = baker.bake(0, 0, 160, 96);
    const fullColor = full.color.slice();
    const fullAux = full.aux.slice();
    const part = baker.bake(32, 16, 48, 48);
    for (let y = 0; y < 48; y++) {
      for (let x = 0; x < 48; x++) {
        const p = (y * 48 + x) * 4;
        const f = ((y + 16) * 160 + x + 32) * 4;
        for (let k = 0; k < 4; k++) {
          expect(part.color[p + k]).toBe(fullColor[f + k]);
          expect(part.aux[p + k]).toBe(fullAux[f + k]);
        }
      }
    }
  });

  it('erodes edges: the room is not a ruled rectangle', () => {
    const out = new TerrainBaker(roomSource()).bake(48, 32, 96, 48);
    // walk along the room's top edge (world y = 32) and count solid pixels in the first row of the room
    let solidInRoom = 0;
    for (let x = 0; x < 96; x++) if (out.aux[x * 4 + 3] === 255) solidInRoom++;
    expect(solidInRoom).toBe(0);
    // ...while the row just above it (still ground) has been eaten into in places
    const above = new TerrainBaker(roomSource()).bake(48, 31, 96, 1);
    let open = 0;
    for (let x = 0; x < 96; x++) if (above.aux[x * 4 + 3] === 0) open++;
    expect(open).toBeGreaterThan(4);
    expect(open).toBeLessThan(92);
  });
});
