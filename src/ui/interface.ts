import { COLORS, RAMPS, type Color } from '../art/ramps';
import { BIOME_COUNT, WORLD_ROWS } from '../config';
import type { Session } from '../app/session';
import type { Input } from '../engine/input';
import { BIOMES, biomeIndexForRow } from '../game/biomes';
import { QUALITY_ORDER, type QualityName } from '../render/quality';
import type { UICanvas } from './canvas';
import type { Rect } from './layout';

type Cmd = (c: UICanvas) => void;
type ButtonStyle = 'normal' | 'on' | 'off';

interface ShopPreview {
  icon: string;
  name: string;
  desc: string;
  cost: string;
}

/** What the shop will sell first. Not buyable yet: the shop opens in milestone 2. */
const SHOP_PREVIEW: ShopPreview[] = [
  { icon: 'pick', name: 'Pick Power', desc: 'More damage per hit', cost: '$10' },
  { icon: 'reach', name: 'Reach', desc: 'A wider swing', cost: '$30' },
  { icon: 'speed', name: 'Swing Speed', desc: 'Faster hold-digging', cost: '$50' },
  { icon: 'lift', name: 'Winch', desc: 'A faster lift cage', cost: '$25' },
  { icon: 'magnet', name: 'Magnet Coil', desc: 'Pulls in far gems', cost: '$60' },
  { icon: 'drill', name: 'Drill Power', desc: 'Digs while you rest', cost: '$100' },
  { icon: 'mole', name: 'Headcount', desc: 'One more mole', cost: '$500' },
  { icon: 'dynamite', name: 'Powder', desc: 'Bigger blasts', cost: '$2.0K' },
];

const QUALITY_LABEL: Record<QualityName, string> = { low: 'Low', medium: 'Med', high: 'High', ultra: 'Ultra' };

/**
 * The interface: left rail (depth gauge), HUD over the shaft, right dock
 * with tabs, tooltips. Immediate mode: `build()` runs once per simulation
 * tick, handles clicks and records what to draw; `draw()` replays that list
 * every rendered frame.
 */
export class Interface {
  tab: 'shop' | 'display' = 'shop';
  private cmds: Cmd[] = [];
  private pressedId = '';
  private tip = '';
  /** Where every clickable thing was drawn this tick, by id (used by the smoke test). */
  readonly rects = new Map<string, Rect>();
  private input!: Input;
  private session!: Session;

  // ------------------------------------------------------------ widgets

  private push(cmd: Cmd): void {
    this.cmds.push(cmd);
  }

  private button(id: string, x: number, y: number, w: number, h: number, label: string, style: ButtonStyle = 'normal', tip = ''): boolean {
    const input = this.input;
    this.rects.set(id, { x, y, w, h });
    const hot = input.over(x, y, w, h);
    if (hot && input.pressed) this.pressedId = id;
    const down = hot && input.down && this.pressedId === id && style !== 'off';
    let clicked = false;
    if (input.released && this.pressedId === id) {
      clicked = hot && style !== 'off';
      this.pressedId = '';
    }
    if (hot && tip) this.tip = tip;
    let sprite = 'ui_btn';
    let color: Color = COLORS.cream;
    if (style === 'off') {
      sprite = 'ui_btn_off';
      color = COLORS.faint;
    } else if (style === 'on') {
      sprite = hot ? 'ui_btn_on_hover' : 'ui_btn_on';
      color = COLORS.ink;
    } else if (down) sprite = 'ui_btn_down';
    else if (hot) sprite = 'ui_btn_hover';
    this.push((c) => {
      c.nine(sprite, x, y, w, h, 4);
      c.text(label, x + Math.floor(w / 2), y + Math.floor((h - 7) / 2) + (down ? 1 : 0), { align: 'center', color });
    });
    if (clicked) this.session.audio.click();
    return clicked;
  }

  /** A row of mutually exclusive buttons. Returns the newly chosen index, or -1. */
  private choice(id: string, x: number, y: number, w: number, labels: string[], selected: number, tips: string[] = []): number {
    const gap = 2;
    const bw = Math.floor((w - gap * (labels.length - 1)) / labels.length);
    let picked = -1;
    labels.forEach((label, i) => {
      const bx = x + i * (bw + gap);
      if (this.button(`${id}:${i}`, bx, y, bw, 13, label, i === selected ? 'on' : 'normal', tips[i] ?? '') && i !== selected) picked = i;
    });
    return picked;
  }

  // ------------------------------------------------------------ build

  build(session: Session): void {
    this.session = session;
    this.input = session.input;
    this.cmds = [];
    this.tip = '';
    this.rects.clear();
    this.rail();
    this.hud();
    this.dock();
    if (!this.input.down && !this.input.released) this.pressedId = '';
  }

