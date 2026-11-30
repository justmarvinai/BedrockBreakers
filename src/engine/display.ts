import { MIN_W, REF_H } from '../config';

/**
 * Owns the canvas and decides the pixel scale.
 *
 * The game renders at "art resolution": the window size divided by a whole
 * number, so art pixels are square and sharp at any window size and OS
 * scaling, and the picture always fills the window (no letterboxing).
 *
 *   1920x1080 -> scale 3 -> 640x360      2560x1440 -> scale 4 -> 640x360
 *   3440x1440 -> scale 4 -> 860x360      1280x800  -> scale 2 -> 640x400
 */
export class Display {
  readonly canvas: HTMLCanvasElement;
  /** Device pixels per art pixel. */
  scale = 1;
  /** Art-pixel size of the view. */
  w = 640;
  h = 360;
  /** Canvas backing-store size in device pixels. */
  deviceW = 0;
  deviceH = 0;
  /** 0 = automatic. */
  forcedScale = 0;
  onResize: (() => void) | null = null;

  constructor(parent: HTMLElement) {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'screen';
    parent.appendChild(this.canvas);
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  /** The automatic scale for a window of the given device-pixel size. */
  static autoScale(deviceW: number, deviceH: number): number {
    const byHeight = Math.floor((deviceH + 40) / REF_H);
    const byWidth = Math.floor(deviceW / MIN_W);
    return Math.max(1, Math.min(byHeight, byWidth));
  }

  resize(): void {
    const dpr = window.devicePixelRatio || 1;
    const dw = Math.max(1, Math.round(window.innerWidth * dpr));
    const dh = Math.max(1, Math.round(window.innerHeight * dpr));
    const scale = this.forcedScale > 0 ? this.forcedScale : Display.autoScale(dw, dh);
    const w = Math.ceil(dw / scale);
    const h = Math.ceil(dh / scale);
    const changed = dw !== this.deviceW || dh !== this.deviceH || scale !== this.scale;
    this.scale = scale;
    this.w = w;
    this.h = h;
    this.deviceW = dw;
    this.deviceH = dh;
    if (this.canvas.width !== dw) this.canvas.width = dw;
    if (this.canvas.height !== dh) this.canvas.height = dh;
    this.canvas.style.width = `${dw / dpr}px`;
    this.canvas.style.height = `${dh / dpr}px`;
    if (changed && this.onResize) this.onResize();
  }

  setForcedScale(scale: number): void {
    this.forcedScale = scale;
    this.resize();
  }

  /** Converts a client (CSS pixel) position to whole art pixels. */
  toInternal(clientX: number, clientY: number): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    return {
      x: Math.floor(((clientX - r.left) * dpr) / this.scale),
      y: Math.floor(((clientY - r.top) * dpr) / this.scale),
    };
  }
}
