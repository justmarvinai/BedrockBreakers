# Art Guide

## Hard rules

1. **Endesga 32 only.** Colors exist in `src/palette.ts` and nowhere else.
   `tests/palette.test.ts` fails if a color literal appears in any other
   source file.
2. **Sprites are string grids in `src/sprites.ts`.** One character = one pixel
   = one palette index. Never draw a sprite with canvas primitives
   (`Gfx.rect` is for bars and flat fills only).
3. **Tiles are 8x8.** Each tile type has 3-4 variants named `<type>_0..3`,
   chosen per cell by a seeded hash. Listing a variant twice in
   `tiles.ts` makes it more common.
4. **One shared 3-stage crack overlay** (`crack_1..3`) for every tile type.
5. **No animated characters.** Moles are 6x5 with at most a 2-frame wiggle.
6. **Whole pixels only.** Nothing is drawn at a fractional position or scale.
7. **Review every art change.** Run `npm run sprites:png`, open
   `artifacts/sprites.png`, and fix what reads poorly *before* moving on.

## The palette

Sprite character -> index -> name (`C.<name>` in code) -> hex.

| ch | # | name | hex | | ch | # | name | hex |
| -- | -- | --- | --- | - | -- | -- | --- | --- |
| `0` | 0 | rust | be4a2f | | `g` | 16 | navy | 124e89 |
| `1` | 1 | copper | d77643 | | `h` | 17 | blue | 0099db |
| `2` | 2 | cream | ead4aa | | `i` | 18 | cyan | 2ce8f5 |
| `3` | 3 | sand | e4a672 | | `j` | 19 | white | ffffff |
| `4` | 4 | dirt | b86f50 | | `k` | 20 | silver | c0cbdc |
| `5` | 5 | bark | 733e39 | | `l` | 21 | steel | 8b9bb4 |
| `6` | 6 | soil | 3e2731 | | `m` | 22 | slate | 5a6988 |
| `7` | 7 | maroon | a22633 | | `n` | 23 | shadow | 3a4466 |
| `8` | 8 | red | e43b44 | | `o` | 24 | night | 262b44 |
| `9` | 9 | orange | f77622 | | `p` | 25 | black | 181425 |
| `a` | 10 | gold | feae34 | | `q` | 26 | hot | ff0044 |
| `b` | 11 | yellow | fee761 | | `r` | 27 | plum | 68386c |
| `c` | 12 | lime | 63c74d | | `s` | 28 | magenta | b55088 |
| `d` | 13 | green | 3e8948 | | `t` | 29 | salmon | f6757a |
| `e` | 14 | forest | 265c42 | | `u` | 30 | peach | e8b796 |
| `f` | 15 | teal | 193c3e | | `v` | 31 | clay | c28569 |

`.` is transparent.

### Ramps (light -> dark)

These are also the darkness ramps (`DARKER` in `palette.ts`): darkness moves a
pixel right along its ramp, never off the palette.

- Earth: `2` cream -> `3` sand -> `4` dirt -> `5` bark -> `6` soil -> `p`
- Skin/clay: `u` peach -> `v` clay -> `4` dirt -> ...
- Fire: `b` yellow -> `a` gold -> `9` orange -> `0` rust -> `5` bark -> ...
- Red: `t` salmon -> `8` red -> `7` maroon -> `6` soil -> `p`
- Green: `c` lime -> `d` green -> `e` forest -> `f` teal -> `p`
- Blue: `i` cyan -> `h` blue -> `g` navy -> `o` night -> `p`
- Grey: `j` white -> `k` silver -> `l` steel -> `m` slate -> `n` shadow -> `o` night -> `p`
- Purple: `s` magenta -> `r` plum -> `6` soil -> `p`

Bright pixels survive more darkness steps than mid-tones. Use that on
purpose: ore glints and crystals stay visible in the dark, plain rock does not.

## Biome color keys

Each biome is recognisable from three colors: tile base, tile accent, back wall.

