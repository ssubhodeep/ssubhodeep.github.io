import type { Actions, ExperienceStore } from '../application/experience';
import type { Portfolio } from '../domain/portfolio';
import type { Vec2, Zone } from '../domain/zone';
import { esc, renderPanel } from './templates';

export interface HudDeps {
  root: HTMLElement;
  store: ExperienceStore;
  actions: Actions;
  portfolio: Portfolio;
  zones: readonly Zone[];
  board: { width: number; depth: number };
  touch: boolean;
  onJump(): void;
}

export interface Hud {
  setProgress(p: number): void;
  flash(): void;
  tick(player: Vec2): void;
}

const GLYPH: Record<Zone['landmark'], string> = {
  soc: '◆',
  battery: '⚡',
  ram: '▤',
  antenna: '᛫))',
  apps: '▦',
  components: '⬢',
  camera: '◉',
  usb: '⌁',
};

const $ = <T extends Element = HTMLElement>(root: ParentNode, sel: string): T => {
  const el = root.querySelector<T>(sel);
  if (!el) throw new Error(`Missing element ${sel}`);
  return el;
};

/** Binds the HTML overlay (boot screen, status bar, prompts, panel, drawer) to the store. */
export function mountHud(d: HudDeps): Hud {
  const { root, store, actions, zones, portfolio } = d;
  root.dataset.touch = String(d.touch);
  const bar = $(root, '.boot-bar');
  const barFill = $(bar, 'i');
  const powerButtons = root.querySelectorAll<HTMLButtonElement>('[data-action^="power"]');
  const prompt = $(root, '.prompt');
  const panel = $(root, '#panel');
  const panelScroll = $(panel, '.panel-scroll');
  const drawer = $(root, '#drawer');
  const drawerGrid = $(drawer, '.drawer-grid');
  const soundBtn = $(root, '[data-action="sound"]');
  const menuBtn = $(root, '[data-action="menu"]');
  const clock = $(root, '.clock');
  const mini = $<HTMLCanvasElement>(root, '.minimap canvas');
  const miniCtx = mini.getContext('2d');
  let lastFocus: HTMLElement | null = null;

  // Drawer: one "app" per zone.
  drawerGrid.innerHTML = zones
    .map(
      (z) => `<li><button type="button" data-travel="${z.id}" style="--accent:${z.accent}">
  <span class="app-icon" aria-hidden="true">${GLYPH[z.landmark]}</span>
  <span class="app-name">${esc(z.title)}</span>
  <span class="app-ref mono">${esc(z.ref)}</span>
</button></li>`,
    )
    .join('');

  root.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const travel = target.closest<HTMLElement>('[data-travel]');
    if (travel) {
      const id = travel.dataset.travel as Zone['id'];
      if (store.get().phase === 'exploring') actions.travelTo(id);
      return;
    }
    const action = target.closest<HTMLElement>('[data-action]')?.dataset.action;
    switch (action) {
      case 'power-sound':
        return actions.powerOn(true);
      case 'power-mute':
        return actions.powerOn(false);
      case 'classic':
        return actions.setView('classic');
      case 'sound':
        return actions.toggleSound();
      case 'menu':
        return actions.toggleMenu();
      case 'open':
        return actions.openNearby();
      case 'close':
        return actions.close();
      case 'jump':
        return d.onJump();
      case 'home':
        e.preventDefault();
        if (store.get().phase === 'exploring') actions.travelTo('intro');
        return;
    }
  });

  store.select((s) => s.phase, (phase) => {
    root.dataset.phase = phase;
    if (phase === 'ready') powerButtons.forEach((b) => (b.disabled = false));
    if (phase === 'ready') powerButtons[0]?.focus({ preventScroll: true });
  }, true);

  store.select((s) => s.progress, (p) => {
    barFill.style.transform = `scaleX(${p})`;
    bar.setAttribute('aria-valuenow', String(Math.round(p * 100)));
  }, true);

  const updatePrompt = () => {
    const s = store.get();
    const zone = zones.find((z) => z.id === s.nearZone);
    const show = !!zone && !s.openSection && s.phase === 'exploring' && !s.travelTarget;
    prompt.classList.toggle('is-visible', show);
    if (zone) {
      prompt.style.setProperty('--accent', zone.accent);
      $(prompt, '.prompt-ref').textContent = `${zone.ref} · ${zone.component}`;
      $(prompt, '.prompt-title').textContent = zone.title;
    }
  };
  store.subscribe(updatePrompt);

  store.select((s) => s.openSection, (id, prev) => {
    const zone = zones.find((z) => z.id === id);
    if (zone) {
      if (!prev) lastFocus = document.activeElement as HTMLElement | null;
      panel.style.setProperty('--accent', zone.accent);
      panelScroll.innerHTML = renderPanel(zone, portfolio);
      panelScroll.scrollTop = 0;
      panel.hidden = false;
      requestAnimationFrame(() => panel.classList.add('is-open'));
      $(panel, '.panel-close').focus({ preventScroll: true });
    } else {
      panel.classList.remove('is-open');
      setTimeout(() => {
        if (!store.get().openSection) panel.hidden = true;
      }, 350);
      lastFocus?.focus?.({ preventScroll: true });
    }
  });

  store.select((s) => s.menuOpen, (open) => {
    drawer.hidden = !open;
    menuBtn.setAttribute('aria-expanded', String(open));
    if (open) drawer.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
  });

  store.select((s) => s.visited, (visited) => {
    drawerGrid.querySelectorAll<HTMLElement>('[data-travel]').forEach((b) => {
      b.classList.toggle('is-visited', visited.includes(b.dataset.travel as Zone['id']));
    });
  });

  store.select((s) => s.sound, (on) => {
    soundBtn.setAttribute('aria-pressed', String(on));
    soundBtn.classList.toggle('is-on', on);
  }, true);

  const updateClock = () => {
    clock.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };
  updateClock();
  setInterval(updateClock, 15000);

  // Minimap.
  let lastMini = 0;
  const drawMinimap = (p: Vec2) => {
    if (!miniCtx) return;
    const W = mini.width;
    const H = mini.height;
    const sx = W / d.board.width;
    const sz = H / d.board.depth;
    const toX = (x: number) => (x + d.board.width / 2) * sx;
    const toY = (z: number) => (z + d.board.depth / 2) * sz;
    miniCtx.clearRect(0, 0, W, H);
    miniCtx.fillStyle = 'rgba(10,31,26,0.85)';
    miniCtx.fillRect(0, 0, W, H);
    const visited = store.get().visited;
    for (const z of zones) {
      miniCtx.beginPath();
      miniCtx.arc(toX(z.position.x), toY(z.position.z), z.radius * sx * 0.55, 0, Math.PI * 2);
      miniCtx.fillStyle = visited.includes(z.id) ? z.accent : `${z.accent}55`;
      miniCtx.fill();
    }
    miniCtx.beginPath();
    miniCtx.arc(toX(p.x), toY(p.z), 4, 0, Math.PI * 2);
    miniCtx.fillStyle = '#ffffff';
    miniCtx.shadowColor = '#ffffff';
    miniCtx.shadowBlur = 8;
    miniCtx.fill();
    miniCtx.shadowBlur = 0;
  };

  return {
    setProgress: (p) => actions.setProgress(p),
    flash() {
      root.classList.remove('is-flash');
      void root.offsetWidth;
      root.classList.add('is-flash');
    },
    tick(p) {
      const now = performance.now();
      if (now - lastMini < 100) return;
      lastMini = now;
      drawMinimap(p);
    },
  };
}
