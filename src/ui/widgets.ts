import type { Gfx } from '../engine/gfx';
import type { Input } from '../engine/input';
import { C } from '../palette';

/** A clickable 9-slice button with normal, hover and pressed states. */
export class Button {
  hover = false;
  /** The press started on this button and the mouse is still held. */
  held = false;

  constructor(
    public x: number,
    public y: number,
    public w: number,
    public h: number,
    public label: string,
    private readonly onClick: () => void,
  ) {}

  update(input: Input): void {
    this.hover = input.over(this.x, this.y, this.w, this.h);
    if (input.pressed && this.hover) this.held = true;
    if (input.released) {
      if (this.held && this.hover) this.onClick();
      this.held = false;
    } else if (!input.down) {
      this.held = false;
    }
  }

  render(g: Gfx): void {
    const down = this.held && this.hover;
    g.nine(down ? 'ui_btn_down' : this.hover ? 'ui_btn_hover' : 'ui_btn', this.x, this.y, this.w, this.h);
    const ty = this.y + Math.floor((this.h - 5) / 2) + (down ? 1 : 0);
    const color = down ? C.silver : this.hover ? C.black : C.white;
    g.text(this.label, this.x + Math.floor(this.w / 2), ty, color, { align: 'center' });
  }
}
