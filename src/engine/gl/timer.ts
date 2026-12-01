/**
 * GPU time per frame, where the browser offers it
 * (EXT_disjoint_timer_query_webgl2: desktop Chrome and Edge do, many
 * others and most phones do not). A query wraps the whole frame; results
 * arrive a few frames late, and a frame the GPU was interrupted in
 * ("disjoint") is thrown away. Read `ms` for the smoothed value, -1 while
 * nothing is known.
 */
export class GpuTimer {
  private readonly ext: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
  private readonly pending: WebGLQuery[] = [];
  private running: WebGLQuery | null = null;
  /** Smoothed GPU milliseconds per frame, -1 while unknown. */
  ms = -1;
  /** The last frame measured, -1 while unknown. */
  last = -1;

  constructor(private readonly gl: WebGL2RenderingContext) {
    this.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2') as { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
  }

  get available(): boolean {
    return this.ext !== null;
  }

  /** Starts timing a frame (skipped while too many results are still on their way). */
  begin(): void {
    if (!this.ext || this.running || this.pending.length > 3) return;
    const q = this.gl.createQuery();
    if (!q) return;
    this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, q);
    this.running = q;
  }

  end(): void {
    if (!this.ext || !this.running) return;
    this.gl.endQuery(this.ext.TIME_ELAPSED_EXT);
    this.pending.push(this.running);
    this.running = null;
    this.collect();
  }

  /** Forgets queries of a lost context. */
  reset(): void {
    this.pending.length = 0;
    this.running = null;
  }

  private collect(): void {
    const gl = this.gl;
    const disjoint = Boolean(gl.getParameter(this.ext!.GPU_DISJOINT_EXT));
    while (this.pending.length > 0) {
      const q = this.pending[0];
      if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) break;
      const ns = Number(gl.getQueryParameter(q, gl.QUERY_RESULT));
      gl.deleteQuery(q);
      this.pending.shift();
      if (disjoint) continue;
      const ms = ns / 1e6;
      this.ms = this.ms < 0 ? ms : this.ms + (ms - this.ms) * 0.1;
      this.last = ms;
    }
  }
}
