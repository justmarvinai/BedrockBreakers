/**
 * Every sprite in the game, as string grids.
 *
 * One character = one pixel = one Endesga 32 palette index (see palette.ts):
 *   0-9 a-v  -> palette index 0..31
 *   .        -> transparent
 *
 * Rules (see docs/ART_GUIDE.md):
 *  - Sprites are NEVER drawn freehand with canvas primitives. Add a grid here.
 *  - World tiles are exactly 8x8. Each tile type has 3-4 variants named
 *    `<type>_0..n`; the world picks one per cell with a seeded hash.
 *  - After any change here run `npm run sprites:png` and LOOK at the result.
 */

/** Turns an indented template literal into trimmed rows. */
function g(src: string): string[] {
  return src
    .trim()
    .split('\n')
    .map((line) => line.trim());
}

export const SPRITES = {
  // ------------------------------------------------------------------ topsoil
  grass_0: g(`
    cdccdccc
    dcddcddd
    ddedddde
    e4de4e44
    44444444
    4v444444
    44444554
    44444444
  `),
  grass_1: g(`
    ccdcccdc
    dddcdddd
    deddeddd
    4e44d4e4
    44444444
    44445544
    44444444
    4v444444
  `),
  grass_2: g(`
    dcccdccd
    cdddddcd
    dddeddde
    44e44e4d
    44444444
    45544444
    44444444
    44444v44
  `),
  dirt_0: g(`
    44444444
    44444444
    4v444444
    44444554
    44444444
    44444444
    44554444
    44444444
  `),
  dirt_1: g(`
    44444444
    44455444
    44444444
    44444444
    v4444444
    44444v44
    44444444
    44444444
  `),
  dirt_2: g(`
    44444444
    44444444
    44334444
    443v5444
    44455444
    44444444
    4444444v
    44444444
  `),
  dirt_3: g(`
    44444444
    44444444
    44444v44
    55444444
    45544444
    44444444
    44444444
    44445444
  `),
  bg_dirt_0: g(`
    66666666
    66666566
    66666666
    65666666
    66666666
    66666666
    66665666
    66666666
  `),
  bg_dirt_1: g(`
    66666666
    66666666
    66p66666
    66666666
    66666656
    66666666
    6p666666
    66666666
  `),
  bg_dirt_2: g(`
    66666666
    66666666
    66666666
    66656666
    66666666
    6666666p
    66666666
    66666666
  `),

  // -------------------------------------------------------------------- stone
  rock_0: g(`
    mmmmmmmm
    mmlllmmm
    mmmmmmmm
    nnmmmmmm
    mmnmmmmm
    mmmmmllm
    mmmmmmmm
    mmmmnnnm
  `),
  rock_1: g(`
    mmmmmmnm
    mmmmmnmm
    mllmmnmm
    mmmmmmmm
    mmmmmmmm
    nnnmmmmm
    mmmmmmlm
    mmmmmllm
  `),
  rock_2: g(`
    mmmmmmmm
    mmmmmmmm
    mmmnnmmm
    lmmmmnmm
    llmmmmmm
    mmmmmmmm
    mmmmllmm
    nmmmmmmn
  `),
  rock_3: g(`
    mmmmmmmm
    mmmmllmm
    mmmmmmmm
    mmmmmmmm
    mnnmmmmm
    mmmnmmmm
    mmmmmmmm
    lmmmmmmm
  `),
  bg_rock_0: g(`
    oooooooo
    ooooonoo
    oooooooo
    onoooooo
    oooooooo
    oooooooo
    oooonooo
    oooooooo
  `),
  bg_rock_1: g(`
    oooooooo
    oooooooo
    oopooooo
    oooooooo
    oooooono
    oooooooo
    opoooooo
    oooooooo
  `),
  bg_rock_2: g(`
    oooooooo
    oooooooo
    oooooooo
    ooonoooo
    oooooooo
    ooooooop
    oooooooo
    oooooooo
  `),

  // ------------------------------------------------- shaft wall (indestructible)
  wall_0: g(`
    pppppppp
    ooooopoo
    ooooopoo
    ooooopoo
    pppppppp
    opoooooo
    opoooooo
    opoooooo
  `),
  wall_1: g(`
    pppppppp
    ooooopoo
    oonoopoo
    ooooopoo
    pppppppp
    opoooooo
    opoooono
    opoooooo
  `),
  wall_2: g(`
    pppppppp
    ooooopoo
    ooooopoo
    opooopoo
    pppppppp
    opoooooo
    opooopoo
    opoooooo
  `),

  // ------------------------------------------------------------ tile overlays
  crack_1: g(`
    ........
    ........
    ...p....
    ....p...
    ....pp..
    .....p..
    ........
    ........
  `),
  crack_2: g(`
    ........
    ..p.....
    ...p....
    ....p.p.
    ....pp..
    ...p.p..
    ..p.....
    ........
  `),
  crack_3: g(`
    .p....p.
    ..p..p..
    ...pp...
    .pp.p.p.
    ....pp.p
    ..pp.p..
    .p...p..
    .....p..
  `),
  edge_t: g(`
    pppppppp
    ........
    ........
    ........
    ........
    ........
    ........
    ........
  `),
  edge_b: g(`
    ........
    ........
    ........
    ........
    ........
    ........
    ........
    pppppppp
  `),
  edge_l: g(`
    p.......
    p.......
    p.......
    p.......
    p.......
    p.......
    p.......
    p.......
  `),
  edge_r: g(`
    .......p
    .......p
    .......p
    .......p
    .......p
    .......p
    .......p
    .......p
  `),
  hit_flash: g(`
    j.j.j.j.
    .j.j.j.j
    j.j.j.j.
    .j.j.j.j
    j.j.j.j.
    .j.j.j.j
    j.j.j.j.
    .j.j.j.j
  `),

  // ---------------------------------------------------------------- selection
  sel: g(`
    jj....jj
    j......j
    ........
    ........
    ........
    ........
    j......j
    jj....jj
  `),
  sel_dot: g(`
    ........
    ........
    ........
    ...jj...
    ...jj...
    ........
    ........
    ........
  `),

  // ---------------------------------------------------------------------- sky
  sky_0: g(`
    hhhhhhhh
    hhhhhhhh
    hhhhhhhh
    hhhhhhhh
    hhhhhhhh
    hhhhhhhh
    hhhhhhhh
    hhhhhhhh
  `),
  sky_1: g(`
    hhhhhhhh
    hihhhihh
    hhhhhhhh
    hhhihhhi
    hhhhhhhh
    hihhhihh
    hhhhhhhh
    hhhihhhi
  `),
  sky_2: g(`
    hihihihi
    ihihihih
    hihihihi
    ihihihih
    hihihihi
    ihihihih
    hihihihi
    ihihihih
  `),
  sky_3: g(`
    iiiiiiii
    ihiiihii
    iiiiiiii
    iiihiiih
    iiiiiiii
    ihiiihii
    iiiiiiii
    iiihiiih
  `),
  sky_4: g(`
    iiiiiiii
    iiiiiiii
    iiiiiiii
    iiiiiiii
    iiiiiiii
    iiiiiiii
    iiiiiiii
    iiiiiiii
  `),
  cloud_0: g(`
    ....jjjj........
    ..jjjjjjjj.jjj..
    .jjjjjjjjjjjjjj.
    jjjjjjjjjjjjjjjj
    kjjjjjjjjjjjjjjk
    .kkkkkkkkkkkkkk.
  `),
  cloud_1: g(`
    ...jjjj.....
    .jjjjjjjjj..
    jjjjjjjjjjj.
    kjjjjjjjjjjk
    .kkkkkkkkkk.
  `),
  sun: g(`
    ...aaaa...
    ..abbbba..
    .abbjjbba.
    abbjjbbbba
    abbjbbbbba
    abbbbbbbba
    abbbbbbbba
    .abbbbbba.
    ..abbbba..
    ...aaaa...
  `),
  tuft_0: g(`
    ........
    ........
    ........
    ........
    ........
    .c...c..
    .dc.cd.c
    cdcdcdcd
  `),
  tuft_1: g(`
    ........
    ........
    ........
    ..b.....
    .bab....
    ..d...c.
    ..d..cd.
    c.dc.dcd
  `),
  tuft_2: g(`
    ........
    ........
    ........
    ........
    ......c.
    c....cd.
    dc.c.d..
    dcdcdd.c
  `),

  // ------------------------------------------------------------------ cursors
  cursor_pick: g(`
    ........p.
    .p.....pvp
    plp...p3p.
    pkp..p3p..
    pklpp3p...
    pklp3p....
    pkl3pp....
    pkllllpp..
    pkkkkkklp.
    .ppppppp..
  `),
  cursor_arrow: g(`
    p.......
    pp......
    pjp.....
    pjjp....
    pjjjp...
    pjjjjp..
    pjjjjjp.
    pjjjpppp
    pjpjp...
    pp.pjp..
    ....pp..
  `),

  // -------------------------------------------------------------- depth meter
  meter_marker: g(`
    pppppppp
    jjbbbbjj
    pppppppp
  `),
  meter_cap: g(`
    ........
    ...jj...
    ...jj...
    ...jj...
    .jjjjjj.
    ..jjjj..
    ...jj...
    ........
  `),

  // ----------------------------------------------------- ui frames (9-slices)
  ui_panel: g(`
    ppppppppp
    pmmmmmmmp
    pmooooonp
    pmooooonp
    pmooooonp
    pmooooonp
    pmooooonp
    pnnnnnnnp
    ppppppppp
  `),
  ui_inset: g(`
    ppppppppp
    ppppppppn
    ppppppppn
    ppppppppn
    ppppppppn
    ppppppppn
    ppppppppn
    ppppppppn
    pnnnnnnnn
  `),
  ui_btn: g(`
    .ppppppp.
    plllllllp
    pmmmmmmmp
    pmmmmmmmp
    pmmmmmmmp
    pmmmmmmmp
    pmmmmmmmp
    pnnnnnnnp
    .ppppppp.
  `),
  ui_btn_hover: g(`
    .ppppppp.
    pkkkkkkkp
    plllllllp
    plllllllp
    plllllllp
    plllllllp
    plllllllp
    pmmmmmmmp
    .ppppppp.
  `),
  ui_btn_down: g(`
    .........
    .ppppppp.
    pooooooop
    pnnnnnnnp
    pnnnnnnnp
    pnnnnnnnp
    pnnnnnnnp
    pnnnnnnnp
    .ppppppp.
  `),
} satisfies Record<string, string[]>;

