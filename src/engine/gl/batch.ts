import type { Program } from './shader';

/** Floats per instance: dst(4) src(4) tint(4) fx(4). */
const STRIDE = 16;

/**
 * Instanced quad batch. Every sprite, glyph, light and particle quad in the
 * game goes through one of these: fill it with `quad()`, then `flush()` draws
 * everything in a single call.
 *
 * The four vec4 attributes are deliberately generic; each program gives them
 * its own meaning (see render/shaders.ts):
 *   location 1  dst   x, y, w, h in target pixels
 *   location 2  src   usually u0, v0, u1, v1 in texels
 *   location 3  tint
 *   location 4  fx
 */
export class Batch {
  private readonly vao: WebGLVertexArrayObject;
  private readonly instances: WebGLBuffer;
  private data: Float32Array;
  private count = 0;
  /** Instances drawn since the counter was last reset (debug overlay). */
  drawn = 0;
  calls = 0;

  constructor(
    private readonly gl: WebGL2RenderingContext,
    private capacity = 4096,
  ) {
    this.data = new Float32Array(capacity * STRIDE);
    this.vao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);

    const corners = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    this.instances = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instances);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 4; i++) {
      gl.enableVertexAttribArray(1 + i);
      gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, STRIDE * 4, i * 16);
      gl.vertexAttribDivisor(1 + i, 1);
    }
    gl.bindVertexArray(null);
  }

  get pending(): number {
    return this.count;
  }

  quad(
    dx: number, dy: number, dw: number, dh: number,
    s0: number, s1: number, s2: number, s3: number,
    t0 = 1, t1 = 1, t2 = 1, t3 = 1,
    f0 = 0, f1 = 0, f2 = 0, f3 = 0,
  ): void {
    if (this.count === this.capacity) this.grow();
    const d = this.data;
    let o = this.count * STRIDE;
    d[o++] = dx; d[o++] = dy; d[o++] = dw; d[o++] = dh;
    d[o++] = s0; d[o++] = s1; d[o++] = s2; d[o++] = s3;
    d[o++] = t0; d[o++] = t1; d[o++] = t2; d[o++] = t3;
    d[o++] = f0; d[o++] = f1; d[o++] = f2; d[o] = f3;
    this.count++;
  }

  private grow(): void {
    this.capacity *= 2;
    const next = new Float32Array(this.capacity * STRIDE);
    next.set(this.data);
    this.data = next;
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instances);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
  }

  /** Draws and empties the batch with the currently bound program and state. */
  flush(): void {
    if (this.count === 0) return;
    const gl = this.gl;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instances);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, this.count * STRIDE);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.count);
    gl.bindVertexArray(null);
    this.drawn += this.count;
    this.calls++;
    this.count = 0;
  }

  /** Draws one fullscreen quad (for post-processing passes). */
  fullscreen(program: Program): void {
    program.use();
    this.quad(0, 0, 1, 1, 0, 0, 1, 1);
    this.flush();
  }
}
