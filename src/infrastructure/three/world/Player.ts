import type RAPIER from '@dimforge/rapier3d-compat';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  PlaneGeometry,
  PointLight,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';
import type { Vec2 } from '../../../domain/zone';
import type { InputState } from '../../input/Input';
import type { Physics } from '../../physics/Physics';
import { glowTexture } from '../canvas';

const RADIUS = 0.7;
const TRAIL = 56;

interface Travel {
  from: Vector3;
  to: Vector3;
  t: number;
  duration: number;
  done: () => void;
}

/**
 * The player: a charged particle ("the electron") with a glass shell,
 * orbiting rings, a light pool and a light trail. Physics-driven.
 */
export class Player {
  readonly group = new Group();
  readonly body: RAPIER.RigidBody;
  readonly position = new Vector3();
  readonly velocity = new Vector3();
  /** Physics state before the latest step, for render interpolation. */
  private readonly prev = new Vector3();
  private readonly curr = new Vector3();
  private readonly color = new Color();
  private readonly travelPos = new Vector3();
  private readonly visual = new Group();
  private readonly ringA: Mesh;
  private readonly ringB: Mesh;
  private readonly core: MeshBasicMaterial;
  private readonly pool: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private readonly light: PointLight;
  private readonly trailGeo = new BufferGeometry();
  private readonly trailPoints: Vector3[] = [];
  private readonly baseColor: Color;
  private grounded = false;
  private jumpQueued = false;
  private boost = false;
  private travel: Travel | null = null;
  private squash = 0;

  constructor(private readonly physics: Physics, spawn: Vec2, accent: string) {
    const R = physics.rapier;
    this.body = physics.world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(spawn.x, RADIUS + 0.05, spawn.z)
        .setLinearDamping(2.2)
        .lockRotations()
        .setCcdEnabled(true),
    );
    this.prev.set(spawn.x, RADIUS + 0.05, spawn.z);
    physics.world.createCollider(R.ColliderDesc.ball(RADIUS).setFriction(0.2).setRestitution(0.25).setDensity(2), this.body);

    this.baseColor = new Color(accent);
    this.core = new MeshBasicMaterial({ color: this.baseColor.clone().multiplyScalar(4), toneMapped: false });
    this.visual.add(new Mesh(new SphereGeometry(0.34, 32, 16), this.core));
    const shell = new Mesh(
      new SphereGeometry(RADIUS, 48, 24),
      new MeshPhysicalMaterial({ color: '#bff5df', transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.1, clearcoat: 1, depthWrite: false }),
    );
    this.visual.add(shell);
    const ringMat = new MeshBasicMaterial({ color: this.baseColor.clone().multiplyScalar(2.2), toneMapped: false });
    this.ringA = new Mesh(new TorusGeometry(0.95, 0.035, 8, 64), ringMat);
    this.ringB = new Mesh(new TorusGeometry(1.1, 0.025, 8, 64), ringMat);
    this.visual.add(this.ringA, this.ringB);
    this.light = new PointLight(accent, 18, 9, 1.6);
    this.visual.add(this.light);
    this.group.add(this.visual);

    this.pool = new Mesh(
      new PlaneGeometry(5, 5),
      new MeshBasicMaterial({ map: glowTexture(accent), transparent: true, opacity: 0.55, blending: AdditiveBlending, depthWrite: false }),
    );
    this.pool.rotation.x = -Math.PI / 2;
    this.group.add(this.pool);

