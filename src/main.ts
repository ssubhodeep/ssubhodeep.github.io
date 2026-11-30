/**
 * Composition root. Wires domain data, application state, presentation and
 * infrastructure together. This is the only file that knows about all layers.
 */
import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import './presentation/styles/main.css';

import { createActions, createExperience } from './application/experience';
import { portfolio } from './data/portfolio';
import { BOARD, LAYOUT, SPAWN, zones } from './data/zones';
import { SoundEngine } from './infrastructure/audio/SoundEngine';
import { detectCapabilities } from './infrastructure/capabilities';
import { Input } from './infrastructure/input/Input';
import type { World } from './infrastructure/three/World';
import { mountClassic, preferredView } from './presentation/classic';
import { mountHud } from './presentation/hud';

const caps = detectCapabilities();
const store = createExperience({ view: preferredView(caps.webgl2) });
const actions = createActions(store);

const app = document.getElementById('app')!;
const canvas = document.getElementById('scene') as HTMLCanvasElement;
const input = new Input(app.querySelector<HTMLElement>('.joystick'));
const sound = new SoundEngine();

mountClassic(store, actions, caps.webgl2);
const hud = mountHud({
  root: app,
  store,
  actions,
  portfolio,
  zones,
  board: BOARD,
  touch: caps.touch,
  onJump: () => input.trigger('jump'),
});

let world: World | null = null;
let booting = false;

async function boot(): Promise<void> {
  booting = true;
  try {
    // Three.js, Rapier and the post-processing stack load only for the immersive view.
    const { World } = await import('./infrastructure/three/World');
    world = await World.create({
      canvas,
      store,
      actions,
      portfolio,
      zones,
      layout: LAYOUT,
      spawn: SPAWN,
      caps,
      input,
      sound,
      onProgress: hud.setProgress,
      onFlash: hud.flash,
      onTick: hud.tick,
    });
    world.setActive(store.get().view === 'immersive');
    actions.loaded();
  } catch (error) {
    console.error('Immersive view failed to start, falling back to classic.', error);
    actions.setView('classic');
  } finally {
    booting = false;
  }
}

store.select(
  (s) => s.view,
  (view) => {
    if (view === 'immersive') {
      if (world) world.setActive(true);
      else if (!booting) void boot();
    } else {
      world?.setActive(false);
    }
  },
  true,
);

store.select((s) => s.phase, (phase) => {
  input.enabled = phase === 'exploring' && store.get().view === 'immersive';
});

if (import.meta.env.DEV) {
  (window as unknown as Record<string, unknown>).__app = { store, actions };
}
