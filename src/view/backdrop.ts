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

const CLOUDS = [
  { sprite: 'cloud_2', x: 40, y: -150, speed: 2.2, parallax: 0.34 },
  { sprite: 'cloud_0', x: 260, y: -118, speed: 3.4, parallax: 0.4 },
  { sprite: 'cloud_1', x: 470, y: -96, speed: 4.6, parallax: 0.46 },
  { sprite: 'cloud_0', x: 620, y: -172, speed: 1.6, parallax: 0.3 },
  { sprite: 'cloud_1', x: 150, y: -70, speed: 5.2, parallax: 0.5 },
];

/**
 * The surface scene behind the terrain: sky, sun, clouds and three layers of
 * hills that slide at different speeds as the camera moves (parallax). All
 * of it is self-colored (not lit) and drawn first in the world pass.
 */
export class Backdrop {
  constructor(private readonly assets: Assets) {}

  /**
   * @param camY world y at the top of the view
   * @param surfaceCamY the camera y while standing at the surface (parallax pivot)
   * @param sunX screen x for the sun (kept inside the play area, clear of the panels)
   */
  draw(frame: Frame, camY: number, surfaceCamY: number, seconds: number, sunX: number): void {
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
  }
}
