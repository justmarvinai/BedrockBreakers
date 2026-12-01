import { MARGIN } from '../config';
import { Batch } from '../engine/gl/batch';
import type { Device } from '../engine/gl/device';
import { Program } from '../engine/gl/shader';
import { Target, type TexKind } from '../engine/gl/target';
import { QUALITY, type Quality, type QualityName } from './quality';
import {
  FS_BLOB,
  FS_DOWN,
  FS_GBUFFER,
  FS_LIGHT,
  FS_POST,
  FS_PRESENT,
  FS_RESOLVE,
  FS_RING,
  FS_HAZE,
  FS_SPRITE,
  FS_UP,
  VS_QUAD,
} from './shaders';

/** A point light in world pixels. */
export interface Light {
  x: number;
  y: number;
  radius: number;
  r: number;
  g: number;
  b: number;
  intensity: number;
  /** Height above the wall plane; lower = more raking light. */
  height: number;
  shadow: boolean;
}

/** The per-tile daylight texture and where it sits in the world. */
export interface GridInfo {
  texture: WebGLTexture;
  originX: number;
  originY: number;
  widthPx: number;
  heightPx: number;
}

export interface Environment {
  /** Color of daylight, of the work light in dug-out space, and of the floor ambient. */
  day: readonly [number, number, number];
  cave: readonly [number, number, number];
  ambient: readonly [number, number, number];
}

export interface PostParams {
  flash: number;
  chroma: number;
  vignette: number;
  grade: readonly [number, number, number];
}

interface Blob {
  x: number;
  y: number;
  radius: number;
  r: number;
  g: number;
  b: number;
  strength: number;
}

interface Ring {
  x: number;
  y: number;
  radius: number;
  width: number;
  strength: number;
}

interface Haze {
  x: number;
  y: number;
  w: number;
  h: number;
  strength: number;
}

const BLOOM_LEVELS = 5;

/**
 * The frame graph (docs/RENDERING.md section 3). The view layer calls the
 * pass methods in order every frame:
 *
 *   beginWorld -> [useTextures, quad...] -> endWorld
 *   lights -> resolve -> beginEffects -> [...] -> endEffects
 *   finish -> beginUI -> [useTextures, quad...] -> endUI
 *
 * Everything in the world is drawn at art resolution into offscreen targets
 * and scaled to the canvas by a whole number at the very end.
 */
export class Frame {
  readonly gl: WebGL2RenderingContext;
  readonly batch: Batch;
  /** Art-pixel size of the view, and of the world targets (view + margins). */
  w = 0;
  h = 0;
  tw = 0;
  th = 0;
  scale = 1;
  deviceW = 0;
  deviceH = 0;
  /** World pixel shown at target pixel (0,0), and the camera's sub-pixel remainder. */
  originX = 0;
  originY = 0;
  private fracX = 0;
  private fracY = 0;

  quality: Quality = QUALITY.high;
  /** Light quantized into dithered bands instead of smooth gradients. */
  banded = false;
  /** Bloom added at screen resolution instead of on the art-pixel grid. */
  softGlow = false;
  /** 0 = normal picture; 1.. = show a render target (debug). */
  debugView = 0;
  readonly hdr: boolean;

  private readonly pGbuffer: Program;
  private readonly pLight: Program;
  private readonly pDown: Program;
  private readonly pUp: Program;
  private readonly pResolve: Program;
  private readonly pSprite: Program;
  private readonly pBlob: Program;
  private readonly pRing: Program;
  private readonly pHaze: Program;
  private readonly pPost: Program;
  private readonly pPresent: Program;

  readonly gbuffer: Target;
  readonly light: Target;
  readonly scene: Target;
  readonly final: Target;
  readonly distort: Target;
  readonly ui: Target;
  private readonly bloom: Target[] = [];
  private readonly bounce: Target[] = [];

  private readonly blobs: Blob[] = [];
  private readonly rings: Ring[] = [];
  private readonly hazes: Haze[] = [];
  /** Seconds of game time, for animated passes (heat haze). */
  time = 0;
  private boundColor: WebGLTexture | null = null;
  private boundAux: WebGLTexture | null = null;
  private active: Program | null = null;