  private rail(): void {
    const s = this.session;
    const { rail } = s.layout;
    const depth = s.depth;
    const reached = biomeIndexForRow(Math.max(0, s.world.deepestDug));
    const top = 46;
    const bottom = rail.h - 14;
    const trackH = bottom - top;
    const cx = rail.x + Math.floor(rail.w / 2);
    this.push((c) => {
      c.nine('ui_panel', rail.x, rail.y, rail.w, rail.h, 6);
      c.sprite('icon_depth', cx - 8, 7);
      c.text(`${depth}m`, cx, 27, { font: 'bold', align: 'center', color: COLORS.cream });
      // the whole run at a glance: one band per biome, a gap at each slab
      c.nine('ui_bar', cx - 7, top - 3, 14, trackH + 6, 3);
      for (let i = 0; i < BIOME_COUNT; i++) {
        const y0 = top + Math.round((i * trackH) / BIOME_COUNT);
        const y1 = top + Math.round(((i + 1) * trackH) / BIOME_COUNT) - 1;
        c.rect(cx - 4, y0, 8, y1 - y0, i <= reached ? BIOMES[i].color : RAMPS.ui[4]);
        if (i <= reached) c.rect(cx - 4, y0, 2, y1 - y0, COLORS.white, 0.22);
      }
      const my = top + Math.round((Math.min(WORLD_ROWS, depth) / WORLD_ROWS) * trackH);
      c.rect(cx - 9, my - 1, 18, 3, COLORS.ink);
      c.rect(cx - 8, my, 16, 1, COLORS.gold);
    });
    const { input } = this;
    if (input.over(rail.x, top - 3, rail.w, trackH + 6)) {
      const i = Math.min(BIOME_COUNT - 1, Math.max(0, Math.floor(((input.y - top) / trackH) * BIOME_COUNT)));
      this.tip = `${BIOMES[i].name}: ${i * 100}-${(i + 1) * 100} m`;
    }
  }

  private hud(): void {
    const s = this.session;
    const { play } = s.layout;
    const biome = s.biome;
    const depth = s.depth;
    const dug = s.world.tilesBroken;
    const power = s.pickPower;
    const radius = s.pickRadius;
    this.push((c) => {
      c.text(biome.name, play.x + 8, 8, { font: 'display', outline: true, color: biome.color });
      c.text(`Depth ${depth} m`, play.x + 8, 30, { outline: true });
      c.text(`${dug} tiles`, play.x + play.w - 8, 8, { outline: true, align: 'right', color: COLORS.dim });
      if (power !== 1 || radius !== 0) {
        c.text(`Test pick: power x${power}, reach ${radius}`, play.x + play.w - 8, 20, { outline: true, align: 'right', color: COLORS.gold });
      }
      if (dug < 6) {
        const cx = play.x + Math.floor(play.w / 2);
        c.text('Hold the mouse button on the ground to dig', cx, play.h - 22, { outline: true, align: 'center' });
      }
    });
  }

  private dock(): void {
    const s = this.session;
    const { dock } = s.layout;
    const x = dock.x;
    const w = dock.w;
    this.push((c) => c.nine('ui_panel', x, 0, w, dock.h, 6));

    // tabs
    const tabs: { id: 'shop' | 'display'; label: string; icon: string }[] = [
      { id: 'shop', label: 'Shop', icon: 'icon_coin' },
      { id: 'display', label: 'Display', icon: 'icon_gear' },
    ];
    const tw = Math.floor((w - 14) / tabs.length);
    tabs.forEach((t, i) => {
      const tx = x + 7 + i * tw;
      const on = this.tab === t.id;
      this.rects.set(`tab:${t.id}`, { x: tx, y: 6, w: tw - 2, h: 20 });
      const hot = this.input.over(tx, 6, tw - 2, 20);
      if (hot && this.input.pressed && !on) {
        this.tab = t.id;
        s.audio.click();
      }
      this.push((c) => {
        c.nine(on ? 'ui_tab_on' : 'ui_tab', tx, 6, tw - 2, 20, 4);
        c.sprite(t.icon, tx + 4, 8, on || hot ? COLORS.white : COLORS.muted);
        c.text(t.label, tx + 24, 13, { font: 'bold', color: on ? COLORS.gold : hot ? COLORS.cream : COLORS.dim });
      });
    });

    if (this.tab === 'shop') this.shopTab(x, 32, w);
    else this.displayTab(x, 32, w);
  }