    // Trail ribbon: vertex colours fade to black, which is invisible with additive blending.
    const p = this.body.translation();
    for (let i = 0; i < TRAIL; i++) this.trailPoints.push(new Vector3(p.x, p.y, p.z));
    this.trailGeo.setAttribute('position', new BufferAttribute(new Float32Array(TRAIL * 2 * 3), 3));
    this.trailGeo.setAttribute('color', new BufferAttribute(new Float32Array(TRAIL * 2 * 3), 3));
    const idx: number[] = [];
    for (let i = 0; i < TRAIL - 1; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    this.trailGeo.setIndex(idx);
    const trail = new Mesh(
      this.trailGeo,
      new MeshBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, toneMapped: false }),
    );
    trail.frustumCulled = false;
    this.group.add(trail);
  }

  jump(): boolean {
    if (this.travel) return false;
    this.jumpQueued = true;
    return this.grounded;
  }

  /** Called once per fixed physics step. */
  step(h: number, input: InputState): void {
    if (this.travel) return;
    const pre = this.body.translation();
    this.prev.set(pre.x, pre.y, pre.z);
    this.boost = input.boost;
    const mass = this.body.mass();
    const accel = this.boost ? 95 : 60;
    // Screen-space input: up on screen is −z in the world.
    this.body.applyImpulse({ x: input.x * accel * mass * h, y: 0, z: -input.y * accel * mass * h }, true);
    const v = this.body.linvel();
    const max = this.boost ? 22 : 14;
    const hs = Math.hypot(v.x, v.z);
    if (hs > max) this.body.setLinvel({ x: (v.x / hs) * max, y: v.y, z: (v.z / hs) * max }, true);

    const t = this.body.translation();
    const ray = new this.physics.rapier.Ray({ x: t.x, y: t.y, z: t.z }, { x: 0, y: -1, z: 0 });
    const hit = this.physics.world.castRay(ray, RADIUS + 0.2, true, undefined, undefined, undefined, this.body);
    this.grounded = hit !== null;
    if (this.jumpQueued) {
      if (this.grounded) {
        this.body.setLinvel({ x: v.x, y: 0, z: v.z }, true);
        this.body.applyImpulse({ x: 0, y: 13 * mass, z: 0 }, true);
        this.squash = 1;
      }
      this.jumpQueued = false;
    }
    if (t.y < -15) this.teleport({ x: 0, z: 12 });
  }

  /** Called once per rendered frame. */
  update(dt: number, time: number, alpha = 1): void {
    if (this.travel) this.advanceTravel(dt);
    const t = this.body.translation();
    const v = this.body.linvel();
    this.curr.set(t.x, t.y, t.z);
    // Physics runs at a fixed 60 Hz; blend between the last two states so motion
    // is smooth on 90/120/144 Hz displays and during frame-time jitter.
    if (this.travel) this.position.copy(this.curr);
    else this.position.copy(this.prev).lerp(this.curr, Math.min(1, alpha));
    this.velocity.set(v.x, v.y, v.z);

    const speed = this.speed01;
    this.visual.position.copy(this.position);
    this.visual.position.y += Math.sin(time * 3) * 0.06;
    this.squash = Math.max(0, this.squash - dt * 4);
    const sq = 1 + Math.sin(this.squash * Math.PI) * 0.18;
    this.visual.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
    this.ringA.rotation.set(time * 1.7, time * 0.9, 0);
    this.ringB.rotation.set(Math.PI / 2 + time * 0.6, 0, time * 1.3);
    this.core.color.copy(this.baseColor).multiplyScalar(3 + speed * 3 + (this.boost ? 2 : 0));
    this.light.intensity = 14 + speed * 18;

    const height = Math.max(0, this.position.y - RADIUS);
    this.pool.position.set(this.position.x, 0.04, this.position.z);
    this.pool.material.opacity = Math.max(0.05, 0.55 - height * 0.08);
    this.pool.scale.setScalar(1 + height * 0.15);

    this.updateTrail(speed);
  }

  get speed01(): number {
    return Math.min(1, Math.hypot(this.velocity.x, this.velocity.z) / 18);
  }

  get isTravelling(): boolean {
    return this.travel !== null;
  }

  teleport(p: Vec2): void {
    this.body.setTranslation({ x: p.x, y: RADIUS + 2, z: p.z }, true);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.prev.set(p.x, RADIUS + 2, p.z);
    this.resetTrail();
  }

  /** Fly in an arc to a point, ignoring physics while airborne. */
  flyTo(p: Vec2, done: () => void, duration = 1.3): void {
    const t = this.body.translation();
    this.body.setBodyType(this.physics.rapier.RigidBodyType.KinematicPositionBased, true);
    this.travel = { from: new Vector3(t.x, t.y, t.z), to: new Vector3(p.x, RADIUS + 0.1, p.z), t: 0, duration, done };
  }

  private advanceTravel(dt: number): void {
    const tr = this.travel!;
    tr.t = Math.min(1, tr.t + dt / tr.duration);
    const k = tr.t < 0.5 ? 4 * tr.t ** 3 : 1 - (-2 * tr.t + 2) ** 3 / 2;
    const p = this.travelPos.copy(tr.from).lerp(tr.to, k);
    p.y += Math.sin(tr.t * Math.PI) * Math.max(8, tr.from.distanceTo(tr.to) * 0.35);
    this.body.setNextKinematicTranslation(p);
    this.body.setTranslation(p, true);
    if (tr.t >= 1) {
      this.body.setBodyType(this.physics.rapier.RigidBodyType.Dynamic, true);
      this.body.setLinvel({ x: 0, y: -2, z: 0 }, true);
      this.travel = null;
      this.prev.copy(p);
      this.squash = 1;
      tr.done();
    }
  }

  private resetTrail(): void {
    const t = this.body.translation();
    for (const p of this.trailPoints) p.set(t.x, t.y, t.z);
  }

  private updateTrail(speed: number): void {
    // Shift the history in place (no per-frame allocations).
    for (let i = TRAIL - 1; i > 0; i--) this.trailPoints[i]!.copy(this.trailPoints[i - 1]!);
    this.trailPoints[0]!.copy(this.position);
    const pos = this.trailGeo.getAttribute('position') as BufferAttribute;
    const col = this.trailGeo.getAttribute('color') as BufferAttribute;
    const c = this.color;
    for (let i = 0; i < TRAIL; i++) {
      const p = this.trailPoints[i]!;
      const q = this.trailPoints[Math.min(TRAIL - 1, i + 1)]!;
      let nx = -(q.z - p.z);
      let nz = q.x - p.x;
      const len = Math.hypot(nx, nz) || 1;
      const k = 1 - i / TRAIL;
      const w = 0.32 * k;
      nx = (nx / len) * w;
      nz = (nz / len) * w;
      pos.setXYZ(i * 2, p.x + nx, p.y - 0.1, p.z + nz);
      pos.setXYZ(i * 2 + 1, p.x - nx, p.y - 0.1, p.z - nz);
      c.copy(this.baseColor).multiplyScalar(k * k * (0.4 + speed * 2.2));
      col.setXYZ(i * 2, c.r, c.g, c.b);
      col.setXYZ(i * 2 + 1, c.r, c.g, c.b);
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;
  }
}
