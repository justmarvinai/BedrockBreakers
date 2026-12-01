import { COLORS, RAMPS, type Color } from '../art/ramps';
import type { Session } from '../app/session';
import { ACTIONS, NOTATIONS, RESERVED_KEYS, type ActionId, type Settings } from '../app/settings';
import { measure } from '../art/font';
import { MIN_W, TICK_DT, VERSION } from '../config';
import { TITLE_SURFACE_AT } from '../view/camera';
import type { Input } from '../engine/input';
import { biomeForRow } from '../game/biomes';
import { formatCash } from '../game/format';
import { SLOTS, exportSave, importSave, clearSave, slotSummary, type SlotSummary } from '../game/save';
import { QUALITY_ORDER } from '../render/quality';
import { wrapText, type UICanvas } from './canvas';
import type { Rect } from './layout';
import { actionName, agoText, biomeName, keyLabel, playTimeText, t, type StringId } from './strings';

/** The screens of the shell. A stack: Back returns to the one underneath. */
export type MenuScreen = 'title' | 'slots' | 'pause' | 'settings';
type SettingsPage = 'graphics' | 'audio' | 'game' | 'controls';
const PAGES: readonly SettingsPage[] = ['graphics', 'audio', 'game', 'controls'];
type ButtonStyle = 'normal' | 'go' | 'on' | 'off' | 'bad';

const QUALITY_LABEL: Record<string, StringId> = {
  low: 'display.quality.low',
  medium: 'display.quality.medium',
  high: 'display.quality.high',
  ultra: 'display.quality.ultra',
};
/** Pixel sizes offered besides Auto (each only where it fits the window). */
const SCALES = [2, 3, 4, 5, 6];
/** The smallest view height the game is laid out for. */
const MIN_H = 300;
const NOTE_SECONDS = 3.5;
const BTN_H = 15;

/**
 * The game's shell: the title over the live mine, the save slots, the pause
 * menu and the settings. Immediate mode like the interface: built every
 * tick from the session's state, drawn later from the commands it pushed.
 * While a screen is open the interface gets no input; whether the run waits
 * is `pauses`.
 */
export class Menus {
  private stack: MenuScreen[] = [];
  private slotMode: 'new' | 'load' = 'load';
  private page: SettingsPage = 'graphics';
  private confirm: { text: string; yes: string; action: () => void } | null = null;
  /** The action waiting for a key to be bound to it. */
  private binding: ActionId | null = null;
  private note: { text: string; age: number; bad: boolean } | null = null;
  /** The slot screen's summaries: read from storage when it opens and after every change, not every tick. */
  private summaries: SlotSummary[] = [];
  private cmds: ((c: UICanvas) => void)[] = [];
  private tip = '';
  private pressedId = '';
  private dragging = '';
  private age = 0;
  /** Credits rolled from the title return to it. */
  titleAfterCredits = false;
  private session!: Session;
  private input!: Input;
  private rects!: Map<string, Rect>;

  get screen(): MenuScreen | null {
    return this.stack[this.stack.length - 1] ?? null;
  }

  get isOpen(): boolean {
    return this.stack.length > 0;
  }

  /** A key is being bound: it does nothing else this tick. */
  get listening(): boolean {
    return this.binding !== null;
  }

  /** The title (and the credits rolled from it) hides the interface: only the mine shows behind it. */
  get hidesInterface(): boolean {
    return this.stack.includes('title') || this.titleAfterCredits;
  }

  /** Does the run wait? Under the title and the slots always; under the pause menu and the settings unless the player says no. */
  pauses(settings: Settings): boolean {
    if (!this.isOpen) return false;
    if (this.stack.includes('title') || this.screen === 'slots') return true;
    return settings.pauseInMenus;
  }

  open(screen: MenuScreen): void {
    this.stack.push(screen);
    this.age = 0;
    this.confirm = null;
    this.binding = null;
  }

  /** Closes the screen on top (or a dialog on it). */
  back(): void {
    if (this.confirm) {
      this.confirm = null;
      return;
    }
    if (this.binding) {
      this.binding = null;
      return;
    }
    this.stack.pop();
    this.age = 0;
    this.dragging = '';
  }