| Biome | Tile base | Light / dark detail | Back wall | Meter color | Status |
| --- | --- | --- | --- | --- | --- |
| Topsoil | `4` dirt | `v` / `5`, grass `c d e` | `6` soil | `4` | done (M1) |
| Stone | `m` slate | `l` / `n` | `o` night | `l` | done (M1) |
| Fossil Beds | `3` sand | `2` bone / `v` | `5` bark | `2` | M4 |
| Crystal Caves | `n` shadow | crystals `i` `s` / `o` | `p` black | `i` | M4 |
| Magma | `6` soil | lava `9` `a` / `7` | `p` with `7` | `9` | M4 |
| Ancient Ruins | `e` forest | moss `d`, gold `a` / `f` | `f` teal | `d` | M4 |
| Core | `r` plum | `q` hot, `j` white / `6` | `p` black | `q` | M4 |

The back wall must always be clearly darker than the tiles of its biome, and
tiles get a 1 px black (`p`) edge on every side that faces open space. Those
two things are what make the cross-section readable.

## What "reads poorly" (lessons so far)

- **Salt-and-pepper noise.** Single scattered pixels of a contrasting color
  make a tiled surface look like static. Use 2-3 pixel dashes and clumps, and
  leave some variants nearly plain. (First dirt and rock drafts failed this.)
- **Loud accents on common tiles.** A bright pebble on 1 in 4 tiles becomes a
  polka-dot pattern. Keep accents in the tile's own ramp and make the accent
  variant rare via weighting.
- **Sparse dithering looks like dirt.** A few dark pixels sprinkled over a
  texture read as texture, not shade. Dither between neighboring ramp colors,
  and keep full-screen dithering off the area the player is looking at.
- **Sprites that share a color with what they sit on.** The first pick cursor
  had a dirt-colored handle and vanished over dirt. Check every sprite over
  the backgrounds it will really appear on (the "on X" previews on `/sprites`).
- **Cursor covering its target.** The pick is drawn up and right of the
  pointer so the hovered tile and its brackets stay visible.
- **Glyphs that look like other glyphs.** `$` in 3x5 looked like `f`. Check
  the font sample line by line at 4x.

## Sprite conventions

- Names: `<thing>_<variant>`: `dirt_0`, `bg_rock_2`, `crack_3`, `ui_btn_hover`.
- Back walls: `bg_<biome>_<n>`, full 8x8, mostly one color, very sparse detail.
- Overlays (`crack_*`, `edge_*`, `hit_flash`, `sel*`) are transparent 8x8.
- UI frames are 9x9 nine-slices with 3 px corners, drawn with `Gfx.nine`.
- Every sprite must be listed in a `SPRITE_GROUPS` entry so it appears on
  `/sprites` (a test enforces it). Use `tiled: true` for anything that repeats
  and `over: [...]` for anything drawn on top of tiles.
- Light comes from the top-left: highlights on top/left, shadows bottom/right.

## Font

`src/font.ts`: 5 px tall, variable width, capitals + digits + symbols.
Digits are all 3 px wide so counters do not jitter. Three small unit glyphs
(`m`, `e`, `x`) are used only next to a digit: `123m`, `1.0e15`, `x2`.
`$` is 7 rows tall and overhangs the line by one pixel on each side.
Headlines use `scale: 2`; body text over the world uses `outline: C.black`.

## Review workflow

```bash
npm run sprites:png
```

Then open `artifacts/sprites.png`. Read it top to bottom:

1. **Scenes** (drawn by the real renderer): do tiles, back wall, edges and
   cracks separate clearly? Does the darkness gradient look like shade?
2. **Tiled patches:** any visible grid, seams, or repeating polka dots?
3. **"on X" previews:** is every overlay visible on every background?
4. **Font and UI block:** every glyph distinct, button states clearly different.

For a detail, crop and enlarge with nearest-neighbor, or take a game
screenshot of a specific state:

```bash
npm run shot -- --out artifacts/game.png --dig 150 --mouse 110,100
```

(`--dig N` digs a pit N rows deep, `--mouse x,y` is in internal pixels,
`--eval "<js>"` runs code against `window.__bb` first.)
