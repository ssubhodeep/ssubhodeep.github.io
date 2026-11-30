import RAPIER from '@dimforge/rapier3d-compat';
import type { Object3D } from 'three';

export type Rapier = typeof RAPIER;

export interface BoxSpec {
  x: number;
  y: number;
  z: number;
  hx: number;
  hy: number;
  hz: number;
  /** Rotation around Y in radians. */
  ry?: number;
}

interface Linked {
  body: RAPIER.RigidBody;
  object: Object3D;
}

/**
 * Thin wrapper around Rapier: fixed-timestep stepping and mesh syncing.
 * The rest of the app never touches Rapier types except through this class.
 */
export class Physics {
  static readonly STEP = 1 / 60;

  readonly world: RAPIER.World;
  private accumulator = 0;
  private readonly linked: Linked[] = [];

  private constructor(readonly rapier: Rapier) {
    this.world = new rapier.World({ x: 0, y: -28, z: 0 });
  }

  static async create(): Promise<Physics> {
    await RAPIER.init();
    return new Physics(RAPIER);
  }

  addStaticBox(b: BoxSpec, friction = 0.6): RAPIER.Collider {
    const desc = this.rapier.ColliderDesc.cuboid(b.hx, b.hy, b.hz)
      .setTranslation(b.x, b.y, b.z)
      .setFriction(friction);
    if (b.ry) desc.setRotation(quatY(b.ry));
    return this.world.createCollider(desc);
  }

  addStaticCylinder(x: number, y: number, z: number, halfHeight: number, radius: number): RAPIER.Collider {
    return this.world.createCollider(
      this.rapier.ColliderDesc.cylinder(halfHeight, radius).setTranslation(x, y, z).setFriction(0.5),
    );
  }

  /** Static convex shape from a flat [x,y,z,…] point list (e.g. a bevelled battery you can roll onto). */
  addStaticHull(points: Float32Array, x: number, y: number, z: number): RAPIER.Collider | null {
    const desc = this.rapier.ColliderDesc.convexHull(points);
    if (!desc) return null;
    return this.world.createCollider(desc.setTranslation(x, y, z).setFriction(0.5));
  }

  /** Fraction of a physics step left over, for render interpolation (0..1). */
  get alpha(): number {
    return this.accumulator / Physics.STEP;
  }

  /** A pushable box that keeps `object` in sync with its body. */
  addDynamicBox(object: Object3D, hx: number, hy: number, hz: number, density = 0.6): RAPIER.RigidBody {
    const body = this.world.createRigidBody(
      this.rapier.RigidBodyDesc.dynamic()
        .setTranslation(object.position.x, object.position.y, object.position.z)
        .setRotation(quatY(object.rotation.y))
        .setLinearDamping(0.4)
        .setAngularDamping(0.6)
        .setCanSleep(true),
    );
    this.world.createCollider(
      this.rapier.ColliderDesc.cuboid(hx, hy, hz).setDensity(density).setFriction(0.7).setRestitution(0.15),
      body,
    );
    this.linked.push({ body, object });
    return body;
  }

  addDynamicCylinder(object: Object3D, halfHeight: number, radius: number, density = 0.5): RAPIER.RigidBody {
    const body = this.world.createRigidBody(
      this.rapier.RigidBodyDesc.dynamic()
        .setTranslation(object.position.x, object.position.y, object.position.z)
        .setLinearDamping(0.4)
        .setAngularDamping(0.5),
    );
    this.world.createCollider(
      this.rapier.ColliderDesc.cylinder(halfHeight, radius).setDensity(density).setFriction(0.6).setRestitution(0.2),
      body,
    );
    this.linked.push({ body, object });
    return body;
  }

  /** A body moved by code (e.g. the truck) that still pushes dynamic bodies. */
  addKinematicBox(hx: number, hy: number, hz: number): RAPIER.RigidBody {
    const body = this.world.createRigidBody(this.rapier.RigidBodyDesc.kinematicPositionBased());
    this.world.createCollider(this.rapier.ColliderDesc.cuboid(hx, hy, hz).setFriction(0.5), body);
    return body;
  }

  /** Advances the simulation with a fixed timestep. Returns the number of steps taken. */
  step(dt: number, beforeStep?: (h: number) => void): number {
    this.accumulator = Math.min(this.accumulator + dt, Physics.STEP * 5);
    let steps = 0;
    while (this.accumulator >= Physics.STEP) {
      beforeStep?.(Physics.STEP);
      this.world.step();
      this.accumulator -= Physics.STEP;
      steps++;
    }
    if (steps) this.sync();
    return steps;
  }

  private sync(): void {
    for (const { body, object } of this.linked) {
      if (body.isSleeping()) continue;
      const t = body.translation();
      const r = body.rotation();
      object.position.set(t.x, t.y, t.z);
      object.quaternion.set(r.x, r.y, r.z, r.w);
      // Anything knocked off the board comes back from the sky.
      if (t.y < -20) {
        body.setTranslation({ x: t.x * 0.5, y: 12, z: t.z * 0.5 }, true);
        body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      }
    }
  }
}

export function quatY(angle: number): { x: number; y: number; z: number; w: number } {
  return { x: 0, y: Math.sin(angle / 2), z: 0, w: Math.cos(angle / 2) };
}