  constructor(readonly device: Device) {
    const gl = device.gl;
    this.gl = gl;
    this.batch = new Batch(gl);
    this.hdr = device.caps.halfFloatTargets;
    const hdr: TexKind = this.hdr ? 'rgba16f' : 'rgba8';

    const make = (name: string, fs: string): Program => new Program(gl, name, VS_QUAD, fs);
    this.pGbuffer = make('gbuffer', FS_GBUFFER);
    this.pLight = make('light', FS_LIGHT);
    this.pDown = make('down', FS_DOWN);
    this.pUp = make('up', FS_UP);
    this.pResolve = make('resolve', FS_RESOLVE);
    this.pSprite = make('sprite', FS_SPRITE);
    this.pBlob = make('blob', FS_BLOB);
    this.pRing = make('ring', FS_RING);
    this.pHaze = make('haze', FS_HAZE);
    this.pPost = make('post', FS_POST);
    this.pPresent = make('present', FS_PRESENT);

    this.gbuffer = new Target(gl, 'gbuffer', ['rgba8', 'rgba8', 'rgba8'], true);
    this.light = new Target(gl, 'light', [hdr], true);
    this.scene = new Target(gl, 'scene', [hdr], true);
    this.final = new Target(gl, 'final', ['rgba8'], false);
    this.distort = new Target(gl, 'distort', [hdr], true);
    this.ui = new Target(gl, 'ui', ['rgba8'], false);
    for (let i = 0; i < BLOOM_LEVELS; i++) this.bloom.push(new Target(gl, `bloom${i}`, [hdr], true));
    for (let i = 0; i < 3; i++) this.bounce.push(new Target(gl, `bounce${i}`, [hdr], true));
  }

  setQuality(name: QualityName): void {
    this.quality = QUALITY[name];
  }

  /** Call when the window or the pixel scale changes. */
  resize(w: number, h: number, scale: number, deviceW: number, deviceH: number): void {
    this.w = w;
    this.h = h;
    this.scale = scale;
    this.deviceW = deviceW;
    this.deviceH = deviceH;
    this.tw = w + MARGIN * 2;
    this.th = h + MARGIN * 2;
    const { tw, th } = this;
    this.gbuffer.resize(tw, th);
    this.light.resize(tw, th);
    this.scene.resize(tw, th);
    this.final.resize(tw, th);
    this.distort.resize(tw, th);
    this.ui.resize(w, h);
    this.bloom.forEach((t, i) => t.resize(Math.ceil(tw / (2 << i)), Math.ceil(th / (2 << i))));
    this.bounce.forEach((t, i) => t.resize(Math.ceil(tw / (2 << i)), Math.ceil(th / (2 << i))));
  }

  // ------------------------------------------------------------ helpers

  private use(p: Program, targetW: number, targetH: number, flip = false): Program {
    p.use();
    p.f2('uTarget', targetW, targetH).f2('uTexSize', 1, 1).f1('uFlipY', flip ? 1 : 0);
    this.active = p;
    return p;
  }

  /** Runs a fullscreen pass with the given (already configured) program. */
  private fullscreen(p: Program): void {
    p.f2('uTarget', 1, 1).f2('uTexSize', 1, 1);
    this.batch.quad(0, 0, 1, 1, 0, 0, 1, 1);
    this.batch.flush();
  }

