import { SCREEN_H, SCREEN_W } from '../config';
import type { Display } from './display';

/**
 * Pointer + keyboard state in internal (320x180) pixels.
 *
 * Events arrive between ticks, so edge flags (`pressed`, `released`, key
 * presses, wheel) are latched until a tick has seen them, then cleared by
 * `endTick()`. A click that goes down and up between two ticks still counts.
 */
export class Input {
  x = -1;
  y = -1;
  /** Pointer is over the game screen. */
  inside = false;
  /** Primary button is held. */
  down = false;
  pressed = false;
  released = false;
  rightPressed = false;
  /** Wheel movement in notches since the last tick (positive = down). */
  wheel = 0;
  private readonly keys = new Set<string>();
  private readonly keysPressed = new Set<string>();

  constructor(display: Display) {
    const el = display.screen;
    const move = (e: PointerEvent): void => {
      const p = display.toInternal(e.clientX, e.clientY);
      this.x = p.x;
      this.y = p.y;
      this.inside = p.x >= 0 && p.y >= 0 && p.x < SCREEN_W && p.y < SCREEN_H;
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerdown', (e) => {
      move(e);
      if (e.button === 0) {
        this.down = true;
        this.pressed = true;
        el.setPointerCapture(e.pointerId);
      } else if (e.button === 2) {
        this.rightPressed = true;
      }
      e.preventDefault();
    });
    const up = (e: PointerEvent): void => {
      if (e.button !== 0) return;
      move(e);
      if (this.down) this.released = true;
      this.down = false;
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', () => {
      this.down = false;
    });
    el.addEventListener('pointerleave', () => {
      if (!this.down) this.inside = false;
    });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener(
      'wheel',
      (e) => {
        this.wheel += Math.sign(e.deltaY);
        e.preventDefault();
      },
      { passive: false },
    );
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      this.keysPressed.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.down = false;
    });
  }

  /** True while a key (KeyboardEvent.code) is held. */
  keyDown(code: string): boolean {
    return this.keys.has(code);
  }

  /** True once per physical key press. */
  keyPressed(code: string): boolean {
    return this.keysPressed.has(code);
  }

  /** Pointer is inside the given rectangle. */
  over(x: number, y: number, w: number, h: number): boolean {
    return this.inside && this.x >= x && this.y >= y && this.x < x + w && this.y < y + h;
  }

  /** Clears one-tick edge flags. Call at the end of every simulation tick. */
  endTick(): void {
    this.pressed = false;
    this.released = false;
    this.rightPressed = false;
    this.wheel = 0;
    this.keysPressed.clear();
  }
}
