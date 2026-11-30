/**
 * The WebGL2 context and what this GPU can do. Together with the other files
 * in engine/gl/ this is the only code that calls the WebGL API directly.
 */
export interface Caps {
  /** Rendering into RGBA16F targets (HDR light and scene). */
  halfFloatTargets: boolean;
  maxTextureSize: number;
  renderer: string;
}

export class Device {
  readonly gl: WebGL2RenderingContext;
  readonly caps: Caps;
  lost = false;
  /** Called after the browser restores a lost context: rebuild every GPU resource. */
  onRestore: (() => void) | null = null;

  constructor(readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: true,
      powerPreference: 'high-performance',
    });
    if (!gl) throw new WebGL2Missing();
    this.gl = gl;
    this.caps = Device.readCaps(gl);
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.lost = true;
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.lost = false;
      Device.readCaps(gl); // re-enable extensions on the new context
      if (this.onRestore) this.onRestore();
    });
  }

  private static readCaps(gl: WebGL2RenderingContext): Caps {
    // Either extension makes RGBA16F a valid color attachment.
    const halfFloatTargets = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      halfFloatTargets,
      maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE) as number,
      renderer: String(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)),
    };
  }

  /** Name of the pending GL error, or '' when there is none. */
  error(): string {
    const gl = this.gl;
    const e = gl.getError();
    if (e === gl.NO_ERROR || e === gl.CONTEXT_LOST_WEBGL) return '';
    const names: Record<number, string> = {
      [gl.INVALID_ENUM]: 'INVALID_ENUM',
      [gl.INVALID_VALUE]: 'INVALID_VALUE',
      [gl.INVALID_OPERATION]: 'INVALID_OPERATION',
      [gl.INVALID_FRAMEBUFFER_OPERATION]: 'INVALID_FRAMEBUFFER_OPERATION',
      [gl.OUT_OF_MEMORY]: 'OUT_OF_MEMORY',
    };
    return names[e] ?? `GL error ${e}`;
  }
}

export class WebGL2Missing extends Error {
  constructor() {
    super('WebGL2 is not available');
  }
}
