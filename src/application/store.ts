/** Minimal observable store. Framework-free so it can be unit tested in Node. */

export type Listener<T> = (state: T, previous: T) => void;

export interface Store<T> {
  get(): T;
  set(patch: Partial<T> | ((state: T) => Partial<T>)): void;
  subscribe(listener: Listener<T>): () => void;
  /** Subscribe to a derived value; fires only when it changes (Object.is). */
  select<S>(selector: (state: T) => S, listener: (value: S, previous: S) => void, fireImmediately?: boolean): () => void;
}

export function createStore<T extends object>(initial: T): Store<T> {
  let state = initial;
  const listeners = new Set<Listener<T>>();

  return {
    get: () => state,
    set(patch) {
      const next = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) };
      const changed = (Object.keys(next) as (keyof T)[]).some((k) => !Object.is(next[k], state[k]));
      if (!changed) return;
      const previous = state;
      state = next;
      for (const l of [...listeners]) l(state, previous);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    select(selector, listener, fireImmediately = false) {
      let current = selector(state);
      if (fireImmediately) listener(current, current);
      const wrapped: Listener<T> = (s) => {
        const next = selector(s);
        if (Object.is(next, current)) return;
        const prev = current;
        current = next;
        listener(next, prev);
      };
      listeners.add(wrapped);
      return () => listeners.delete(wrapped);
    },
  };
}
