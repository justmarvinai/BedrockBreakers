import { TICK_DT, TILE } from '../config';
import { Program } from '../engine/gl/shader';
import type { Frame } from './frame';
import { FS_PARTICLE, VS_PARTICLE } from './shaders';

const STRIDE = 16;

/**
 * Stateless GPU particles (sparks, embers, dust motes). The CPU writes a
 * particle once, when it is born; the vertex shader moves it from then on.
 * A ring buffer: the oldest particles are overwritten first.
 */
export class GpuParticles {
  private readonly program: Program;
  private readonly vao: WebGLVertexArrayObject;
  private readonly buffer: WebGLBuffer;
  private readonly data: Float32Array;
  private cursor = 0;
  private dirtyFrom = -1;
  private dirtyTo = -1;
  /** Seconds since start; particle birth times are relative to this clock. */
  time = 0;

  constructor(
    private readonly gl: WebGL2RenderingContext,
    readonly capacity: number,
  ) {
    this.program = new Program(gl, 'particles', VS_PARTICLE, FS_PARTICLE);
    this.data = new Float32Array(capacity * STRIDE);
    // every slot starts "dead": born long ago with a tiny lifetime
    for (let i = 0; i < capacity; i++) {
      this.data[i * STRIDE + 4] = -1000;
      this.data[i * STRIDE + 5] = 0.001;
    }
    this.vao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);
    const corners = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.buffer = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.data, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 4; i++) {
      gl.enableVertexAttribArray(1 + i);
      gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, STRIDE * 4, i * 16);
      gl.vertexAttribDivisor(1 + i, 1);
    }
    gl.bindVertexArray(null);
  }

  /**
   * @param x,y world position  @param vx,vy velocity in px/s
   * @param life seconds  @param gravity px/s^2 (negative rises)
   * @param size px  @param r,g,b color  @param bright multiplier (above 1 blooms)
   * @param drag 1/s  @param flicker 0..1  @param endSize size factor at death
   */
  spawn(
    x: number, y: number, vx: number, vy: number, life: number, gravity: number, size: number,
    r: number, g: number, b: number, bright: number, drag = 1, flicker = 0, endSize = 1,
  ): void {
    const i = this.cursor;
    const d = this.data;
    let o = i * STRIDE;
    d[o++] = x; d[o++] = y; d[o++] = vx; d[o++] = vy;
    d[o++] = this.time; d[o++] = life; d[o++] = gravity; d[o++] = size;
    d[o++] = r; d[o++] = g; d[o++] = b; d[o++] = bright;
    d[o++] = drag; d[o++] = flicker; d[o++] = endSize; d[o] = 0;
    if (this.dirtyFrom < 0) {
      this.dirtyFrom = i;
      this.dirtyTo = i;
    } else {
      // the ring may wrap: fall back to "everything" in that case
      if (i < this.dirtyFrom) this.dirtyFrom = 0;
      this.dirtyTo = Math.max(this.dirtyTo, i);
      if (i === 0) {
        this.dirtyFrom = 0;
        this.dirtyTo = this.capacity - 1;
      }
    }
    this.cursor = (i + 1) % this.capacity;
  }

  /** Draws all live particles additively into the bound scene target. */
  draw(frame: Frame): void {
    const gl = this.gl;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    if (this.dirtyFrom >= 0) {
      const from = this.dirtyFrom * STRIDE;
      const count = (this.dirtyTo - this.dirtyFrom + 1) * STRIDE;
      gl.bufferSubData(gl.ARRAY_BUFFER, from * 4, this.data, from, count);
      this.dirtyFrom = -1;
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    this.program.use().f2('uTarget', frame.tw, frame.th).f2('uOrigin', frame.originX, frame.originY).f1('uTime', this.time);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.capacity);
    gl.bindVertexArray(null);
  }
}

/** Minimal view of the world the chips collide with. */
export interface Solidity {
  isSolid(col: number, row: number): boolean;
}

const GRAVITY = 520;

/**
 * Rock chips: simulated on the CPU so they bounce off tiles, and drawn into
 * the world pass so they are lit and shadowed like everything else.
 */
export class Chips {
  private readonly x: Float32Array;
  private readonly y: Float32Array;
  private readonly px: Float32Array;
  private readonly py: Float32Array;
  private readonly vx: Float32Array;
  private readonly vy: Float32Array;
  private readonly life: Float32Array;
  private readonly size: Uint8Array;
  private readonly color: Uint32Array;
  count = 0;

  constructor(readonly capacity = 1500) {
    this.x = new Float32Array(capacity);
    this.y = new Float32Array(capacity);
    this.px = new Float32Array(capacity);
    this.py = new Float32Array(capacity);
    this.vx = new Float32Array(capacity);
    this.vy = new Float32Array(capacity);
    this.life = new Float32Array(capacity);
    this.size = new Uint8Array(capacity);
    this.color = new Uint32Array(capacity);
  }

  spawn(x: number, y: number, vx: number, vy: number, life: number, size: number, color: number): void {
    // when full, replace a random old chip rather than dropping the new one
    const i = this.count < this.capacity ? this.count++ : Math.floor(Math.random() * this.capacity);
    this.x[i] = this.px[i] = x;
    this.y[i] = this.py[i] = y;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.life[i] = life;
    this.size[i] = size;
    this.color[i] = color;
  }

  /** One simulation tick. */
  update(world: Solidity): void {
    const dt = TICK_DT;
    for (let i = 0; i < this.count; i++) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        // remove by swapping the last chip into this slot
        const last = --this.count;
        this.x[i] = this.x[last];
        this.y[i] = this.y[last];
        this.px[i] = this.px[last];
        this.py[i] = this.py[last];
        this.vx[i] = this.vx[last];
        this.vy[i] = this.vy[last];
        this.life[i] = this.life[last];
        this.size[i] = this.size[last];
        this.color[i] = this.color[last];
        i--;
        continue;
      }
      this.px[i] = this.x[i];
      this.py[i] = this.y[i];
      this.vy[i] += GRAVITY * dt;
      let nx = this.x[i] + this.vx[i] * dt;
      let ny = this.y[i] + this.vy[i] * dt;
      // resolve each axis on its own so chips slide along walls and floors
      if (world.isSolid(Math.floor(nx / TILE), Math.floor(this.y[i] / TILE))) {
        this.vx[i] *= -0.45;
        nx = this.x[i];
      }
      if (world.isSolid(Math.floor(nx / TILE), Math.floor(ny / TILE))) {
        if (Math.abs(this.vy[i]) < 40) {
          this.vy[i] = 0;
          this.vx[i] *= 0.7;
        } else {
          this.vy[i] *= -0.38;
          this.vx[i] *= 0.75;
        }
        ny = this.y[i];
      }
      this.x[i] = nx;
      this.y[i] = ny;
    }
  }

  /** Draws the chips into the world pass. The atlas must be bound; `white` is its white texel. */
  draw(frame: Frame, white: { x: number; y: number }, alpha: number): void {
    const b = frame.batch;
    for (let i = 0; i < this.count; i++) {
      const x = Math.floor(this.px[i] + (this.x[i] - this.px[i]) * alpha) - frame.originX;
      const y = Math.floor(this.py[i] + (this.y[i] - this.py[i]) * alpha) - frame.originY;
      const c = this.color[i];
      const s = this.life[i] < 0.25 ? 1 : this.size[i]; // shrink before vanishing
      b.quad(x, y, s, s, white.x + 1, white.y + 1, white.x + 2, white.y + 2, ((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255, 1, 0, 0, 1, 1);
    }
  }
}
