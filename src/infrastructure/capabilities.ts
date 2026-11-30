/** Device capability detection. Decides whether the 3D view runs and at what quality. */
export type Tier = 'high' | 'low';

export interface Capabilities {
  readonly webgl2: boolean;
  readonly tier: Tier;
  readonly touch: boolean;
  readonly reducedMotion: boolean;
  readonly pixelRatio: number;
}

export function detectCapabilities(): Capabilities {
  let webgl2 = false;
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    webgl2 = !!gl;
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    webgl2 = false;
  }
  const touch = matchMedia('(pointer: coarse)').matches;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  const cores = navigator.hardwareConcurrency ?? 4;
  const small = Math.min(screen.width, screen.height) < 700;
  const tier: Tier = touch || small || memory < 4 || cores < 4 ? 'low' : 'high';
  const pixelRatio = Math.min(window.devicePixelRatio || 1, tier === 'high' ? 2 : 1.5);
  return { webgl2, tier, touch, reducedMotion, pixelRatio };
}
