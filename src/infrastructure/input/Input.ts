/**
 * Keyboard + touch joystick. Produces a normalised movement vector in screen
 * space (x = right, y = up) plus button states. Knows nothing about the world.
 */
export interface InputState {
  readonly x: number;
  readonly y: number;
  readonly boost: boolean;
}

type Command = 'jump' | 'interact' | 'map' | 'escape';

const MOVE: Record<string, [number, number]> = {
  KeyW: [0, 1],
  ArrowUp: [0, 1],
  KeyS: [0, -1],
  ArrowDown: [0, -1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

const COMMANDS: Record<string, Command> = {
  Space: 'jump',
  KeyE: 'interact',
  Enter: 'interact',
  KeyM: 'map',
  Escape: 'escape',
};

export class Input {
  private readonly keys = new Set<string>();
  private readonly handlers = new Map<Command, Set<() => void>>();
  private stick = { x: 0, y: 0 };
  private stickPointer: number | null = null;
  private stickOrigin = { x: 0, y: 0 };
  enabled = false;
  private readonly abort = new AbortController();

  constructor(joystick: HTMLElement | null) {
    const opts = { signal: this.abort.signal };
    window.addEventListener('keydown', (e) => this.onKey(e, true), opts);
    window.addEventListener('keyup', (e) => this.onKey(e, false), opts);
    window.addEventListener('blur', () => this.keys.clear(), opts);
    if (joystick) this.bindJoystick(joystick, opts);
  }

  on(command: Command, fn: () => void): () => void {
    let set = this.handlers.get(command);
    if (!set) this.handlers.set(command, (set = new Set()));
    set.add(fn);
    return () => set.delete(fn);
  }

  trigger(command: Command): void {
    this.handlers.get(command)?.forEach((fn) => fn());
  }

  read(): InputState {
    if (!this.enabled) return { x: 0, y: 0, boost: false };
    let x = this.stick.x;
    let y = this.stick.y;
    for (const code of this.keys) {
      const m = MOVE[code];
      if (m) {
        x += m[0];
        y += m[1];
      }
    }
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    const stickLen = Math.hypot(this.stick.x, this.stick.y);
    return { x, y, boost: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || stickLen > 0.95 };
  }

  dispose(): void {
    this.abort.abort();
  }

  private onKey(e: KeyboardEvent, down: boolean): void {
    const target = e.target as HTMLElement | null;
    // Don't hijack keys while the user is in a panel, a link or a button.
    const inUi = target?.closest?.('.panel, .drawer, a, button, input, textarea');
    if (inUi && e.code !== 'Escape') {
      if (!down) this.keys.delete(e.code);
      return;
    }
    if (down) {
      const cmd = COMMANDS[e.code];
      if (cmd && !e.repeat) {
        if (cmd === 'escape' || this.enabled) {
          if (cmd === 'jump') e.preventDefault();
          this.trigger(cmd);
        }
      }
      if (MOVE[e.code] || e.code.startsWith('Shift')) {
        if (this.enabled) e.preventDefault();
        this.keys.add(e.code);
      }
    } else {
      this.keys.delete(e.code);
    }
  }

  private bindJoystick(el: HTMLElement, opts: AddEventListenerOptions): void {
    const knob = el.querySelector<HTMLElement>('.stick');
    const radius = 46;
    const reset = () => {
      this.stickPointer = null;
      this.stick = { x: 0, y: 0 };
      if (knob) knob.style.transform = '';
    };
    el.addEventListener(
      'pointerdown',
      (e) => {
        this.stickPointer = e.pointerId;
        const r = el.getBoundingClientRect();
        this.stickOrigin = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
        el.setPointerCapture(e.pointerId);
        e.preventDefault();
      },
      opts,
    );
    el.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerId !== this.stickPointer) return;
        let dx = e.clientX - this.stickOrigin.x;
        let dy = e.clientY - this.stickOrigin.y;
        const len = Math.hypot(dx, dy);
        if (len > radius) {
          dx = (dx / len) * radius;
          dy = (dy / len) * radius;
        }
        this.stick = { x: dx / radius, y: -dy / radius };
        if (knob) knob.style.transform = `translate(${dx}px, ${dy}px)`;
      },
      opts,
    );
    el.addEventListener('pointerup', reset, opts);
    el.addEventListener('pointercancel', reset, opts);
  }
}