  closeAll(): void {
    this.stack.length = 0;
    this.confirm = null;
    this.binding = null;
    this.dragging = '';
  }

  /** Back at the title (from the pause menu, after credits): over the surface of the mine. */
  toTitle(session: Session): void {
    this.closeAll();
    this.open('title');
    session.cameraToSurface();
  }

  private notify(text: string, bad = false): void {
    this.note = text ? { text, age: 0, bad } : null;
  }

  private readSlots(): void {
    const store = this.session.store;
    this.summaries = [];
    for (let i = 1; i <= SLOTS; i++) this.summaries.push(store ? slotSummary(store, i) : { slot: i, empty: true, broken: false, depth: 0, cash: 0, shifts: 0, runSeconds: 0, savedAt: 0, heartBroken: false });
  }

  /**
   * Escape and the key being bound, before the interface reads its input
   * (it gets none while a screen is open). `canPause`: nothing else would
   * take this Escape (an aimed ability, a panel of the interface).
   */
  keys(session: Session, canPause: boolean): void {
    this.session = session;
    const input = session.input;
    if (this.binding) {
      const code = input.anyKeyPressed();
      if (code === 'Escape') {
        this.binding = null;
        return;
      }
      if (code && !RESERVED_KEYS.has(code)) {
        const took = session.bindKey(this.binding, code);
        this.notify(took ? t('settings.keys.moved', keyLabel(code), actionName(took)) : '');
        this.binding = null;
      }
      return;
    }
    if (!input.keyPressed('Escape')) return;
    if (this.isOpen) {
      // the title has nothing to go back to
      if (this.screen === 'title' && !this.confirm) return;
      this.back();
      session.audio.click();
    } else if (canPause) {
      this.open('pause');
      session.audio.click();
    }
  }

  build(session: Session, rects: Map<string, Rect>): void {
    this.session = session;
    this.input = session.input;
    this.rects = rects;
    this.cmds = [];
    this.tip = '';
    this.age += TICK_DT;
    if (this.note) {
      this.note.age += TICK_DT;
      if (this.note.age > NOTE_SECONDS) this.note = null;
    }
    if (!this.input.down) this.dragging = '';
    if (!this.isOpen) return;
    // the screens under the top one are drawn too (dimmed), but only the top one answers
    const top = this.screen;
    if (this.stack.includes('title') && top !== 'title') this.dimAll(0.25);
    if (top === 'title') this.title();
    else if (top === 'slots') this.slots();
    else if (top === 'pause') this.pause();
    else if (top === 'settings') this.settings();
    if (this.confirm) this.dialog();
    if (!this.input.down && !this.input.released) this.pressedId = '';
  }

  draw(c: UICanvas, pointerX: number, pointerY: number, viewW: number, viewH: number): void {
    for (const cmd of this.cmds) cmd(c);
    if (!this.tip) return;
    const lines = c.wrap(this.tip, 170);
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

  // ------------------------------------------------------------ widgets

  private push(cmd: (c: UICanvas) => void): void {
    this.cmds.push(cmd);
  }

  private dimAll(alpha: number): void {
    const { w, h } = this.session.display;
    this.push((c) => c.rect(0, 0, w, h, COLORS.ink, alpha));
  }

  private panel(x: number, y: number, w: number, h: number, title: string): void {
    this.push((c) => {
      c.rect(x + 3, y + 3, w, h, COLORS.ink, 0.5);
      c.nine('ui_panel', x, y, w, h, 6);
      c.text(title, x + Math.floor(w / 2), y + 9, { font: 'bold', align: 'center', color: COLORS.gold });
    });
  }

  private button(id: string, x: number, y: number, w: number, h: number, label: string, style: ButtonStyle = 'normal', tip = ''): boolean {
    const input = this.input;
    // while a dialog is up, only its own buttons answer
    const live = !this.confirm || id.startsWith('confirm:');
    this.rects.set(id, { x, y, w, h });
    const hot = live && input.over(x, y, w, h);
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
    } else if (style === 'go') {
      sprite = hot ? 'ui_btn_go_hover' : 'ui_btn_go';
      color = COLORS.white;
    } else if (style === 'bad') {
      sprite = hot ? 'ui_btn_bad_hover' : 'ui_btn_bad';
      color = COLORS.white;
    } else if (down) sprite = 'ui_btn_down';
    else if (hot) sprite = 'ui_btn_hover';
    this.push((c) => {
      c.nine(sprite, x, y, w, h, 4);
      c.text(label, x + Math.floor(w / 2), y + Math.floor((h - 7) / 2) + (down ? 1 : 0), { align: 'center', color });
    });
    if (clicked) this.session.audio.click();
    return clicked;
  }

