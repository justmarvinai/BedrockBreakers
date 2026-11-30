import { MAX_TICKS_PER_FRAME, TICK_DT } from '../config';

export interface LoopHandle {
  stop(): void;
  /** Freezes the simulation for a moment (hit-stop). Rendering continues. */
  hitStop(seconds: number): void;
}

/**
 * Fixed-timestep loop. `tick` always advances the simulation by exactly
 * TICK_DT. `render` runs every display frame and receives `alpha` (0..1),
 * how far the frame is between the last two ticks, so the camera and moving
 * things can be interpolated on high-refresh monitors.
 */
export function runLoop(tick: () => void, render: (alpha: number, frameSeconds: number) => void): LoopHandle {
  let last = performance.now();
  let acc = 0;
  let raf = 0;
  let running = true;
  let frozen = 0;

  const frame = (now: number): void => {
    if (!running) return;
    const dt = Math.min(0.25, Math.max(0, (now - last) / 1000));
    last = now;
    if (frozen > 0) {
      frozen -= dt;
    } else {
      acc += dt;
      let n = 0;
      while (acc >= TICK_DT && n < MAX_TICKS_PER_FRAME) {
        tick();
        acc -= TICK_DT;
        n++;
      }
      if (acc >= TICK_DT) acc = 0; // too far behind: drop the backlog
    }
    render(acc / TICK_DT, dt);
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  return {
    stop() {
      running = false;
      cancelAnimationFrame(raf);
    },
    hitStop(seconds: number) {
      frozen = Math.max(frozen, seconds);
    },
  };
}
