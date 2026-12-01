import type { Display } from './display';

/**
 * Pointer + keyboard state in art pixels.
 *
 * Events arrive between ticks, so edge flags (`pressed`, `released`, key
 * presses, wheel) are latched until a tick has seen them, then cleared by
 * `endTick()`. A click that goes down and up between two ticks still counts.
 */
export class Input {
  x = -1;
  y = -1;
  /** Pointer is over the game view. */
  inside = false;
  /** Primary button is held. */
  down = false;
  pressed = false;
  released = false;
  rightPressed = false;
  /** Wheel movement in notches since the last tick (positive = down). */
  wheel = 0;
  /** True once the player has clicked or pressed a key (audio may start). */
  gesture = false;
  private readonly keys = new Set<string>();
  private readonly keysPressed = new Set<string>();

  constructor(display: Display) {
    const el = display.canvas;
    const move = (e: PointerEvent): void => {
      const p = display.toInternal(e.clientX, e.clientY);
      this.x = p.x;
      this.y = p.y;
      this.inside = p.x >= 0 && p.y >= 0 && p.x < display.w && p.y < display.h;
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerdown', (e) => {
      move(e);
      this.gesture = true;
      if (e.button === 0) {
        this.down = true;
        this.pressed = true;
        el.setPointerCapture(e.pointerId);
      } else if (e.button === 2) {
        this.rightPressed = true;
      }
      e.preventDefault();
    });
    el.addEventListener('pointerup', (e) => {
      if (e.button !== 0) return;
      move(e);
      if (this.down) this.released = true;
      this.down = false;
    });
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
      // Tab is a game key (the dock): it must not walk the browser's focus away from the game
      if (e.code === 'Tab') e.preventDefault();
      if (e.repeat) return;
      this.gesture = true;
      this.keys.add(e.code);
      this.keysPressed.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.down = false;
    });
  }

  keyDown(code: string): boolean {
    return this.keys.has(code);
  }

  /** True once per physical key press. */
  keyPressed(code: string): boolean {
    return this.keysPressed.has(code);
  }

  /** A key pressed this tick, if any (binding a key to an action listens for it). */
  anyKeyPressed(): string | null {
    for (const code of this.keysPressed) return code;
    return null;
  }

  /** Pointer is inside the given rectangle (art pixels). */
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
