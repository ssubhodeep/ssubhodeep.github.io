import type { Actions, ExperienceStore, View } from '../application/experience';

const KEY = 'subhodeep.view';

export function preferredView(webgl2: boolean): View {
  if (!webgl2) return 'classic';
  const q = new URLSearchParams(location.search).get('view');
  if (q === 'classic' || q === 'immersive') return q;
  try {
    return localStorage.getItem(KEY) === 'classic' ? 'classic' : 'immersive';
  } catch {
    return 'immersive';
  }
}

/** Shows/hides the pre-rendered classic page and the 3D app according to the store. */
export function mountClassic(store: ExperienceStore, actions: Actions, webgl2: boolean): void {
  const classic = document.getElementById('classic');
  const app = document.getElementById('app');
  if (!classic || !app) return;

  classic.querySelectorAll<HTMLElement>('[data-action="immersive"]').forEach((b) => {
    if (!webgl2) b.hidden = true;
    b.addEventListener('click', () => actions.setView('immersive'));
  });

  store.select(
    (s) => s.view,
    (view, prev) => {
      const isClassic = view === 'classic';
      classic.hidden = !isClassic;
      app.hidden = isClassic;
      document.documentElement.dataset.view = view;
      if (view !== prev) {
        try {
          localStorage.setItem(KEY, view);
        } catch {
          /* storage may be blocked */
        }
      }
      if (isClassic) {
        const target = location.hash && document.getElementById(location.hash.slice(1));
        if (target) target.scrollIntoView();
        else window.scrollTo(0, 0);
      }
    },
    true,
  );
}
