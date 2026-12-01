import { describe, expect, it } from 'vitest';
import { SURFACE_AT, TILE } from '../src/config';
import { summarize } from '../src/engine/perf';
import { Tile } from '../src/game/tiles';
import { World } from '../src/game/world';
import { Camera, ROWS_PER_NOTCH } from '../src/view/camera';

const VIEW_H = 360;

function world(dug: number): World {
  const w = new World(1, 24, 200);
  for (let r = 0; r < 200; r++) for (let c = 0; c < 24; c++) w.setTile(c, r, r === 0 ? Tile.Grass : Tile.Dirt);
  for (let r = 0; r <= dug; r++) for (const c of [11, 12]) w.damage(c, r, Infinity);
  return w;
}

/** Runs the camera until it has settled. */
function settle(cam: Camera, rows = 0): void {
  cam.update(VIEW_H, rows);
  for (let i = 0; i < 120; i++) cam.update(VIEW_H, 0);
}

describe('the camera', () => {
  it('starts at the dig front and does not follow it by itself', () => {
    const w = world(40);
    const cam = new Camera(w);
    settle(cam);
    expect(cam.y).toBe(cam.followY(VIEW_H));
    const start = cam.y;
    for (let r = 41; r <= 60; r++) for (const c of [11, 12]) w.damage(c, r, Infinity);
    settle(cam);
    expect(cam.y).toBe(start);
    expect(cam.awayFromFront(VIEW_H)).toBe(false);
  });

  it('moves with the wheel or keys, stops at the surface view, and Home brings it back to the front', () => {
    const w = world(80);
    const cam = new Camera(w);
    settle(cam);
    const front = cam.y;
    settle(cam, 2 * ROWS_PER_NOTCH);
    expect(cam.y).toBeCloseTo(front + 2 * ROWS_PER_NOTCH * TILE, 3);
    settle(cam, -1000);
    expect(cam.y).toBe(-Math.round(VIEW_H * SURFACE_AT));
    expect(cam.awayFromFront(VIEW_H)).toBe(true);
    cam.home(VIEW_H);
    settle(cam);
    expect(cam.y).toBe(front);
  });

  it('comes down only when the pick digs at the bottom edge of the view', () => {
    const w = world(40);
    const cam = new Camera(w);
    settle(cam);
    const y = cam.y;
    // a row in the middle of the view: nothing moves
    cam.reveal(Math.floor((y + VIEW_H * 0.5) / TILE), VIEW_H);
    settle(cam);
    expect(cam.y).toBe(y);
    // a row at the bottom edge: the view follows it
    const low = Math.floor((y + VIEW_H * 0.95) / TILE);
    cam.reveal(low, VIEW_H);
    settle(cam);
    expect(cam.y).toBeGreaterThan(y);
    expect(low * TILE).toBeLessThan(cam.y + VIEW_H * 0.7);
  });

  it('may rise above the surface view as far as the sky allows (the factory tower)', () => {
    const cam = new Camera(world(5));
    cam.sky = 60;
    settle(cam, -1000);
    expect(cam.y).toBe(-Math.round(VIEW_H * SURFACE_AT) - 60);
  });
});

describe('frame statistics', () => {
  it('reports the mean, the median and the slow tail', () => {
    const list = [...Array.from({ length: 98 }, () => 10), 30, 50];
    const s = summarize(list);
    expect(s.count).toBe(100);
    expect(s.avg).toBeCloseTo(10.6, 6);
    expect(s.p50).toBe(10);
    expect(s.p99).toBe(50);
    expect(s.worst).toBe(50);
    expect(summarize([]).avg).toBe(0);
  });
});
