import { MathUtils, PerspectiveCamera, Vector3 } from 'three';

/**
 * Third-person camera with a fixed, slightly tilted angle (so "up" on the
 * keyboard is always "up" on screen), wheel/pinch zoom and pointer parallax.
 */
export class CameraRig {
  readonly camera: PerspectiveCamera;
  private readonly target = new Vector3();
  private readonly lookAt = new Vector3();
  private readonly baseOffset = new Vector3(0, 30, 27);
  private zoom = 1;
  private zoomTarget = 1;
  private readonly parallax = { x: 0, y: 0 };
  /** Shifts the framing sideways so the player isn't hidden behind the panel. */
  shift = 0;
  private shiftSmoothed = 0;
  private readonly abort = new AbortController();
  private readonly out = new Vector3();
  private readonly tmp = new Vector3();
  private readonly smoothParallax = { x: 0, y: 0 };

  constructor(aspect: number, dom: HTMLElement) {
    this.camera = new PerspectiveCamera(40, aspect, 0.1, 600);
    const opts = { signal: this.abort.signal };
    dom.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.zoomTarget = MathUtils.clamp(this.zoomTarget * (1 + Math.sign(e.deltaY) * 0.1), 0.55, 1.7);
      },
      { ...opts, passive: false },
    );
    window.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType !== 'mouse') return;
        this.parallax.x = (e.clientX / innerWidth - 0.5) * 2;
        this.parallax.y = (e.clientY / innerHeight - 0.5) * 2;
      },
      opts,
    );
  }

  /** Places the camera on its follow position immediately. */
  snap(target: Vector3): void {
    this.target.copy(target);
    this.lookAt.copy(target);
    this.camera.position.copy(this.desired(target));
    this.camera.lookAt(this.lookAt);
  }

  /** Ideal camera position for a target. Returns a shared vector — copy it if you keep it. */
  desired(target: Vector3): Vector3 {
    const portrait = this.camera.aspect < 0.8 ? 1.35 : 1;
    return this.out
      .copy(this.baseOffset)
      .multiplyScalar(this.zoom * portrait)
      .add(target)
      .add(this.tmp.set(this.smoothParallax.x * 1.5 + this.shiftSmoothed, -this.smoothParallax.y, 0));
  }

  follow(target: Vector3, dt: number): void {
    this.zoom = MathUtils.damp(this.zoom, this.zoomTarget, 4, dt);
    this.shiftSmoothed = MathUtils.damp(this.shiftSmoothed, this.shift, 3, dt);
    this.smoothParallax.x = MathUtils.damp(this.smoothParallax.x, this.parallax.x, 2.5, dt);
    this.smoothParallax.y = MathUtils.damp(this.smoothParallax.y, this.parallax.y, 2.5, dt);
    // Critically-damped style follow: one smoothing stage on the target, one on the camera.
    // Jump height is mostly ignored so the camera doesn't bob.
    this.tmp.set(target.x, target.y * 0.35, target.z);
    this.target.lerp(this.tmp, 1 - Math.exp(-7 * dt));
    this.camera.position.lerp(this.desired(this.target), 1 - Math.exp(-5 * dt));
    this.tmp.set(this.target.x + this.shiftSmoothed, this.target.y, this.target.z);
    this.lookAt.lerp(this.tmp, 1 - Math.exp(-8 * dt));
    this.camera.lookAt(this.lookAt);
  }

  resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  dispose(): void {
    this.abort.abort();
  }
}
