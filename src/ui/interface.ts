import { COLORS, RAMPS, type Color } from '../art/ramps';
import { BIOME_COUNT, TICK_HZ, TILE, WORLD_ROWS } from '../config';
import type { Session } from '../app/session';
import type { Input } from '../engine/input';
import { BIOMES, biomeIndexForRow } from '../game/biomes';
import { formatCash } from '../game/format';
import { UPGRADES, type UpgradeId } from '../game/shop';
import { QUALITY_ORDER, type QualityName } from '../render/quality';
import type { UICanvas } from './canvas';
import type { Rect } from './layout';
import { biomeName, t, unlockText, upgradeBlurb, upgradeEffect, upgradeName, type StringId } from './strings';

type Cmd = (c: UICanvas) => void;
type ButtonStyle = 'normal' | 'on' | 'off';

const QUALITY_LABEL: Record<QualityName, StringId> = {
  low: 'display.quality.low',
  medium: 'display.quality.medium',
  high: 'display.quality.high',
  ultra: 'display.quality.ultra',
};
/** Holding a price button buys again after this many ticks, then at this interval. */
const REPEAT_DELAY = 22;
const REPEAT_EVERY = 5;
const PULSE_TICKS = 14;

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
  private heldTicks = 0;
  private tip = '';
  /** Shop rows that were just bought flash for a few ticks. */
  private readonly pulses = new Map<UpgradeId, number>();
  /** Ticks left in which a second click on "New game" really erases the save. */
  private resetArmed = 0;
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

  /**
   * A price button. Buys on press, and keeps buying while it is held. One
   * that cannot be afforded still reacts, so a click is never silently lost.
   * Returns true on each tick a purchase should be attempted.
   */
  private priceButton(id: string, x: number, y: number, w: number, h: number, label: string, afford: boolean, progress: number): boolean {
    const input = this.input;
    this.rects.set(id, { x, y, w, h });
    const hot = input.over(x, y, w, h);
    let fire = false;
    if (hot && input.pressed) {
      this.pressedId = id;
      this.heldTicks = 0;
      fire = true;
    }
    const held = hot && input.down && this.pressedId === id;
    if (held && !input.pressed) {
      this.heldTicks++;
      if (afford && this.heldTicks >= REPEAT_DELAY && (this.heldTicks - REPEAT_DELAY) % REPEAT_EVERY === 0) fire = true;
    }
    const sprite = !afford ? 'ui_btn_off' : hot ? 'ui_btn_go_hover' : 'ui_btn_go';
    this.push((c) => {
      c.nine(sprite, x, y, w, h, 4);
      // how close the money is, on a thin gauge under the button
      if (!afford) {
        c.rect(x + 1, y + h + 1, w - 2, 1, COLORS.ink, 0.9);
        c.rect(x + 1, y + h + 1, Math.round((w - 2) * progress), 1, COLORS.amber);
      }
      c.text(label, x + Math.floor(w / 2), y + Math.floor((h - 7) / 2) + (held && afford ? 1 : 0), { align: 'center', color: afford ? COLORS.white : COLORS.dim });
    });
    return fire;
  }

  /** Flashes a shop row (called when its line was bought). */
  pulse(id: UpgradeId): void {
    this.pulses.set(id, PULSE_TICKS);
  }

  // ------------------------------------------------------------ build

  build(session: Session): void {
    this.session = session;
    this.input = session.input;
    this.cmds = [];
    this.tip = '';
    this.rects.clear();
    for (const [id, left] of this.pulses) {
      if (left <= 1) this.pulses.delete(id);
      else this.pulses.set(id, left - 1);
    }
    if (this.resetArmed > 0) this.resetArmed--;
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
      c.text(t('hud.depthShort', depth), cx, 27, { font: 'bold', align: 'center', color: COLORS.cream });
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
      this.tip = t('biome.range', biomeName(BIOMES[i].id), i * 100, (i + 1) * 100);
    }
  }

  private hud(): void {
    const s = this.session;
    const sim = s.sim;
    const { play } = s.layout;
    const biome = s.biome;
    const depth = s.depth;
    const cx = play.x + Math.floor(play.w / 2);
    const right = play.x + play.w - 8;
    const lift = sim.lift;

    const cash = formatCash(s.cashShown + 1e-6);
    const pulse = s.cashPulse;
    const load = t('hud.load', lift.load, sim.capacity);
    const fill = Math.min(1, lift.load / sim.capacity);
    const state = t(`hud.lift.${lift.phase}`);
    const name = biomeName(biome.id);
    const cheat = sim.cheatPower;

    // one hint at a time, for whatever the player has not found out yet
    let hint = '';
    if (sim.world.tilesBroken < 6) hint = t('hint.dig');
    else if (sim.earned === 0 && lift.load === 0 && this.strayGem()) hint = t('hint.sweep');
    else if (depth * TILE - lift.restY(sim.world) > 7 * TILE) hint = t('hint.shaft');

    this.push((c) => {
      c.text(name, play.x + 8, 8, { font: 'display', outline: true, color: biome.color });
      c.text(t('hud.depth', depth), play.x + 8, 30, { outline: true });

      // cash, top center
      const w = c.textWidth(cash, 'display') + 21;
      const bump = pulse > 0.6 ? -1 : 0;
      // a plate behind it: near the surface the headframe passes right under this spot
      c.nine('ui_tip', cx - Math.floor(w / 2) - 7, 1, w + 14, 26, 4, COLORS.white, 0.8);
      c.sprite('icon_coin', cx - Math.floor(w / 2), 6 + bump, COLORS.white, 1, pulse * 0.8);
      c.text(cash, cx - Math.floor(w / 2) + 21, 8 + bump, { font: 'display', outline: true, color: pulse > 0.6 ? COLORS.white : COLORS.gold });

      // lift cage, top right
      c.sprite('icon_lift', right - 16, 5);
      c.text(load, right - 20, 10, { font: 'bold', outline: true, align: 'right', color: fill >= 1 ? COLORS.gold : COLORS.cream });
      c.rect(right - 55, 24, 56, 5, COLORS.ink, 0.8);
      c.rect(right - 54, 25, Math.round(54 * fill), 3, lift.phase === 'docked' ? COLORS.gold : COLORS.amber);
      c.text(state, right, 32, { outline: true, align: 'right', color: COLORS.dim });
      if (cheat !== 1) c.text(t('hud.debugPick', cheat), right, 44, { outline: true, align: 'right', color: COLORS.bad });

      if (hint) c.text(hint, cx, play.h - 22, { outline: true, align: 'center' });
    });
  }

  /** Is there ore lying around that nothing is going to collect by itself soon? */
  private strayGem(): boolean {
    const g = this.session.sim.gems;
    for (let i = 0; i < g.count; i++) if (!g.tagged[i] && g.age[i] > 1.5) return true;
    return false;
  }

  private dock(): void {
    const s = this.session;
    const { dock } = s.layout;
    const x = dock.x;
    const w = dock.w;
    this.push((c) => c.nine('ui_panel', x, 0, w, dock.h, 6));

    // tabs
    const tabs: { id: 'shop' | 'display'; label: string; icon: string }[] = [
      { id: 'shop', label: t('tab.shop'), icon: 'icon_coin' },
      { id: 'display', label: t('tab.display'), icon: 'icon_gear' },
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
    const s = this.session;
    const sim = s.sim;
    const rowH = 30;
    UPGRADES.forEach((u, i) => {
      const ry = y + i * (rowH + 3);
      const level = sim.levels[u.id];
      const unlocked = sim.unlocked(u.id);
      const maxed = sim.maxed(u.id);
      const cost = sim.cost(u.id);
      const hot = this.input.over(x + 6, ry, w - 12, rowH);
      const pulse = (this.pulses.get(u.id) ?? 0) / PULSE_TICKS;
      const name = upgradeName(u.id);
      const sub = unlocked ? upgradeBlurb(u.id) : unlockText(u.unlock);
      if (hot) {
        if (!unlocked) this.tip = t('shop.tip.locked', unlockText(u.unlock));
        else if (maxed) this.tip = t('shop.tip.maxed', name, upgradeEffect(u.id, level));
        else this.tip = t('shop.tip.next', upgradeEffect(u.id, level), upgradeEffect(u.id, level + 1));
      }
      this.push((c) => {
        c.nine('ui_inset', x + 6, ry, w - 12, rowH, 4);
        if (hot && unlocked) c.rect(x + 8, ry + 2, w - 16, rowH - 4, COLORS.white, 0.04);
        if (pulse > 0) c.rect(x + 8, ry + 2, w - 16, rowH - 4, COLORS.gold, 0.35 * pulse);
        c.nine('ui_slot', x + 10, ry + 5, 20, 20, 4);
        c.sprite(`icon_${u.icon}`, x + 12, ry + 7, unlocked ? COLORS.white : RAMPS.ui[5], unlocked ? 1 : 0.7);
        c.text(name, x + 35, ry + 5, { font: 'bold', color: unlocked ? COLORS.cream : COLORS.faint });
        if (unlocked) c.text(t('shop.level', level), x + w - 12, ry + 5, { align: 'right', color: level > 0 ? COLORS.gold : COLORS.faint });
        c.text(sub, x + 35, ry + 17, { color: unlocked ? COLORS.dim : COLORS.faint });
      });
      if (!unlocked) return;
      if (maxed) {
        this.button(`shop:${u.id}`, x + w - 52, ry + 14, 42, 13, t('shop.max'), 'off');
        return;
      }
      const progress = Math.max(0, Math.min(1, sim.cash / cost));
      if (this.priceButton(`shop:${u.id}`, x + w - 52, ry + 14, 42, 13, formatCash(cost), sim.canBuy(u.id), progress)) s.buyQueue.push(u.id);
    });

    // what the lift is doing and what is still lying around
    const fy = y + UPGRADES.length * (rowH + 3) + 4;
    if (fy + 34 > s.layout.dock.h) return;
    const lift = sim.lift;
    const loose = sim.gems.totalValue();
    const lines: [string, string][] = [
      [t('shop.onLift'), t('shop.amount', formatCash(lift.value + 1e-6), t('hud.load', lift.load, sim.capacity))],
      [t('shop.loose'), t('shop.amount', formatCash(loose + 1e-6), sim.gems.count)],
      [t('shop.earned'), formatCash(sim.earned + 1e-6)],
    ];
    this.push((c) => {
      lines.forEach(([label, value], i) => {
        c.text(label, x + 10, fy + i * 10, { color: COLORS.faint });
        c.text(value, x + w - 10, fy + i * 10, { align: 'right', color: COLORS.dim });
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

    label(t('display.quality'));
    const q = this.choice(
      'quality', left, row, inner,
      [t('display.quality.auto'), ...QUALITY_ORDER.map((n) => t(QUALITY_LABEL[n]))],
      set.quality === 'auto' ? 0 : QUALITY_ORDER.indexOf(set.quality) + 1,
      [
        t('display.quality.auto.tip'),
        t('display.quality.low.tip'),
        t('display.quality.medium.tip'),
        t('display.quality.high.tip'),
        t('display.quality.ultra.tip'),
      ],
    );
    if (q >= 0) s.setQuality(q === 0 ? 'auto' : QUALITY_ORDER[q - 1]);
    row += 19;

    label(t('display.light'));
    const light = this.choice('light', left, row, inner, [t('display.light.smooth'), t('display.light.banded')], set.banded ? 1 : 0, [
      t('display.light.smooth.tip'),
      t('display.light.banded.tip'),
    ]);
    if (light >= 0) s.setBanded(light === 1);
    row += 19;

    label(t('display.glow'));
    const glow = this.choice('glow', left, row, inner, [t('display.glow.grid'), t('display.glow.soft')], set.softGlow ? 1 : 0, [
      t('display.glow.grid.tip'),
      t('display.glow.soft.tip'),
    ]);
    if (glow >= 0) s.setSoftGlow(glow === 1);
    row += 19;

    label(t('display.scale'));
    const scales = [0, 2, 3, 4];
    const sc = this.choice(
      'scale', left, row, inner,
      scales.map((v) => (v === 0 ? t('display.scale.auto') : t('display.scale.times', v))),
      Math.max(0, scales.indexOf(set.scale)),
      [t('display.scale.auto.tip')],
    );
    if (sc >= 0) s.setScale(scales[sc]);
    row += 19;

    label(t('display.shake'));
    const shakes = [0, 0.5, 1];
    const sh = this.choice('shake', left, row, inner, [t('display.shake.off'), t('display.shake.half'), t('display.shake.full')], shakes.indexOf(set.shake));
    if (sh >= 0) s.setShake(shakes[sh]);
    row += 19;

    label(t('display.sound'));
    const snd = this.choice('sound', left, row, inner, [t('display.sound.on'), t('display.sound.off')], set.muted ? 1 : 0, ['', t('display.sound.off.tip')]);
    if (snd >= 0) s.setMuted(snd === 1);
    row += 21;

    label(t('display.save'));
    if (s.store) {
      const half = Math.floor((inner - 2) / 2);
      if (this.button('save:now', left, row, half, 13, t('display.save.now'), 'normal', t('display.save.now.tip'))) s.save();
      const armed = this.resetArmed > 0;
      if (this.button('save:reset', left + half + 2, row, half, 13, t(armed ? 'display.save.confirm' : 'display.save.reset'), armed ? 'on' : 'normal', t('display.save.reset.tip'))) {
        if (armed) {
          s.resetGame();
          this.resetArmed = 0;
        } else {
          this.resetArmed = 3 * TICK_HZ;
        }
      }
    } else {
      const ny = row;
      this.push((c) => c.text(t('display.save.none'), left, ny + 2, { color: COLORS.faint }));
    }
    row += 20;

    const d = s.display;
    const lines = [
      s.store ? t('display.info.saved', Math.floor((s.ticks - s.savedAtTick) / TICK_HZ)) : t('display.info.unsaved'),
      t('display.info.view', d.w, d.h, d.scale),
      t('display.info.quality', t(QUALITY_LABEL[s.frame.quality.name])),
      t('display.info.frame', s.frameMs.toFixed(1), Math.round(1000 / Math.max(1, s.frameMs))),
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