  /** A row of mutually exclusive buttons. Returns the newly chosen index, or -1. `off`: choices that cannot be taken. */
  private choice(id: string, x: number, y: number, w: number, labels: string[], selected: number, tips: string[] = [], off: boolean[] = []): number {
    const gap = 2;
    const bw = Math.floor((w - gap * (labels.length - 1)) / labels.length);
    let picked = -1;
    labels.forEach((label, i) => {
      const style: ButtonStyle = i === selected ? 'on' : off[i] ? 'off' : 'normal';
      if (this.button(`${id}:${i}`, x + i * (bw + gap), y, bw, 13, label, style, tips[i] ?? '') && i !== selected) picked = i;
    });
    return picked;
  }

  /** A 0..1 slider in steps of 5 %, set by clicking or dragging along it. */
  private slider(id: string, x: number, y: number, w: number, value: number, set: (v: number) => void, tip = ''): void {
    const input = this.input;
    const h = 11;
    this.rects.set(id, { x, y, w, h });
    const live = !this.confirm;
    const hot = live && input.over(x - 2, y - 2, w + 4, h + 4);
    if (hot && tip) this.tip = tip;
    if (hot && input.pressed) this.dragging = id;
    let v = value;
    if (this.dragging === id && input.down) {
      v = Math.round(Math.min(1, Math.max(0, (input.x - x) / (w - 1))) * 20) / 20;
      if (v !== value) set(v);
    }
    const fill = Math.round((w - 4) * v);
    const label = v <= 0 ? t('display.volume.off') : t('display.volume.pct', Math.round(v * 100));
    this.push((c) => {
      c.nine('ui_bar', x, y + 2, w, 7, 3);
      if (fill > 0) c.rect(x + 2, y + 4, fill, 3, hot || this.dragging === id ? COLORS.gold : RAMPS.brass[3]);
      c.nine(hot ? 'ui_btn_hover' : 'ui_btn', x + 2 + fill - 3, y, 7, h, 3);
      c.text(label, x + w + 6, y + 2, { color: COLORS.dim });
    });
  }

  // ------------------------------------------------------------ the title

  private title(): void {
    const s = this.session;
    const W = s.display.w;
    const H = s.display.h;
    const logo = s.assets.rect('logo');
    const lx = Math.floor((W - logo.w) / 2);
    const ly = Math.max(8, Math.floor(H * 0.06));
    // the camera holds the surface across the middle: the logo in the sky above the headframe, the menu on the ground
    const ground = Math.round(H * TITLE_SURFACE_AT);
    const fade = Math.min(1, this.age / 0.8);
    this.push((c) => {
      c.rect(0, ground, W, H - ground, COLORS.ink, 0.35);
      c.rect(0, ground + 24, W, H - ground - 24, COLORS.ink, 0.25);
      c.sprite('logo', lx, ly - Math.round((1 - fade) * 6), COLORS.white, fade);
    });
    const bw = 136;
    const x = Math.floor((W - bw) / 2);
    let y = ground + 12;
    const step = BTN_H + 5;
    if (this.summaries.length === 0) this.readSlots();
    const current = this.summaries[s.slot - 1];
    const any = this.summaries.some((m) => !m.empty);
    if (current && !current.empty) {
      const where = t('title.continue.tip', s.slot, current.depth, biomeName(biomeForRow(Math.max(0, current.depth - 1)).id), formatCash(current.cash));
      if (this.button('title:continue', x, y, bw, BTN_H, t('title.continue'), 'go', where)) this.continueRun();
      y += step;
    }
    if (this.button('title:new', x, y, bw, BTN_H, t('title.new'), any ? 'normal' : 'go')) this.newGame();
    y += step;
    if (this.button('title:load', x, y, bw, BTN_H, t('title.load'), any ? 'normal' : 'off')) this.openSlots('load');
    y += step;
    if (this.button('title:settings', x, y, bw, BTN_H, t('title.settings'))) this.open('settings');
    y += step;
    if (this.button('title:credits', x, y, bw, BTN_H, t('title.credits'))) this.rollCredits();
    y += step;
    if (s.host.canQuit && this.button('title:quit', x, y, bw, BTN_H, t('title.quit'))) s.host.quit();
    const version = t('title.version', VERSION);
    this.push((c) => c.text(version, W - 6, H - 12, { align: 'right', color: COLORS.faint }));
    this.drawNote(Math.floor(W / 2), H - 24);
  }

