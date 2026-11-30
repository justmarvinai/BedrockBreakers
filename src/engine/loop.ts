import { MAX_TICKS_PER_FRAME, TICK_DT } from '../config';

/**
 * Fixed-timestep loop: `tick` always advances the simulation by exactly
 * TICK_DT seconds; `render` runs once per animation frame. Rendering does not
 * interpolate, because everything is snapped to whole pixels anyway.
 *
 * Returns a function that stops the loop.
 */
export function runLoop(tick: () => void, render: () => void): () => void {
  let last = performance.now();
  let acc = 0;
  let raf = 0;
  let running = true;

  const frame = (now: number): void => {
    if (!running) return;
    acc += Math.min(0.25, Math.max(0, (now - last) / 1000));
    last = now;
    let n = 0;
    while (acc >= TICK_DT && n < MAX_TICKS_PER_FRAME) {
      tick();
      acc -= TICK_DT;
      n++;
    }
    if (acc >= TICK_DT) acc = 0; // too far behind: drop the backlog
    render();
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  return () => {
    running = false;
    cancelAnimationFrame(raf);
  };
}
