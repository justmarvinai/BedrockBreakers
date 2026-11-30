import { SCREEN_H, SCREEN_W } from '../config';
import { Gfx } from './gfx';

/**
 * Owns the visible canvas. The game draws into a fixed 320x180 buffer; this
 * class blits that buffer to the screen at the largest whole-number scale that
 * fits the window, with nearest-neighbor sampling, measured in *device* pixels
 * so fractional display scaling (125 %, 150 %) still gives square pixels.
 */
export class Display {
  readonly buffer: Gfx;
  readonly screen: HTMLCanvasElement;
  private readonly screenCtx: CanvasRenderingContext2D;
  scale = 1;

  constructor(parent: HTMLElement) {
    this.buffer = new Gfx(SCREEN_W, SCREEN_H);
    this.screen = document.createElement('canvas');
    this.screen.className = 'screen';
    this.screenCtx = this.screen.getContext('2d', { alpha: false })!;
    parent.appendChild(this.screen);
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize(): void {
    const dpr = window.devicePixelRatio || 1;
    const availW = Math.floor(window.innerWidth * dpr);
    const availH = Math.floor(window.innerHeight * dpr);
    this.scale = Math.max(1, Math.floor(Math.min(availW / SCREEN_W, availH / SCREEN_H)));
    const w = SCREEN_W * this.scale;
    const h = SCREEN_H * this.scale;
    this.screen.width = w;
    this.screen.height = h;
    const style = this.screen.style;
    style.width = `${w / dpr}px`;
    style.height = `${h / dpr}px`;
    // Whole device-pixel offsets, so the browser never resamples the canvas.
    style.left = `${Math.max(0, Math.floor((availW - w) / 2)) / dpr}px`;
    style.top = `${Math.max(0, Math.floor((availH - h) / 2)) / dpr}px`;
  }

  /** Copies the low-res buffer to the screen. Call once per rendered frame. */
  present(): void {
    const ctx = this.screenCtx;
    ctx.imageSmoothingEnabled = false; // reset by every canvas resize
    ctx.drawImage(this.buffer.canvas, 0, 0, this.screen.width, this.screen.height);
  }

  /** Converts a client (CSS pixel) position to whole internal pixels. */
  toInternal(clientX: number, clientY: number): { x: number; y: number } {
    const r = this.screen.getBoundingClientRect();
    return {
      x: Math.floor(((clientX - r.left) / r.width) * SCREEN_W),
      y: Math.floor(((clientY - r.top) / r.height) * SCREEN_H),
    };
  }
}