  private continueRun(): void {
    this.closeAll();
    this.session.camera.home(this.session.display.h);
  }

  /** New Game: straight into slot 1 when no slot holds a game; otherwise the player picks a slot. */
  private newGame(): void {
    if (this.summaries.every((m) => m.empty)) {
      this.startIn(1);
      return;
    }
    this.openSlots('new');
  }

  private startIn(slot: number): void {
    const s = this.session;
    s.newGame(slot);
    this.closeAll();
    s.camera.snap(s.display.h);
  }

  private openSlots(mode: 'new' | 'load'): void {
    this.slotMode = mode;
    this.readSlots();
    this.open('slots');
  }

  private rollCredits(): void {
    this.closeAll();
    this.titleAfterCredits = true;
    this.session.rollCredits();
  }

  // ------------------------------------------------------------ the save slots

  private slots(): void {
    const s = this.session;
    const W = s.display.w;
    const H = s.display.h;
    const pw = Math.min(400, W - 16);
    const rowH = 54;
    const ph = 30 + SLOTS * (rowH + 4) + 38;
    const px = Math.floor((W - pw) / 2);
    const py = Math.floor((H - ph) / 2);
    this.dimAll(0.45);
    this.panel(px, py, pw, ph, t(this.slotMode === 'new' ? 'slots.new' : 'slots.load'));
    const store = s.store;
    this.summaries.forEach((m, i) => {
      const slot = i + 1;
      const ry = py + 24 + i * (rowH + 4);
      const lines: string[] = [];
      if (m.empty) lines.push(t(m.broken ? 'slots.broken' : 'slots.empty'));
      else {
        lines.push(t('slots.depth', m.depth, biomeName(biomeForRow(Math.max(0, m.depth - 1)).id)));
        lines.push(m.shifts > 0 ? t('slots.cash.shifts', formatCash(m.cash), m.shifts) : t('slots.cash', formatCash(m.cash)));
        lines.push(t('slots.time', playTimeText(m.runSeconds), agoText(Date.now() - m.savedAt)));
      }
      const playing = slot === s.slot && !m.empty;
      this.push((c) => {
        c.nine('ui_inset', px + 8, ry, pw - 16, rowH, 4);
        c.text(t('slots.slot', slot), px + 14, ry + 5, { font: 'bold', color: m.empty ? COLORS.dim : COLORS.cream });
        if (playing) c.text(t('slots.playing'), px + 14 + c.textWidth(t('slots.slot', slot), 'bold') + 6, ry + 5, { color: COLORS.gold });
        lines.forEach((line, k) => c.text(line, px + 14, ry + 17 + k * 10, { color: m.empty ? COLORS.faint : COLORS.dim }));
      });
      const sw = 40;
      const bw = 3 * sw + 4;
      const bx = px + pw - 14 - bw;
      if (this.slotMode === 'new') {
        const label = t(m.empty ? 'slots.start' : 'slots.overwrite');
        if (this.button(`slot:${slot}:play`, bx, ry + 5, bw, BTN_H, label, m.empty ? 'go' : 'normal')) {
          if (m.empty) this.startIn(slot);
          else this.ask(t('slots.confirm.overwrite', slot), t('slots.overwrite'), () => this.startIn(slot));
        }
      } else if (this.button(`slot:${slot}:play`, bx, ry + 5, bw, BTN_H, t('slots.play'), m.empty ? 'off' : 'go')) {
        s.openSlot(slot);
        this.closeAll();
        s.camera.snap(s.display.h);
      }
      const sy = ry + rowH - BTN_H - 5;
      if (this.button(`slot:${slot}:export`, bx, sy, sw, BTN_H - 2, t('slots.export'), m.empty || !store ? 'off' : 'normal', t('slots.export.tip'))) this.exportSlot(slot);
      if (this.button(`slot:${slot}:import`, bx + sw + 2, sy, sw, BTN_H - 2, t('slots.import'), store ? 'normal' : 'off', t('slots.import.tip'))) this.importSlot(slot, m.empty);
      if (this.button(`slot:${slot}:delete`, bx + 2 * (sw + 2), sy, sw, BTN_H - 2, t('slots.delete'), m.empty || !store ? 'off' : 'normal', t('slots.delete.tip'))) {
        this.ask(t('slots.confirm.delete', slot), t('slots.delete'), () => this.deleteSlot(slot));
      }
    });
    this.drawNote(Math.floor(W / 2), py + ph - 33);
    if (this.button('slots:back', px + Math.floor((pw - 70) / 2), py + ph - 20, 70, BTN_H, t('menu.back'))) this.back();
  }

