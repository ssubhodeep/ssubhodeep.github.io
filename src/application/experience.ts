import type { SectionId } from '../domain/zone';
import { createStore, type Store } from './store';

/**
 * The experience is a small state machine:
 *   loading → ready (phone on the table) → diving (camera enters the screen) → exploring
 * A panel can be open while exploring. "classic" swaps the whole thing for the 2D page.
 */
export type Phase = 'loading' | 'ready' | 'diving' | 'exploring';
export type View = 'immersive' | 'classic';

export interface ExperienceState {
  readonly phase: Phase;
  readonly progress: number;
  readonly view: View;
  readonly sound: boolean;
  readonly nearZone: SectionId | null;
  readonly openSection: SectionId | null;
  readonly menuOpen: boolean;
  readonly visited: readonly SectionId[];
  /** Set when the user picks a zone from the app drawer; the world consumes it. */
  readonly travelTarget: SectionId | null;
}

export const initialState: ExperienceState = {
  phase: 'loading',
  progress: 0,
  view: 'immersive',
  sound: false,
  nearZone: null,
  openSection: null,
  menuOpen: false,
  visited: [],
  travelTarget: null,
};

export type ExperienceStore = Store<ExperienceState>;

export function createExperience(overrides: Partial<ExperienceState> = {}): ExperienceStore {
  return createStore<ExperienceState>({ ...initialState, ...overrides });
}

/** Use cases. Every state change in the app goes through one of these. */
export function createActions(store: ExperienceStore) {
  const markVisited = (id: SectionId) =>
    store.set((s) => (s.visited.includes(id) ? {} : { visited: [...s.visited, id] }));

  const open = (section: SectionId) => {
    if (store.get().phase !== 'exploring') return;
    store.set({ openSection: section, menuOpen: false });
    markVisited(section);
  };

  return {
    setProgress(progress: number) {
      store.set({ progress: Math.min(1, Math.max(0, progress)) });
    },
    loaded() {
      if (store.get().phase === 'loading') store.set({ phase: 'ready', progress: 1 });
    },
    powerOn(withSound: boolean) {
      if (store.get().phase !== 'ready') return;
      store.set({ phase: 'diving', sound: withSound });
    },
    arrived() {
      if (store.get().phase === 'diving') store.set({ phase: 'exploring' });
    },
    approach(zone: SectionId | null) {
      store.set({ nearZone: zone });
    },
    open,
    openNearby() {
      const { nearZone } = store.get();
      if (nearZone) open(nearZone);
    },
    close() {
      store.set({ openSection: null, menuOpen: false });
    },
    toggleMenu(force?: boolean) {
      store.set((s) => ({ menuOpen: force ?? !s.menuOpen }));
    },
    travelTo(section: SectionId) {
      store.set({ travelTarget: section, menuOpen: false, openSection: null });
    },
    travelDone() {
      store.set({ travelTarget: null });
    },
    toggleSound(force?: boolean) {
      store.set((s) => ({ sound: force ?? !s.sound }));
    },
    setView(view: View) {
      store.set({ view, menuOpen: false, openSection: null });
    },
  };
}

export type Actions = ReturnType<typeof createActions>;