  private shopTab(x: number, y: number, w: number): void {
    const rowH = 30;
    const rows = Math.min(SHOP_PREVIEW.length, Math.floor((this.session.layout.dock.h - y - 40) / (rowH + 3)));
    for (let i = 0; i < rows; i++) {
      const item = SHOP_PREVIEW[i];
      const ry = y + i * (rowH + 3);
      const hot = this.input.over(x + 6, ry, w - 12, rowH);
      if (hot) this.tip = 'Preview only. The shop opens in milestone 2, together with ore and money.';
      this.push((c) => {
        c.nine('ui_inset', x + 6, ry, w - 12, rowH, 4);
        if (hot) c.rect(x + 8, ry + 2, w - 16, rowH - 4, COLORS.white, 0.04);
        c.nine('ui_slot', x + 10, ry + 5, 20, 20, 4);
        c.sprite(`icon_${item.icon}`, x + 12, ry + 7);
        c.text(item.name, x + 35, ry + 5, { font: 'bold' });
        c.text('Lv 0', x + w - 12, ry + 5, { align: 'right', color: COLORS.faint });
        c.text(item.desc, x + 35, ry + 17, { color: COLORS.dim });
      });
      this.button(`shop:${i}`, x + w - 50, ry + 14, 40, 13, item.cost, 'off');
    }
    const ny = y + rows * (rowH + 3) + 4;
    this.push((c) => {
      c.wrap('Preview. Ore, the lift and this shop arrive in milestone 2.', w - 20).forEach((line, i) => {
        c.text(line, x + 10, ny + i * 10, { color: COLORS.faint });
      });
    });
  }

  private displayTab(x: number, y: number, w: number): void {
    const s = this.session;
    const set = s.settings;
    const left = x + 10;
    const inner = w - 20;
    let row = y + 2;
    const label = (text: string): void => {
      const ly = row;
      this.push((c) => c.text(text, left, ly, { font: 'bold', color: COLORS.dim }));
      row += 11;
    };

    label('Graphics quality');
    const q = this.choice(
      'quality', left, row, inner,
      ['Auto', ...QUALITY_ORDER.map((n) => QUALITY_LABEL[n])],
      set.quality === 'auto' ? 0 : QUALITY_ORDER.indexOf(set.quality) + 1,
      [
        'Picks a level from how fast your machine draws.',
        'No shadows or distortion. For older machines.',
        'Shadows from four lights, light dust.',
        'Shadows from eight lights and the flowing dust field.',
        'Everything, with finer shadows.',
      ],
    );
    if (q >= 0) s.setQuality(q === 0 ? 'auto' : QUALITY_ORDER[q - 1]);
    row += 19;

    label('Light');
    const light = this.choice('light', left, row, inner, ['Smooth', 'Banded'], set.banded ? 1 : 0, [
      'Soft gradients of light.',
      'Light in dithered steps, like hand-drawn pixel art.',
    ]);
    if (light >= 0) s.setBanded(light === 1);
    row += 19;

    label('Glow');
    const glow = this.choice('glow', left, row, inner, ['Pixel grid', 'Soft'], set.softGlow ? 1 : 0, [
      'Glow stays on the art-pixel grid.',
      'Glow is smoothed at screen resolution.',
    ]);
    if (glow >= 0) s.setSoftGlow(glow === 1);
    row += 19;

    label('Pixel size');
    const scales = [0, 2, 3, 4];
    const sc = this.choice(
      'scale', left, row, inner,
      scales.map((v) => (v === 0 ? 'Auto' : `${v}x`)),
      Math.max(0, scales.indexOf(set.scale)),
      ['Chosen from the window height.'],
    );
    if (sc >= 0) s.setScale(scales[sc]);
    row += 19;

    label('Screen shake');
    const shakes = [0, 0.5, 1];
    const sh = this.choice('shake', left, row, inner, ['Off', 'Half', 'Full'], shakes.indexOf(set.shake));
    if (sh >= 0) s.setShake(shakes[sh]);
    row += 19;

    label('Sound');
    const snd = this.choice('sound', left, row, inner, ['On', 'Off'], set.muted ? 1 : 0, ['', 'Also the M key.']);
    if (snd >= 0) s.setMuted(snd === 1);
    row += 21;

    const d = s.display;
    const lines = [
      `View ${d.w}x${d.h} at ${d.scale}x`,
      `Quality in use: ${QUALITY_LABEL[s.frame.quality.name]}`,
      `Frame ${s.frameMs.toFixed(1)} ms (${Math.round(1000 / Math.max(1, s.frameMs))} fps)`,
    ];
    const iy = row;
    this.push((c) => lines.forEach((line, i) => c.text(line, left, iy + i * 10, { color: COLORS.faint })));
  }

  // ------------------------------------------------------------ draw

  /** True when the pointer is over a panel rather than the shaft. */
  get hasTip(): boolean {
    return this.tip !== '';
  }

  draw(c: UICanvas, pointerX: number, pointerY: number, viewW: number, viewH: number): void {
    for (const cmd of this.cmds) cmd(c);
    if (this.tip) {
      const lines = c.wrap(this.tip, 150);
      const w = Math.max(...lines.map((l) => c.textWidth(l))) + 12;
      const h = lines.length * 10 + 9;
      let x = pointerX + 12;
      let y = pointerY + 14;
      if (x + w > viewW - 2) x = pointerX - w - 6;
      if (y + h > viewH - 2) y = pointerY - h - 6;
      c.rect(x + 2, y + 2, w, h, COLORS.ink, 0.45);
      c.nine('ui_tip', x, y, w, h, 4);
      lines.forEach((line, i) => c.text(line, x + 6, y + 5 + i * 10));
    }
  }
}