  private exportSlot(slot: number): void {
    const s = this.session;
    if (!s.store) return;
    if (slot === s.slot) s.save();
    const text = exportSave(s.store, slot);
    if (!text) return;
    s.host.saveFile(t('slots.file', slot), text);
    this.notify(t('slots.exported', slot));
  }

  private importSlot(slot: number, empty: boolean): void {
    const go = (): void => {
      const s = this.session;
      if (!s.store) return;
      void s.host.openFile('.json,application/json,text/plain').then((text) => {
        if (text === null || !s.store) return;
        if (!importSave(s.store, slot, text)) {
          this.notify(t('slots.import.bad'), true);
          return;
        }
        // the slot being played now holds the imported run: open it
        if (slot === s.slot) s.openSlot(slot);
        this.readSlots();
        this.notify(t('slots.imported', slot));
      });
    };
    if (empty) go();
    else this.ask(t('slots.confirm.import', slot), t('slots.import'), go);
  }

  private deleteSlot(slot: number): void {
    const s = this.session;
    if (!s.store) return;
    clearSave(s.store, slot);
    // the run on screen loses its save: a fresh, unsaved run takes its place
    if (slot === s.slot) s.discardRun();
    this.readSlots();
    this.notify(t('slots.deleted', slot));
  }

  // ------------------------------------------------------------ pause

  private pause(): void {
    const s = this.session;
    const H = s.display.h;
    const { play } = s.layout;
    const pw = 160;
    const items = s.host.canQuit ? 5 : 4;
    const ph = 30 + items * (BTN_H + 5) + 18;
    const px = play.x + Math.floor((play.w - pw) / 2);
    const py = Math.floor((H - ph) / 2);
    this.dimAll(0.5);
    this.panel(px, py, pw, ph, t(s.settings.pauseInMenus ? 'pause.title' : 'pause.running'));
    const bx = px + 12;
    const bw = pw - 24;
    let y = py + 24;
    const step = BTN_H + 5;
    if (this.button('pause:resume', bx, y, bw, BTN_H, t('pause.resume'), 'go')) this.closeAll();
    y += step;
    if (this.button('pause:settings', bx, y, bw, BTN_H, t('title.settings'))) this.open('settings');
    y += step;
    if (this.button('pause:save', bx, y, bw, BTN_H, t('pause.save'), s.store ? 'normal' : 'off', s.store ? t('pause.save.tip') : t('display.save.none'))) {
      this.notify(s.save() ? t('pause.saved', s.slot) : t('pause.notSaved'), !s.store);
    }
    y += step;
    if (this.button('pause:title', bx, y, bw, BTN_H, t('pause.toTitle'), 'normal', t('pause.toTitle.tip'))) {
      s.save();
      this.readSlots();
      this.toTitle(s);
    }
    y += step;
    if (s.host.canQuit && this.button('pause:quit', bx, y, bw, BTN_H, t('title.quit'))) {
      s.save();
      s.host.quit();
    }
    if (this.note) this.drawNote(px + Math.floor(pw / 2), py + ph - 13);
    else {
      const slotLine = s.store ? t('pause.slot', s.slot) : t('display.info.unsaved');
      this.push((c) => c.text(slotLine, px + Math.floor(pw / 2), py + ph - 13, { align: 'center', color: COLORS.faint }));
    }
  }

