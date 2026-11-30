import { Program } from '../engine/gl/shader';
import { Target } from '../engine/gl/target';
import type { Environment, Frame, GridInfo } from './frame';
import { FS_DUST_DRAW, FS_DUST_SPLAT, FS_DUST_STEP, VS_QUAD } from './shaders';

interface Splat {
  x: number;
  y: number;
  radius: number;
  vx: number;
  vy: number;
  density: number;
  push: number;
}

/**
 * Dust and smoke as a small fluid field on the GPU (half art resolution):
 * it drifts, swirls, settles, is blocked by rock and is lit by the light
 * buffer. Needs half-float render targets; without them `enabled` is false
 * and callers fall back to particles.
 */
export class DustField {
  readonly enabled: boolean;
  private readonly pStep: Program;
  private readonly pSplat: Program;
  private readonly pDraw: Program;
  private a: Target;
  private b: Target;
  private readonly splats: Splat[] = [];
  private lastOriginX = 0;
  private lastOriginY = 0;
  private started = false;

  constructor(private readonly frame: Frame) {
    const gl = frame.gl;
    this.enabled = frame.hdr;
    this.pStep = new Program(gl, 'dust-step', VS_QUAD, FS_DUST_STEP);
    this.pSplat = new Program(gl, 'dust-splat', VS_QUAD, FS_DUST_SPLAT);
    this.pDraw = new Program(gl, 'dust-draw', VS_QUAD, FS_DUST_DRAW);
    const kind = this.enabled ? 'rgba16f' : 'rgba8';
    this.a = new Target(gl, 'dust-a', [kind], true);
    this.b = new Target(gl, 'dust-b', [kind], true);
  }

  /** Adds dust at a world position. `push` blows outward, (vx, vy) is a drift. */
  splat(x: number, y: number, radius: number, density: number, push = 0, vx = 0, vy = 0): void {
    if (this.splats.length < 64) this.splats.push({ x, y, radius, vx, vy, density, push });
  }

  private setup(p: Program, w: number, h: number): void {
    p.use().f2('uTarget', w, h).f2('uTexSize', 1, 1).f1('uFlipY', 0);
  }

  /** Advances the field by `dt` and injects pending splats. Call once per frame, before `draw`. */
  step(dt: number, time: number): void {
    if (!this.enabled) {
      this.splats.length = 0;
      return;
    }
    const frame = this.frame;
    const gl = frame.gl;
    const w = Math.ceil(frame.tw / 2);
    const h = Math.ceil(frame.th / 2);
    if (this.a.w !== w || this.a.h !== h) {
      this.a.resize(w, h);
      this.b.resize(w, h);
      this.started = false;
    }
    // keep the dust anchored to the world while the camera moves
    const scrollX = this.started ? (frame.originX - this.lastOriginX) / 2 : 0;
    const scrollY = this.started ? (frame.originY - this.lastOriginY) / 2 : 0;
    this.lastOriginX = frame.originX;
    this.lastOriginY = frame.originY;

    this.b.bind();
    gl.disable(gl.BLEND);
    if (!this.started) {
      gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 1]);
      this.a.bind();
      gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 1]);
      this.b.bind();
      this.started = true;
    }
    this.setup(this.pStep, 1, 1);
    this.pStep
      .tex('uState', 0, this.a.tex)
      .tex('uOccluder', 1, frame.gbuffer.textures[2])
      .f2('uTexel', 1 / w, 1 / h)
      .f2('uScroll', scrollX, scrollY)
      .f1('uTime', time)
      .f1('uDt', Math.min(dt, 0.05));
    frame.batch.quad(0, 0, 1, 1, 0, 0, 1, 1);
    frame.batch.flush();

    if (this.splats.length > 0) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      this.setup(this.pSplat, w, h);
      for (const s of this.splats) {
        const x = (s.x - frame.originX) / 2;
        const y = (s.y - frame.originY) / 2;
        const r = s.radius / 2;
        frame.batch.quad(x - r, y - r, r * 2, r * 2, 0, 0, 1, 1, s.vx, s.vy, s.density, s.push);
      }
      frame.batch.flush();
      this.splats.length = 0;
    }
    // swap
    const t = this.a;
    this.a = this.b;
    this.b = t;
  }

  /** Draws the dust over the lit scene. Call inside the effects pass. */
  draw(grid: GridInfo, env: Environment, color: readonly [number, number, number], banded: boolean): void {
    if (!this.enabled || !this.started) return;
    const frame = this.frame;
    const gl = frame.gl;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.setup(this.pDraw, 1, 1);
    this.pDraw
      .tex('uState', 0, this.a.tex)
      .tex('uLight', 1, frame.light.tex)
      .tex('uGrid', 2, grid.texture)
      .f2('uOrigin', frame.originX, frame.originY)
      .f2('uGridOrigin', grid.originX, grid.originY)
      .f2('uGridSize', grid.widthPx, grid.heightPx)
      .f3('uDay', env.day[0], env.day[1], env.day[2])
      .f3('uCave', env.cave[0], env.cave[1], env.cave[2])
      .f3('uColor', color[0], color[1], color[2])
      .f1('uSteps', banded ? 5 : 0);
    frame.batch.quad(0, 0, 1, 1, 0, 0, 1, 1);
    frame.batch.flush();
  }
}