export type SpriteName = keyof typeof SPRITES;

/** How a group is presented on the /sprites debug page. */
export interface SpriteGroup {
  title: string;
  note?: string;
  names: SpriteName[];
  /** Show a tiled patch (seamlessness check) built from these variants. */
  tiled?: boolean;
  /** Background sprite variants to preview the group against. */
  over?: SpriteName[];
}

export const SPRITE_GROUPS: SpriteGroup[] = [
  {
    title: 'Topsoil tiles',
    names: ['grass_0', 'grass_1', 'grass_2', 'dirt_0', 'dirt_1', 'dirt_2', 'dirt_3'],
  },
  { title: 'Topsoil dirt (tiled)', names: ['dirt_0', 'dirt_1', 'dirt_2', 'dirt_3'], tiled: true },
  {
    title: 'Topsoil background',
    names: ['bg_dirt_0', 'bg_dirt_1', 'bg_dirt_2'],
    tiled: true,
  },
  { title: 'Stone tiles', names: ['rock_0', 'rock_1', 'rock_2', 'rock_3'], tiled: true },
  { title: 'Stone background', names: ['bg_rock_0', 'bg_rock_1', 'bg_rock_2'], tiled: true },
  { title: 'Shaft wall', names: ['wall_0', 'wall_1', 'wall_2'], tiled: true },
  {
    title: 'Tile overlays',
    note: 'cracks are shared by every tile type; edges outline tiles next to open space',
    names: ['crack_1', 'crack_2', 'crack_3', 'edge_t', 'edge_b', 'edge_l', 'edge_r', 'hit_flash'],
    over: ['dirt_0', 'rock_0'],
  },
  { title: 'Selection', names: ['sel', 'sel_dot'], over: ['dirt_1', 'bg_rock_0'] },
  {
    title: 'Sky and surface',
    names: [
      'sky_0',
      'sky_1',
      'sky_2',
      'sky_3',
      'sky_4',
      'cloud_0',
      'cloud_1',
      'sun',
      'tuft_0',
      'tuft_1',
      'tuft_2',
    ],
  },
  { title: 'Cursors', names: ['cursor_pick', 'cursor_arrow'] },
  { title: 'Depth meter', names: ['meter_marker', 'meter_cap'] },
  {
    title: 'UI frames (9-slice, 3 px corners)',
    names: ['ui_panel', 'ui_inset', 'ui_btn', 'ui_btn_hover', 'ui_btn_down'],
  },
];