  // ------------------------------------------------------------ settings

  private settings(): void {
    const s = this.session;
    const W = s.display.w;
    const H = s.display.h;
    const pw = Math.min(420, W - 16);
    const ph = Math.min(272, H - 16);
    const px = Math.floor((W - pw) / 2);
    const py = Math.floor((H - ph) / 2);
    this.dimAll(this.stack.includes('title') ? 0.35 : 0.5);
    this.panel(px, py, pw, ph, t('settings.title'));
    // the pages
    const tw = Math.floor((pw - 24 - 6) / PAGES.length);
    PAGES.forEach((pg, i) => {
      const on = this.page === pg;
      const tx = px + 12 + i * (tw + 2);
      if (this.button(`settings:page:${pg}`, tx, py + 22, tw, 14, t(`settings.page.${pg}`), on ? 'on' : 'normal') && !on) {
        this.page = pg;
        this.binding = null;
      }
    });
    const area = { x: px + 14, y: py + 44, w: pw - 28, h: ph - 44 - 26 };
    if (this.page === 'graphics') this.graphicsPage(area);
    else if (this.page === 'audio') this.audioPage(area);
    else if (this.page === 'game') this.gamePage(area);
    else this.controlsPage(area);
    this.drawNote(Math.floor(W / 2), py + ph - 33);
    if (this.button('settings:back', px + Math.floor((pw - 70) / 2), py + ph - 20, 70, BTN_H, t('menu.back'))) this.back();
  }

  /** A row's label on the left; returns where its control starts. */
  private label(area: Rect, y: number, text: string, tip = ''): number {
    const x = area.x;
    this.push((c) => c.text(text, x, y + 3, { color: COLORS.dim }));
    if (tip && this.input.over(x, y, 100, 13)) this.tip = tip;
    return x + 104;
  }