  private blend(mode: 'off' | 'add' | 'alpha'): void {
    const gl = this.gl;
    if (mode === 'off') {
      gl.disable(gl.BLEND);
      return;
    }
    gl.enable(gl.BLEND);
    if (mode === 'add') gl.blendFunc(gl.ONE, gl.ONE);
    else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); // premultiplied
  }

  /**
   * Chooses the textures for the quads that follow (flushing what came
   * before). `aux` is only used by the world pass.
   */
  useTextures(color: WebGLTexture, aux: WebGLTexture | null, texW: number, texH: number): void {
    if (color === this.boundColor && aux === this.boundAux) return;
    this.batch.flush();
    this.boundColor = color;
    this.boundAux = aux;
    const p = this.active!;
    p.tex('uColor', 0, color);
    if (aux) p.tex('uAux', 1, aux);
    p.f2('uTexSize', texW, texH);
  }

  // ------------------------------------------------------------ world pass

  /**
   * Starts the world pass. `camX, camY` is the world pixel at the top-left
   * of the view and may be fractional; shake is in whole art pixels.
   */
  beginWorld(camX: number, camY: number, shakeX = 0, shakeY = 0): void {
    const gl = this.gl;
    const ix = Math.floor(camX);
    const iy = Math.floor(camY);
    this.fracX = camX - ix;
    this.fracY = camY - iy;
    this.originX = ix - MARGIN + Math.round(shakeX);
    this.originY = iy - MARGIN + Math.round(shakeY);
    this.blobs.length = 0;
    this.rings.length = 0;
    this.hazes.length = 0;

    this.gbuffer.bind();
    gl.clearBufferfv(gl.COLOR, 0, [0.03, 0.03, 0.05, 1]);
    gl.clearBufferfv(gl.COLOR, 1, [0.5, 0.5, 0, 1]);
    gl.clearBufferfv(gl.COLOR, 2, [0, 0, 0, 1]); // nothing drawn = solid, unlit rock
    this.blend('off');
    this.use(this.pGbuffer, this.tw, this.th);
    this.boundColor = null;
    this.boundAux = null;
  }

  endWorld(): void {
    this.batch.flush();
  }

  // ------------------------------------------------------------ lighting

  /** Accumulates point lights (with shadows for the first few that ask for them). */
  lights(list: readonly Light[]): void {
    const gl = this.gl;
    this.light.bind();
    gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 1]);
    if (list.length === 0) return;
    this.blend('add');
    const p = this.use(this.pLight, this.tw, this.th);
    p.tex('uNormal', 0, this.gbuffer.textures[1]).tex('uEmissive', 1, this.gbuffer.textures[2]);
    let shadowed = 0;
    let drawn = 0;
    for (const l of list) {
      const x = l.x - this.originX;
      const y = l.y - this.originY;
      if (x + l.radius < 0 || y + l.radius < 0 || x - l.radius > this.tw || y - l.radius > this.th) continue;
      if (++drawn > this.quality.maxLights) break;
      const steps = l.shadow && shadowed < this.quality.shadowLights ? this.quality.shadowSteps : 0;
      if (steps > 0) shadowed++;
      this.batch.quad(
        x - l.radius, y - l.radius, l.radius * 2, l.radius * 2,
        x, y, l.radius, l.height,
        l.r, l.g, l.b, l.intensity,
        steps, 0.85, 30, 0,
      );
    }
    this.batch.flush();
  }

  /** Combines albedo, daylight, point lights and emissive into the HDR scene. */
  resolve(grid: GridInfo, env: Environment): void {
    // emissive bounce: blur what glows and feed it back as light
    this.blend('off');
    let src: WebGLTexture = this.gbuffer.textures[2];
    let sw = this.tw;
    let sh = this.th;
    for (const t of this.bounce) {
      t.bind();
      const p = this.use(this.pDown, t.w, t.h);
      p.tex('uTex', 0, src).f2('uTexel', 1 / sw, 1 / sh).f1('uThreshold', 0);
      this.fullscreen(p);
      src = t.tex;
      sw = t.w;
      sh = t.h;
    }

    this.scene.bind();
    const p = this.use(this.pResolve, this.tw, this.th);
    p.tex('uAlbedo', 0, this.gbuffer.textures[0])
      .tex('uNormal', 1, this.gbuffer.textures[1])
      .tex('uEmissive', 2, this.gbuffer.textures[2])
      .tex('uLight', 3, this.light.tex)
      .tex('uBounceA', 4, this.bounce[1].tex)
      .tex('uBounceB', 5, this.bounce[2].tex)
      .tex('uGrid', 6, grid.texture)
      .f2('uOrigin', this.originX, this.originY)
      .f2('uGridOrigin', grid.originX, grid.originY)
      .f2('uGridSize', grid.widthPx, grid.heightPx)
      .f3('uDay', env.day[0], env.day[1], env.day[2])
      .f3('uCave', env.cave[0], env.cave[1], env.cave[2])
      .f3('uAmbient', env.ambient[0], env.ambient[1], env.ambient[2])
      .f1('uBands', this.banded ? 7 : 0)
      .f1('uEmissiveGain', 1.6)
      .f1('uBounceGain', 2.2);
    this.fullscreen(p);
  }

  // ------------------------------------------------------------ effects

  /** A soft additive glow in the scene (world pixels). */
  glow(x: number, y: number, radius: number, r: number, g: number, b: number, strength: number): void {
    this.blobs.push({ x, y, radius, r, g, b, strength });
  }

  /** An expanding distortion ring (world pixels). Ignored below Medium quality. */
  shockwave(x: number, y: number, radius: number, width: number, strength: number): void {
    this.rings.push({ x, y, radius, width, strength });
  }

  /** Heat haze over a rectangle (world pixels), strongest at its bottom. Ignored below Medium quality. */
  haze(x: number, y: number, w: number, h: number, strength: number): void {
    this.hazes.push({ x, y, w, h, strength });
  }

  /** The player's switch for heat haze, shock rings and ripples (on top of the quality level's). */
  distortion = true;

  /** Is anything written into the distortion buffer this frame? */
  private get distorting(): boolean {
    return (this.rings.length > 0 || this.hazes.length > 0) && this.quality.distortion && this.distortion && this.hdr;
  }

  /**
   * Starts drawing unlit things on top of the lit scene. Returns with the
   * scene bound; the caller picks a blend mode via `effectBlend`.
   */
  beginEffects(): void {
    this.scene.bind();
  }

  /** Additive textured quads in the scene (sparks sprites, beams). */
  effectSprites(mode: 'add' | 'alpha'): void {
    this.batch.flush();
    this.blend(mode);
    this.use(this.pSprite, this.tw, this.th);
    this.boundColor = null;
    this.boundAux = null;
  }

  /** Hands the scene to an external drawer (particles, dust) and restores state after. */
  external(draw: () => void): void {
    this.batch.flush();
    draw();
    this.scene.bind();
  }

  endEffects(): void {
    const gl = this.gl;
    this.batch.flush();
    if (this.blobs.length > 0) {
      this.blend('add');
      this.use(this.pBlob, this.tw, this.th);
      for (const b of this.blobs) {
        const x = b.x - this.originX;
        const y = b.y - this.originY;
        this.batch.quad(x - b.radius, y - b.radius, b.radius * 2, b.radius * 2, 0, 0, 1, 1, b.r, b.g, b.b, b.strength);
      }
      this.batch.flush();
    }

    // distortion sources
    this.distort.bind();
    gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 1]);
    if (this.distorting) {
      this.blend('add');
      if (this.rings.length > 0) {
        this.use(this.pRing, this.tw, this.th);
        for (const r of this.rings) {
          const x = r.x - this.originX;
          const y = r.y - this.originY;
          const reach = r.radius + r.width;
          this.batch.quad(x - reach, y - reach, reach * 2, reach * 2, x, y, r.radius, r.width, r.strength, 0, 0, 0);
        }
        this.batch.flush();
      }
      if (this.hazes.length > 0) {
        this.use(this.pHaze, this.tw, this.th).f1('uTime', this.time);
        for (const h of this.hazes) {
          const x = Math.round(h.x - this.originX);
          const y = Math.round(h.y - this.originY);
          this.batch.quad(x, y, h.w, h.h, x, y, h.w, h.h, h.strength, 0, 0, 0);
        }
        this.batch.flush();
      }
    }
  }

  // ------------------------------------------------------------ finish

  /** Bloom, post-processing and the integer upscale to the canvas. */
  finish(post: PostParams): void {
    const gl = this.gl;
    const levels = Math.min(BLOOM_LEVELS, this.quality.bloomLevels);

    // bloom: bright pass + downsample chain, then add back up
    this.blend('off');
    let src: WebGLTexture = this.scene.tex;
    let sw = this.tw;
    let sh = this.th;
    for (let i = 0; i < levels; i++) {
      const t = this.bloom[i];
      t.bind();
      const p = this.use(this.pDown, t.w, t.h);
      // only pixels brighter than white art feed the bloom: emissive things and strong light
      p.tex('uTex', 0, src).f2('uTexel', 1 / sw, 1 / sh).f1('uThreshold', i === 0 ? 1.0 : 0);
      this.fullscreen(p);
      src = t.tex;
      sw = t.w;
      sh = t.h;
    }
    this.blend('add');
    for (let i = levels - 2; i >= 0; i--) {
      const from = this.bloom[i + 1];
      const to = this.bloom[i];
      to.bind();
      const p = this.use(this.pUp, to.w, to.h);
      p.tex('uTex', 0, from.tex).f2('uTexel', 1 / from.w, 1 / from.h).f1('uGain', 1);
      this.fullscreen(p);
    }

    const bloomGain = 0.7;
    this.blend('off');
    this.final.bind();
    const p = this.use(this.pPost, this.tw, this.th);
    p.tex('uScene', 0, this.scene.tex)
      .tex('uBloom', 1, this.bloom[0].tex)
      .tex('uDistort', 2, this.distort.tex)
      .f2('uSize', this.tw, this.th)
      .f1('uBloomGain', this.softGlow ? 0 : bloomGain)
      .f1('uUseDistort', this.distorting ? 1 : 0)
      .f1('uChroma', post.chroma)
      .f1('uVignette', post.vignette)
      .f1('uFlash', post.flash)
      .f3('uGrade', post.grade[0], post.grade[1], post.grade[2]);
    this.fullscreen(p);

    // present: whole-number upscale, offset by the camera's sub-pixel remainder
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.deviceW, this.deviceH);
    const s = this.scale;
    const pr = this.use(this.pPresent, this.deviceW, this.deviceH, true);
    const view = this.debugTexture();
    pr.tex('uColor', 0, view ?? this.final.tex)
      .tex('uBloom', 1, this.bloom[0].tex)
      .f1('uBloomGain', this.softGlow && !view ? bloomGain : 0);
    const dx = -MARGIN * s - Math.round(this.fracX * s);
    const dy = -MARGIN * s - Math.round(this.fracY * s);
    this.batch.quad(dx, dy, this.tw * s, this.th * s, 0, 0, 1, 1);
    this.batch.flush();
  }

  private debugTexture(): WebGLTexture | null {
    switch (this.debugView) {
      case 1:
        return this.gbuffer.textures[0];
      case 2:
        return this.gbuffer.textures[1];
      case 3:
        return this.gbuffer.textures[2];
      case 4:
        return this.light.tex;
      case 5:
        return this.bloom[0].tex;
      case 6:
        return this.distort.tex;
      default:
        return null;
    }
  }

  static readonly DEBUG_VIEWS = ['final', 'albedo', 'normal', 'emissive + occluder', 'light', 'bloom', 'distortion'];

  // ------------------------------------------------------------ UI

  /** Starts the interface pass: art resolution, never post-processed. */
  beginUI(): void {
    const gl = this.gl;
    this.ui.bind();
    gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]);
    this.blend('alpha');
    this.use(this.pSprite, this.w, this.h);
    this.boundColor = null;
    this.boundAux = null;
  }

  endUI(): void {
    const gl = this.gl;
    this.batch.flush();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.deviceW, this.deviceH);
    this.blend('alpha');
    const p = this.use(this.pPresent, this.deviceW, this.deviceH, true);
    p.tex('uColor', 0, this.ui.tex).f1('uBloomGain', 0);
    this.batch.quad(0, 0, this.w * this.scale, this.h * this.scale, 0, 0, 1, 1);
    this.batch.flush();
    this.blend('off');
  }
}
