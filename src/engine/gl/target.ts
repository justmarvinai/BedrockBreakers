export type TexKind = 'rgba8' | 'rgba16f' | 'r8' | 'rg8';

interface Fmt {
  internal: number;
  format: number;
  type: number;
}

function fmt(gl: WebGL2RenderingContext, kind: TexKind): Fmt {
  switch (kind) {
    case 'rgba16f':
      return { internal: gl.RGBA16F, format: gl.RGBA, type: gl.HALF_FLOAT };
    case 'r8':
      return { internal: gl.R8, format: gl.RED, type: gl.UNSIGNED_BYTE };
    case 'rg8':
      return { internal: gl.RG8, format: gl.RG, type: gl.UNSIGNED_BYTE };
    default:
      return { internal: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE };
  }
}

/** Creates a texture with clamped edges and the given filter. */
export function createTexture(
  gl: WebGL2RenderingContext,
  kind: TexKind,
  w: number,
  h: number,
  linear: boolean,
  data: ArrayBufferView | null = null,
): WebGLTexture {
  const f = fmt(gl, kind);
  const t = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, f.internal, w, h, 0, f.format, f.type, data);
  const filter = linear ? gl.LINEAR : gl.NEAREST;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

/** Replaces a rectangle of an 8-bit texture. */
export function updateTexture(
  gl: WebGL2RenderingContext,
  tex: WebGLTexture,
  kind: TexKind,
  x: number,
  y: number,
  w: number,
  h: number,
  data: ArrayBufferView,
): void {
  const f = fmt(gl, kind);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, h, f.format, f.type, data);
}

/**
 * An offscreen render target with one or more color attachments.
 * Row 0 of the image is texture v = 0 everywhere in this renderer; only the
 * final present pass flips, because the canvas is the one place where GL's
 * bottom-up convention reaches the screen.
 */
export class Target {
  readonly fbo: WebGLFramebuffer;
  textures: WebGLTexture[] = [];
  w = 0;
  h = 0;

  constructor(
    private readonly gl: WebGL2RenderingContext,
    readonly name: string,
    private readonly kinds: TexKind[],
    private readonly linear: boolean,
  ) {
    this.fbo = gl.createFramebuffer()!;
  }

  /** (Re)allocates the attachments. No-op when the size is unchanged. */
  resize(w: number, h: number): void {
    w = Math.max(1, w | 0);
    h = Math.max(1, h | 0);
    if (w === this.w && h === this.h) return;
    const gl = this.gl;
    for (const t of this.textures) gl.deleteTexture(t);
    this.w = w;
    this.h = h;
    this.textures = this.kinds.map((k) => createTexture(gl, k, w, h, this.linear));
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    const buffers: number[] = [];
    this.textures.forEach((t, i) => {
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0);
      buffers.push(gl.COLOR_ATTACHMENT0 + i);
    });
    gl.drawBuffers(buffers);
    const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    if (status !== gl.FRAMEBUFFER_COMPLETE) throw new Error(`Render target "${this.name}" is incomplete (${status})`);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  bind(): void {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(0, 0, this.w, this.h);
  }

  get tex(): WebGLTexture {
    return this.textures[0];
  }
}