  private graphicsPage(area: Rect): void {
    const s = this.session;
    const set = s.settings;
    const cw = area.w - 104;
    let y = area.y;
    const row = 18;
    let cx = this.label(area, y, t('display.quality'));
    const q = this.choice(
      'settings:quality', cx, y, cw,
      [t('display.quality.auto'), ...QUALITY_ORDER.map((n) => t(QUALITY_LABEL[n]))],
      set.quality === 'auto' ? 0 : QUALITY_ORDER.indexOf(set.quality) + 1,
      [t('display.quality.auto.tip'), t('display.quality.low.tip'), t('display.quality.medium.tip'), t('display.quality.high.tip'), t('display.quality.ultra.tip')],
    );
    if (q >= 0) s.setQuality(q === 0 ? 'auto' : QUALITY_ORDER[q - 1]);
    y += row;
    cx = this.label(area, y, t('display.scale'), t('settings.scale.tip'));
    // a size that would leave the view too small for the shaft and the panels is refused
    const d = s.display;
    const fits = (n: number): boolean => Math.ceil(d.deviceW / n) >= MIN_W && Math.ceil(d.deviceH / n) >= MIN_H;
    const sizes = [0, ...SCALES];
    const sc = this.choice(
      'settings:scale', cx, y, cw,
      sizes.map((v) => (v === 0 ? t('display.scale.auto') : t('display.scale.times', v))),
      Math.max(0, sizes.indexOf(set.scale)),
      [t('display.scale.auto.tip')],
      sizes.map((v) => v > 0 && !fits(v)),
    );
    if (sc >= 0 && (sizes[sc] === 0 || fits(sizes[sc]))) s.setScale(sizes[sc]);
    y += row;
    cx = this.label(area, y, t('display.light'));
    const light = this.choice('settings:light', cx, y, cw, [t('display.light.smooth'), t('display.light.banded')], set.banded ? 1 : 0, [t('display.light.smooth.tip'), t('display.light.banded.tip')]);
    if (light >= 0) s.setBanded(light === 1);
    y += row;
    cx = this.label(area, y, t('display.glow'));
    const glow = this.choice('settings:glow', cx, y, cw, [t('display.glow.grid'), t('display.glow.soft')], set.softGlow ? 1 : 0, [t('display.glow.grid.tip'), t('display.glow.soft.tip')]);
    if (glow >= 0) s.setSoftGlow(glow === 1);
    y += row;
    cx = this.label(area, y, t('display.shake'), t('settings.shake.tip'));
    this.slider('settings:shake', cx, y, cw - 40, set.shake, (v) => s.setShake(v), t('settings.shake.tip'));
    y += row;
    cx = this.label(area, y, t('settings.flash'), t('settings.flash.tip'));
    this.slider('settings:flash', cx, y, cw - 40, set.flash, (v) => s.setFlash(v), t('settings.flash.tip'));
    y += row;
    cx = this.label(area, y, t('settings.distortion'), t('settings.distortion.tip'));
    const dist = this.choice('settings:distortion', cx, y, cw, [t('menu.on'), t('menu.off')], set.distortion ? 0 : 1);
    if (dist >= 0) s.setDistortion(dist === 0);
    y += row;
    cx = this.label(area, y, t('settings.fullscreen'), t('settings.fullscreen.tip'));
    const full = s.host.isFullscreen();
    const fs = this.choice('settings:fullscreen', cx, y, cw, [t('menu.on'), t('menu.off')], full ? 0 : 1);
    if (fs >= 0) s.host.setFullscreen(fs === 0);
    y += row + 4;
    // what the screen is doing: the size of the view, the quality in use, the frame time
    const info = [
      t('display.info.view', d.w, d.h, d.scale),
      t('display.info.quality', t(QUALITY_LABEL[s.frame.quality.name])),
      t('display.info.frame', s.frameMs.toFixed(1), Math.round(1000 / Math.max(1, s.frameMs))),
    ].join('   ');
    const iy = y;
    this.push((c) => c.text(info, area.x, iy, { color: COLORS.faint }));
  }

  private audioPage(area: Rect): void {
    const s = this.session;
    const set = s.settings;
    const cw = area.w - 104;
    let y = area.y;
    const row = 20;
    let cx = this.label(area, y, t('settings.master'));
    this.slider('settings:master', cx, y, cw - 40, set.master, (v) => s.setMaster(v));
    y += row;
    for (const bus of ['effects', 'music', 'ambience'] as const) {
      cx = this.label(area, y, t(`display.volume.${bus}`), t(`display.volume.${bus}.tip`));
      this.slider(`settings:${bus}`, cx, y, cw - 40, set[bus], (v) => s.setVolume(bus, v), t(`display.volume.${bus}.tip`));
      y += row;
    }
    const muteTip = t('display.sound.off.tip', s.keyName('mute'));
    cx = this.label(area, y, t('display.sound'), muteTip);
    const snd = this.choice('settings:sound', cx, y, cw, [t('display.sound.on'), t('display.sound.off')], set.muted ? 1 : 0, ['', muteTip]);
    if (snd >= 0) s.setMuted(snd === 1);
  }

  private gamePage(area: Rect): void {
    const s = this.session;
    const set = s.settings;
    const cw = area.w - 104;
    let y = area.y;
    const row = 20;
    let cx = this.label(area, y, t('settings.notation'), t('settings.notation.tip'));
    const nt = this.choice(
      'settings:notation', cx, y, cw,
      NOTATIONS.map((n) => t(`settings.notation.${n}`)),
      NOTATIONS.indexOf(set.notation),
      NOTATIONS.map((n) => t(`settings.notation.${n}.tip`)),
    );
    if (nt >= 0) s.setNotation(NOTATIONS[nt]);
    y += row;
    cx = this.label(area, y, t('settings.pause'), t('settings.pause.tip'));
    const pz = this.choice('settings:pause', cx, y, cw, [t('settings.pause.wait'), t('settings.pause.run')], set.pauseInMenus ? 0 : 1, [t('settings.pause.tip')]);
    if (pz >= 0) s.setPauseInMenus(pz === 0);
    y += row;
    cx = this.label(area, y, t('settings.prompts'), t('settings.prompts.tip'));
    const half = Math.floor((cw - 2) / 2);
    const pr = this.choice('settings:prompts', cx, y, half, [t('menu.on'), t('menu.off')], set.prompts ? 0 : 1, [t('settings.prompts.tip')]);
    if (pr >= 0) s.setPrompts(pr === 0);
    if (this.button('settings:prompts:restart', cx + half + 2, y, half, 13, t('settings.prompts.restart'), 'normal', t('settings.prompts.restart.tip'))) {
      s.restartPrompts();
      this.notify(t('settings.prompts.restarted'));
    }
    y += row;
    const info = wrapText(t('settings.autosave'), area.w);
    this.push((c) => info.forEach((line, i) => c.text(line, area.x, y + 6 + i * 10, { color: COLORS.faint })));
  }

