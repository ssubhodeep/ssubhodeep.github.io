import { AdditiveBlending, BufferAttribute, BufferGeometry, Points, PointsMaterial } from 'three';
import { glowTexture } from '../canvas';
import { mulberry32 } from './random';

/** Floating charge particles drifting in the void around the board. */
export class Atmosphere {
  readonly points: Points;
  private readonly speeds: Float32Array;

  constructor(count: number, private readonly spread = { x: 110, y: 50, z: 90 }) {
    const rand = mulberry32(1234);
    const pos = new Float32Array(count * 3);
    this.speeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (rand() - 0.5) * spread.x * 2;
      pos[i * 3 + 1] = -30 + rand() * (spread.y + 30);
      pos[i * 3 + 2] = (rand() - 0.5) * spread.z * 2;
      this.speeds[i] = 0.3 + rand() * 1.2;
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(pos, 3));
    this.points = new Points(
      geo,
      new PointsMaterial({
        size: 0.55,
        map: glowTexture('#ffffff', 0, 64),
        color: '#7fe9c3',
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
        blending: AdditiveBlending,
        sizeAttenuation: true,
      }),
    );
    this.points.frustumCulled = false;
  }

  update(dt: number): void {
    const attr = this.points.geometry.getAttribute('position') as BufferAttribute;
    const arr = attr.array as Float32Array;
    for (let i = 0; i < this.speeds.length; i++) {
      let y = arr[i * 3 + 1]! + this.speeds[i]! * dt;
      if (y > this.spread.y) y = -30;
      arr[i * 3 + 1] = y;
    }
    attr.needsUpdate = true;
  }
}
