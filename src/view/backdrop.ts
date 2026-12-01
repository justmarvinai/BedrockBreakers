import { MUSEUM_DOOR, MUSEUM_NICHES, museumNiche } from '../art/meta';
import { RAMPS, blue, green, red } from '../art/ramps';
import { MARGIN } from '../config';
import type { Frame } from '../render/frame';
import type { Assets } from './assets';

interface Layer {
  sprite: string;
  /** World y where the layer's bottom edge sits when the camera is at the surface. */
  bottom: number;
  /** 1 = moves with the world, 0 = pinned to the screen. */
  parallax: number;
}

const LAYERS: Layer[] = [
  { sprite: 'hills_far', bottom: 22, parallax: 0.5 },
  { sprite: 'hills_mid', bottom: 26, parallax: 0.68 },
  { sprite: 'hills_near', bottom: 30, parallax: 0.86 },
];

/** The ground beside the shaft from the surface down: a grass edge, then earth darkening (rows, color; 0 rows: to the bottom). */
const GROUND_BANDS: readonly (readonly [number, number])[] = [
  [2, RAMPS.grass[2]],
  [2, RAMPS.grass[1]],
  [6, RAMPS.soilWall[3]],
  [10, RAMPS.soilWall[2]],
  [14, RAMPS.soilWall[1]],
  [0, RAMPS.soilWall[0]],
];

const CLOUDS = [
  { sprite: 'cloud_2', x: 40, y: -150, speed: 2.2, parallax: 0.34 },
  { sprite: 'cloud_0', x: 260, y: -118, speed: 3.4, parallax: 0.4 },
  { sprite: 'cloud_1', x: 470, y: -96, speed: 4.6, parallax: 0.46 },
  { sprite: 'cloud_0', x: 620, y: -172, speed: 1.6, parallax: 0.3 },
  { sprite: 'cloud_1', x: 150, y: -70, speed: 5.2, parallax: 0.5 },
];

/** The museum on the surface: where it stands (screen x), whether it has anything to show, which sets are whole (a bit each). */
export interface MuseumLook {
  x: number;
  open: boolean;
  sets: number;
}

/**
 * The surface scene behind the terrain: sky, sun, clouds, three layers of
 * hills that slide at different speeds as the camera moves (parallax), and
 * the museum standing on the ground beside the headframe. All of it is
 * self-colored (not lit) and drawn first in the world pass.
 */
export class Backdrop {
  constructor(private readonly assets: Assets) {}

  /**
   * @param camY world y at the top of the view
   * @param surfaceCamY the camera y while standing at the surface (parallax pivot)
   * @param sunX screen x for the sun (kept inside the play area, clear of the panels)
   */
  draw(frame: Frame, camY: number, surfaceCamY: number, seconds: number, sunX: number, museum: MuseumLook): void {
    const horizon = -camY; // screen y of world y = 0
    if (horizon < -40) return; // far underground: nothing of the sky is visible
    const a = this.assets;
    const b = frame.batch;
    frame.useTextures(a.color, a.aux, a.w, a.h);
    const moved = camY - surfaceCamY;
    const surfaceHorizon = -surfaceCamY;
    // target-space helpers: screen x,y -> target pixels
    const tx = (x: number): number => Math.round(x) + MARGIN;
    const ty = (y: number): number => Math.round(y) + MARGIN;
    const quad = (name: string, x: number, y: number, emissive = 0): void => {
      const r = a.rect(name);
      b.quad(tx(x), ty(y), r.w, r.h, r.x, r.y, r.x + r.w, r.y + r.h, 1, 1, 1, 1, 0, emissive, 0, 1);
    };

    // sky: a tall gradient strip repeated across the view, topped up with its darkest blue
    const sky = a.rect('sky');
    const skyY = surfaceHorizon + 34 - sky.h - moved * 0.22;
    const top = RAMPS.sky[0];
    const white = a.rect('white');
    b.quad(0, 0, frame.tw, Math.max(0, ty(skyY)), white.x + 1, white.y + 1, white.x + 2, white.y + 2, red(top) / 255, green(top) / 255, blue(top) / 255, 1, 0, 0, 0, 1);
    for (let x = -MARGIN; x < frame.w + MARGIN; x += sky.w) quad('sky', x, skyY);

    quad('sun', sunX, surfaceHorizon - 132 - moved * 0.26, 1.4);

    for (const c of CLOUDS) {
      const r = a.rect(c.sprite);
      const span = frame.w + r.w + 80;
      const x = ((((c.x + seconds * c.speed) % span) + span) % span) - r.w - 40;
      quad(c.sprite, x, surfaceHorizon + c.y - moved * c.parallax);
    }

    for (const l of LAYERS) {
      const r = a.rect(l.sprite);
      const y = surfaceHorizon + l.bottom - r.h - moved * l.parallax;
      for (let x = -MARGIN - 64; x < frame.w + MARGIN; x += r.w) quad(l.sprite, x, y);
    }

    // the ground beside the shaft, where the screen is wider than the mine (the title, wide screens): the
    // earth around the cut, in the dark, in front of the hills. Drawn across the whole width; the terrain covers its middle.
    let gy = horizon;
    for (const [rows, c] of GROUND_BANDS) {
      const y0 = ty(gy);
      const y1 = rows > 0 ? ty(gy + rows) : frame.th;
      if (y1 > y0) b.quad(0, y0, frame.tw, y1 - y0, white.x + 1, white.y + 1, white.x + 2, white.y + 2, red(c) / 255, green(c) / 255, blue(c) / 255, 1, 0, 0, 0, 1);
      gy += rows;
    }

    // the museum stands on the ground (it moves with the world; its steps sink into the grass)
    const m = a.rect('museum');
    const my = horizon - m.h + 3;
    quad('museum', museum.x, my);
    const lamp = (x: number, y: number, w: number, h: number, c: number, glow: number): void => {
      b.quad(tx(museum.x + x), ty(my + y), w, h, white.x + 1, white.y + 1, white.x + 2, white.y + 2, red(c) / 255, green(c) / 255, blue(c) / 255, 1, 0, glow, 0, 1);
    };
    // a warm light behind the door once there is something to show, and a lit niche for every whole set
    if (museum.open) lamp(MUSEUM_DOOR.x, MUSEUM_DOOR.y, MUSEUM_DOOR.w, MUSEUM_DOOR.h, RAMPS.brass[4], 0.7);
    for (let i = 0; i < MUSEUM_NICHES; i++) {
      if (!(museum.sets & (1 << i))) continue;
      const n = museumNiche(i);
      lamp(n.x, n.y, 3, 2, RAMPS.brass[4], 1.3);
    }
  }
}