  private controlsPage(area: Rect): void {
    const s = this.session;
    const keys = s.settings.keys;
    const row = 15;
    const half = Math.ceil(ACTIONS.length / 2);
    const colW = Math.floor((area.w - 8) / 2);
    ACTIONS.forEach((action, i) => {
      const col = i < half ? 0 : 1;
      const x = area.x + col * (colW + 8);
      const y = area.y + (i % half) * row;
      const listening = this.binding === action;
      const room = colW - 48 - 8 - measure(actionName(action));
      let text = listening ? t('settings.keys.press') : keys[action].length > 0 ? keys[action].map(keyLabel).join(', ') : t('settings.keys.none');
      if (measure(text) > room && keys[action].length > 0 && !listening) text = keyLabel(keys[action][0]);
      this.push((c) => {
        c.text(actionName(action), x, y + 3, { color: COLORS.dim });
        c.text(text, x + colW - 48, y + 3, { align: 'right', color: listening ? COLORS.gold : COLORS.cream });
      });
      if (this.button(`settings:key:${action}`, x + colW - 44, y, 44, 13, t(listening ? 'settings.keys.cancel' : 'settings.keys.change'), listening ? 'on' : 'normal')) {
        this.binding = listening ? null : action;
      }
    });
    const fy = area.y + half * row + 6;
    const fixed = wrapText(t('settings.keys.fixed'), area.w);
    this.push((c) => fixed.forEach((line, i) => c.text(line, area.x, fy + i * 10, { color: COLORS.faint })));
    if (this.button('settings:keys:reset', area.x, fy + fixed.length * 10 + 4, 90, 13, t('settings.keys.reset'))) {
      s.resetKeys();
      this.binding = null;
      this.notify(t('settings.keys.wasReset'));
    }
  }

  // ------------------------------------------------------------ dialogs and notes

  private ask(text: string, yes: string, action: () => void): void {
    this.confirm = { text, yes, action };
  }

  private dialog(): void {
    const q = this.confirm;
    if (!q) return;
    const s = this.session;
    const W = s.display.w;
    const H = s.display.h;
    const pw = 230;
    const lines = wrapText(q.text, pw - 24);
    const ph = 34 + lines.length * 10 + 24;
    const px = Math.floor((W - pw) / 2);
    const py = Math.floor((H - ph) / 2);
    this.dimAll(0.4);
    this.panel(px, py, pw, ph, t('menu.sure'));
    this.push((c) => lines.forEach((line, i) => c.text(line, px + Math.floor(pw / 2), py + 24 + i * 10, { align: 'center', color: COLORS.cream })));
    const by = py + ph - 22;
    if (this.button('confirm:yes', px + Math.floor(pw / 2) - 74, by, 70, BTN_H, q.yes, 'bad')) {
      this.confirm = null;
      q.action();
    } else if (this.button('confirm:no', px + Math.floor(pw / 2) + 4, by, 70, BTN_H, t('menu.cancel'))) this.confirm = null;
  }

  private drawNote(cx: number, y: number): void {
    const n = this.note;
    if (!n) return;
    const alpha = Math.min(1, (NOTE_SECONDS - n.age) / 0.5);
    this.push((c) => c.text(n.text, cx, y, { align: 'center', outline: true, color: n.bad ? COLORS.bad : COLORS.good, alpha }));
  }
}
