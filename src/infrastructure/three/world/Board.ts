import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Quaternion,
  RepeatWrapping,
  Shape,
  Vector3,
  type Texture,
} from 'three';
import type { Vec2, Zone } from '../../../domain/zone';
import type { Physics } from '../../physics/Physics';
import { FONT_DISPLAY, FONT_MONO, makeCanvas, toTexture } from '../canvas';
import { mulberry32 } from './random';

export type Polyline = Vec2[];

export interface PhoneLayout {
  readonly width: number;
  readonly depth: number;
  readonly cornerRadius: number;
  readonly logicBoardZMax: number;
  readonly battery: { readonly x: number; readonly z: number; readonly w: number; readonly d: number; readonly h: number };
  readonly subBoard: { readonly x0: number; readonly x1: number; readonly z0: number; readonly z1: number };
}

interface Route {
  points: Polyline;
  lengths: number[];
  total: number;
  color: Color;
  kind: 'trace' | 'flex';
}

interface Rect {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

/** 45°-routed path between two points, like a real PCB trace. */
export function routeBetween(a: Vec2, b: Vec2): Polyline {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const sx = Math.sign(dx);
  const sz = Math.sign(dz);
  if (Math.abs(dx) > Math.abs(dz)) return [a, { x: a.x + sx * (Math.abs(dx) - Math.abs(dz)), z: a.z }, b];
  return [a, { x: a.x, z: a.z + sz * (Math.abs(dz) - Math.abs(dx)) }, b];
}

/** Offsets a polyline sideways (miter join) to build parallel buses. */
export function offsetPolyline(points: Polyline, d: number): Polyline {
  const n = points.length;
  return points.map((p, i) => {
    const prev = points[Math.max(0, i - 1)]!;
    const next = points[Math.min(n - 1, i + 1)]!;
    const n1 = normal(i === 0 ? p : prev, i === 0 ? next : p);
    const n2 = normal(i === n - 1 ? prev : p, i === n - 1 ? p : next);
    let nx = n1.x + n2.x;
    let nz = n1.z + n2.z;
    const len = Math.hypot(nx, nz) || 1;
    nx /= len;
    nz /= len;
    const cos = nx * n1.x + nz * n1.z || 1;
    return { x: p.x + (nx * d) / cos, z: p.z + (nz * d) / cos };
  });
}

function normal(a: Vec2, b: Vec2): Vec2 {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const l = Math.hypot(dx, dz) || 1;
  return { x: -dz / l, z: dx / l };
}

function roundedRectShape(w: number, d: number, r: number): Shape {
  const s = new Shape();
  const x = -w / 2;
  const y = -d / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + d - r);
  s.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
  s.lineTo(x + r, y + d);
  s.quadraticCurveTo(x, y + d, x, y + d - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/**
 * The inside of the phone: aluminium midframe and chassis wall, the logic
 * board with copper traces, flex cables down the sides, shield cans, a dense
 * field of SMD parts, screws, speaker and haptics — plus data packets flowing
 * along every trace and cable.
 */
export class Board {
  readonly group = new Group();
  readonly textures: Texture[] = [];
  private readonly routes: Route[] = [];
  private packets!: InstancedMesh;
  private readonly packetState: { route: number; t: number; speed: number; offset: number }[] = [];
  private readonly tmp = new Object3D();
  /** Areas where decorative parts must not be placed. */
  private readonly keepOut: Rect[] = [];

  constructor(
    private readonly L: PhoneLayout,
    private readonly zones: readonly Zone[],
    private readonly physics: Physics,
    private readonly pxPerUnit: number,
    private readonly spawn: Vec2,
  ) {
    const b = L.battery;
    this.keepOut.push({ x0: b.x - b.w / 2 - 1, x1: b.x + b.w / 2 + 1, z0: b.z - b.d / 2 - 1, z1: b.z + b.d / 2 + 1 });
    this.buildRoutes();
    this.buildSurface();
    this.buildChassis();
    this.buildParts();
    this.buildPackets();
  }

  // ------------------------------------------------------------------ routing
  private buildRoutes(): void {
    const soc = this.zones.find((z) => z.landmark === 'soc');
    if (!soc) return;
    const L = this.L;
    const zMax = L.logicBoardZMax;
    const channel = (side: number, k: number) => side * (L.battery.w / 2 + 1.8 + k * 1.9);
    const sideCount = { [-1]: 0, [1]: 0 } as Record<number, number>;

    for (const z of this.zones) {
      if (z === soc) continue;
      const color = new Color(z.accent);
      const socEdge = (from: Vec2): Vec2 => {
        const dx = from.x - soc.position.x;
        const dz = from.z - soc.position.z;
        return Math.abs(dx) > Math.abs(dz)
          ? { x: soc.position.x + Math.sign(dx) * 6.2, z: soc.position.z + Math.max(-3, Math.min(3, dz * 0.2)) }
          : { x: soc.position.x + Math.max(-3, Math.min(3, dx * 0.2)), z: soc.position.z + Math.sign(dz) * 6.2 };
      };

      if (z.position.z < zMax) {
        // On the logic board: a 5-lane copper bus.
        const dir = { x: soc.position.x - z.position.x, z: soc.position.z - z.position.z };
        const len = Math.hypot(dir.x, dir.z);
        const start = { x: z.position.x + (dir.x / len) * z.radius * 0.55, z: z.position.z + (dir.z / len) * z.radius * 0.55 };
        const base = routeBetween(start, socEdge(start));
        for (let i = -2; i <= 2; i++) this.addRoute(offsetPolyline(base, i * 0.5), color, 'trace');
        continue;
      }

      // Off-board parts reach the SoC through a flex cable down the side of the battery.
      let pts: Polyline;
      if (z.landmark === 'battery') {
        const top = { x: L.battery.x, z: L.battery.z - L.battery.d / 2 };
        const entry = { x: top.x, z: zMax - 2 };
        pts = [top, entry, ...routeBetween(entry, socEdge(entry)).slice(1)];
      } else {
        const side = z.position.x > 1 ? 1 : -1;
        const cx = channel(side, sideCount[side]!++);
        const start = { x: z.position.x + side * z.radius * 0.45, z: z.position.z };
        const entry = { x: cx, z: zMax - 2 };
        pts = [start, { x: cx, z: start.z }, entry, ...routeBetween(entry, socEdge(entry)).slice(1)];
      }
      this.addRoute(pts, color, 'flex');
    }
  }

  private addRoute(points: Polyline, color: Color, kind: Route['kind']): void {
    const lengths = [0];
    for (let i = 1; i < points.length; i++) {
      lengths.push(lengths[i - 1]! + Math.hypot(points[i]!.x - points[i - 1]!.x, points[i]!.z - points[i - 1]!.z));
    }
    this.routes.push({ points, lengths, total: lengths[lengths.length - 1]!, color, kind });
  }

  // ------------------------------------------------------------------ surface
  private toPx(p: Vec2): [number, number] {
    return [(p.x + this.L.width / 2) * this.pxPerUnit, (p.z + this.L.depth / 2) * this.pxPerUnit];
  }

  private buildSurface(): void {
    const s = this.pxPerUnit;
    const L = this.L;
    const W = Math.round(L.width * s);
    const H = Math.round(L.depth * s);
    const [colorCanvas, c] = makeCanvas(W, H);
    const [glowCanvas, g] = makeCanvas(W, H);
    const rand = mulberry32(42);
    const zMaxPx = (L.logicBoardZMax + L.depth / 2) * s;

    // Midframe: dark anodised aluminium with brushed grain.
    c.fillStyle = '#1b1e22';
    c.fillRect(0, 0, W, H);
    for (let i = 0; i < 1400; i++) {
      c.fillStyle = `rgba(${rand() > 0.5 ? '255,255,255' : '0,0,0'},${0.015 + rand() * 0.03})`;
      c.fillRect(0, rand() * H, W, 1 + rand() * 2);
    }
    g.fillStyle = '#000';
    g.fillRect(0, 0, W, H);

    // Logic board and USB sub-board (PCB, rounded where it meets the frame).
    const pcb = (x0: number, z0: number, x1: number, z1: number, r: number) => {
      const [px0, pz0] = this.toPx({ x: x0, z: z0 });
      const [px1, pz1] = this.toPx({ x: x1, z: z1 });
      c.beginPath();
      c.roundRect(px0, pz0, px1 - px0, pz1 - pz0, r * s);
      c.fillStyle = '#0a1f1a';
      c.fill();
      c.save();
      c.clip();
      for (let i = 0; i < 900; i++) {
        c.fillStyle = `rgba(${rand() > 0.5 ? '30,70,58' : '4,14,12'},${0.05 + rand() * 0.08})`;
        c.beginPath();
        c.arc(px0 + rand() * (px1 - px0), pz0 + rand() * (pz1 - pz0), (0.3 + rand() * 1.6) * s, 0, Math.PI * 2);
        c.fill();
      }
      c.strokeStyle = 'rgba(80,140,120,0.07)';
      c.lineWidth = 1;
      for (let x = px0; x < px1; x += s * 1.5) c.strokeRect(x, pz0, 0, pz1 - pz0);
      for (let y = pz0; y < pz1; y += s * 1.5) c.strokeRect(px0, y, px1 - px0, 0);
      c.restore();
      c.strokeStyle = '#c9a457';
      c.lineWidth = 0.18 * s;
      c.beginPath();
      c.roundRect(px0, pz0, px1 - px0, pz1 - pz0, r * s);
      c.stroke();
    };
    const inset = 1.6;
    pcb(-L.width / 2 + inset, -L.depth / 2 + inset, L.width / 2 - inset, L.logicBoardZMax, L.cornerRadius - inset);
    pcb(L.subBoard.x0, L.subBoard.z0, L.subBoard.x1, L.subBoard.z1 - inset, 2);

    // Battery bay (recessed outline the battery sits in).
    {
      const b = L.battery;
      const [x0, z0] = this.toPx({ x: b.x - b.w / 2 - 0.8, z: b.z - b.d / 2 - 0.8 });
      c.fillStyle = '#121417';
      c.beginPath();
      c.roundRect(x0, z0, (b.w + 1.6) * s, (b.d + 1.6) * s, 1.5 * s);
      c.fill();
    }

    // Flex cables (only drawn off the logic board) and copper traces (only on it).
    c.lineCap = g.lineCap = 'round';
    c.lineJoin = g.lineJoin = 'round';
    const path = (r: Route) => {
      const p = new Path2D();
      const [x0, y0] = this.toPx(r.points[0]!);
      p.moveTo(x0, y0);
      for (const pt of r.points.slice(1)) p.lineTo(...this.toPx(pt));
      return p;
    };
    const clipBelowBoard = (ctx: CanvasRenderingContext2D, below: boolean) => {
      ctx.beginPath();
      if (below) ctx.rect(0, zMaxPx, W, H - zMaxPx);
      else ctx.rect(0, 0, W, zMaxPx);
      ctx.clip();
    };
    for (const r of this.routes) {
      const p = path(r);
      if (r.kind === 'flex') {
        for (const ctx of [c, g]) {
          ctx.save();
          clipBelowBoard(ctx, true);
          if (ctx === c) {
            c.strokeStyle = '#7a420f';
            c.lineWidth = 1.9 * s;
            c.stroke(p);
            c.strokeStyle = '#c7771f';
            c.lineWidth = 1.5 * s;
            c.stroke(p);
            c.strokeStyle = 'rgba(255,214,150,0.55)';
            c.lineWidth = 0.08 * s;
            c.setLineDash([]);
            for (const off of [-0.45, -0.15, 0.15, 0.45]) {
              const op = new Path2D();
              const pts = offsetPolyline(r.points, off);
              op.moveTo(...this.toPx(pts[0]!));
              for (const pt of pts.slice(1)) op.lineTo(...this.toPx(pt));
              c.stroke(op);
            }
          } else {
            g.strokeStyle = `#${r.color.clone().multiplyScalar(0.25).getHexString()}`;
            g.lineWidth = 1.2 * s;
            g.stroke(p);
          }
          ctx.restore();
        }
        // Board-to-board connector where the flex lands on the logic board.
        const land = r.points.find((pt) => pt.z <= this.L.logicBoardZMax) ?? r.points[r.points.length - 1]!;
        const [lx, lz] = this.toPx({ x: land.x, z: this.L.logicBoardZMax + 0.2 });
        c.fillStyle = '#d4ad5c';
        c.fillRect(lx - 1.4 * s, lz - 0.5 * s, 2.8 * s, 1 * s);
      }
      // Copper (on the logic board part of every route).
      for (const ctx of [c, g]) {
        ctx.save();
        clipBelowBoard(ctx, false);
        ctx.strokeStyle = ctx === c ? '#b48a46' : `#${r.color.clone().multiplyScalar(0.55).getHexString()}`;
        ctx.lineWidth = (ctx === c ? 0.22 : 0.16) * s * (r.kind === 'flex' ? 1.6 : 1);
        ctx.stroke(p);
        ctx.restore();
      }
      if (r.kind === 'trace') {
        for (const end of [r.points[0]!, r.points[r.points.length - 1]!]) {
          const [x, y] = this.toPx(end);
          c.fillStyle = '#d9b25f';
          c.beginPath();
          c.arc(x, y, 0.24 * s, 0, Math.PI * 2);
          c.fill();
        }
      }
    }

    // Silkscreen outline + label per zone.
    for (const z of this.zones) {
      const [x, y] = this.toPx(z.position);
      const r = z.radius * s;
      c.strokeStyle = 'rgba(232,240,235,0.55)';
      c.lineWidth = 0.07 * s;
      c.setLineDash([0.5 * s, 0.4 * s]);
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([]);
      const ly = y + r + 1.1 * s;
      for (const ctx of [c, g]) {
        ctx.fillStyle = ctx === c ? 'rgba(232,240,235,0.85)' : 'rgb(60,68,64)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `600 ${0.95 * s}px ${FONT_MONO}`;
        ctx.fillText(`${z.ref}  ${z.component.toUpperCase()}`, x, ly);
      }
    }

    // Identity: silkscreen on the board, laser etching on the midframe.
    c.fillStyle = 'rgba(232,240,235,0.8)';
    c.textAlign = 'center';
    c.font = `700 ${1.5 * s}px ${FONT_DISPLAY}`;
    c.fillText('SUBHODEEP.DEV', ...this.toPx({ x: 0, z: L.logicBoardZMax - 2.4 }));
    c.font = `500 ${0.6 * s}px ${FONT_MONO}`;
    c.fillText('MAIN LOGIC BOARD · REV 3.0 · 2026', ...this.toPx({ x: 0, z: L.logicBoardZMax - 1.2 }));
    c.fillStyle = 'rgba(255,255,255,0.22)';
    c.font = `500 ${0.75 * s}px ${FONT_MONO}`;
    c.fillText('DESIGNED BY SUBHODEEP IN KOLKATA · MODEL SS-26', ...this.toPx({ x: 0, z: L.subBoard.z0 - 2.2 }));
    c.font = `400 ${0.55 * s}px ${FONT_MONO}`;
    c.fillText('E TO OPEN · M FOR APP DRAWER · SPACE TO JUMP', ...this.toPx({ x: 0, z: L.subBoard.z0 - 1.2 }));

    const map = toTexture(colorCanvas, 8);
    const emissiveMap = toTexture(glowCanvas, 8);
    this.textures.push(map, emissiveMap);
    const floor = new Mesh(
      new PlaneGeometry(L.width, L.depth),
      new MeshStandardMaterial({ map, emissiveMap, emissive: new Color('#ffffff'), emissiveIntensity: 1.1, roughness: 0.5, metalness: 0.35 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.group.add(floor);
    this.physics.addStaticBox({ x: 0, y: -0.5, z: 0, hx: L.width / 2 + 3, hy: 0.5, hz: L.depth / 2 + 3 }, 0.4);
  }

  // ------------------------------------------------------------------ chassis
  private buildChassis(): void {
    const L = this.L;
    const wall = 2.2;
    const height = 3.4;
    const outer = roundedRectShape(L.width + wall * 2, L.depth + wall * 2, L.cornerRadius + wall);
    outer.holes.push(roundedRectShape(L.width, L.depth, L.cornerRadius));
    const geo = new ExtrudeGeometry(outer, { depth: height, bevelEnabled: true, bevelThickness: 0.3, bevelSize: 0.3, bevelSegments: 3, curveSegments: 24 });
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, -1.6, 0);
    const alu = new MeshStandardMaterial({ color: '#3a3f46', metalness: 1, roughness: 0.3 });
    const frame = new Mesh(geo, alu);
    frame.castShadow = true;
    frame.receiveShadow = true;
    this.group.add(frame);

    // Back plate under everything, visible as a rim.
    const back = new Mesh(new ExtrudeGeometry(roundedRectShape(L.width + wall * 2, L.depth + wall * 2, L.cornerRadius + wall), { depth: 0.6, bevelEnabled: false, curveSegments: 24 }), new MeshStandardMaterial({ color: '#0e1a16', metalness: 0.3, roughness: 0.2 }));
    back.geometry.rotateX(-Math.PI / 2);
    back.position.y = -2.4;
    this.group.add(back);

    // Antenna bands: plastic breaks in the metal frame.
    const band = new MeshStandardMaterial({ color: '#0d0f11', roughness: 0.7 });
    for (const [x, z, w, d] of [
      [-L.width / 2 - wall / 2, -L.depth / 2 + 22, wall + 0.3, 0.6],
      [L.width / 2 + wall / 2, -L.depth / 2 + 22, wall + 0.3, 0.6],
      [-L.width / 2 - wall / 2, L.depth / 2 - 22, wall + 0.3, 0.6],
      [L.width / 2 + wall / 2, L.depth / 2 - 22, wall + 0.3, 0.6],
      [-14, -L.depth / 2 - wall / 2, 0.6, wall + 0.3],
      [14, L.depth / 2 + wall / 2, 0.6, wall + 0.3],
    ] as const) {
      const m = new Mesh(new BoxGeometry(w, height + 0.65, d), band);
      m.position.set(x, height / 2 - 1.55, z);
      this.group.add(m);
    }
    // Side buttons and SIM tray.
    const btn = new MeshStandardMaterial({ color: '#4a5058', metalness: 1, roughness: 0.25 });
    for (const [z, len] of [[-30, 7], [-18, 11]] as const) {
      const m = new Mesh(new BoxGeometry(0.8, 1.4, len), btn);
      m.position.set(L.width / 2 + wall + 0.3, 0.3, z);
      this.group.add(m);
    }
    const sim = new Mesh(new BoxGeometry(0.4, 1, 9), new MeshStandardMaterial({ color: '#2b2f34', metalness: 1, roughness: 0.4 }));
    sim.position.set(-L.width / 2 - wall - 0.05, 0.3, -6);
    this.group.add(sim);

    // Colliders: straight walls plus 45° pieces across each rounded corner.
    const hw = L.width / 2;
    const hd = L.depth / 2;
    const h = 5;
    const r = L.cornerRadius;
    this.physics.addStaticBox({ x: 0, y: h, z: -hd - 1, hx: hw, hy: h, hz: 1 });
    this.physics.addStaticBox({ x: 0, y: h, z: hd + 1, hx: hw, hy: h, hz: 1 });
    this.physics.addStaticBox({ x: -hw - 1, y: h, z: 0, hx: 1, hy: h, hz: hd });
    this.physics.addStaticBox({ x: hw + 1, y: h, z: 0, hx: 1, hy: h, hz: hd });
    const c = r * (1 - Math.SQRT1_2);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      this.physics.addStaticBox({
        x: sx * (hw - c + 0.4),
        y: h,
        z: sz * (hd - c + 0.4),
        hx: r * 0.75,
        hy: h,
        hz: 1,
        ry: sx * sz > 0 ? Math.PI / 4 : -Math.PI / 4,
      });
    }
  }

  // ------------------------------------------------------------------ parts
  private blocked(x: number, z: number, margin: number): boolean {
    if (Math.hypot(x - this.spawn.x, z - this.spawn.z) < 5 + margin) return true;
    if (this.zones.some((zn) => Math.hypot(x - zn.position.x, z - zn.position.z) < zn.radius + margin)) return true;
    return this.keepOut.some((r) => x > r.x0 - margin && x < r.x1 + margin && z > r.z0 - margin && z < r.z1 + margin);
  }

  private onLogicBoard(x: number, z: number, m: number): boolean {
    return Math.abs(x) < this.L.width / 2 - 2.5 - m && z > -this.L.depth / 2 + 2.5 + m && z < this.L.logicBoardZMax - 1 - m;
  }

  private onSubBoard(x: number, z: number, m: number): boolean {
    const sb = this.L.subBoard;
    return x > sb.x0 + m && x < sb.x1 - m && z > sb.z0 + m && z < sb.z1 - 2 - m;
  }

  private buildParts(): void {
    const rand = mulberry32(99);
    const L = this.L;
    const m = new Matrix4();
    const q = new Quaternion();
    const up = new Vector3(0, 1, 0);

    // Shield cans: stamped steel boxes with a perforated lid.
    const [pc, pctx] = makeCanvas(256, 256);
    pctx.fillStyle = '#b7bcc2';
    pctx.fillRect(0, 0, 256, 256);
    pctx.fillStyle = '#8d939a';
    for (let y = 16; y < 256; y += 22) for (let x = 16 + ((y / 22) % 2) * 11; x < 256; x += 22) {
      pctx.beginPath();
      pctx.arc(x, y, 4, 0, Math.PI * 2);
      pctx.fill();
    }
    const perf = toTexture(pc, 4);
    this.textures.push(perf);
    const canSide = new MeshStandardMaterial({ color: '#a9aeb5', metalness: 1, roughness: 0.35 });
    let cans = 0;
    for (let tries = 0; tries < 600 && cans < 7; tries++) {
      const w = 5 + rand() * 4;
      const d = 4 + rand() * 4;
      const x = (rand() - 0.5) * (L.width - 8);
      const z = -L.depth / 2 + 4 + rand() * (L.logicBoardZMax + L.depth / 2 - 6);
      const r = Math.hypot(w, d) / 2;
      if (!this.onLogicBoard(x, z, r * 0.6) || this.blocked(x, z, r)) continue;
      const h = 0.9;
      const lidTex = perf.clone();
      lidTex.repeat.set(w / 6, d / 6);
      lidTex.wrapS = lidTex.wrapT = RepeatWrapping;
      lidTex.needsUpdate = true;
      this.textures.push(lidTex);
      const lid = new MeshStandardMaterial({ map: lidTex, metalness: 1, roughness: 0.35 });
      const can = new Mesh(new BoxGeometry(w, h, d), [canSide, canSide, lid, canSide, canSide, canSide]);
      can.position.set(x, h / 2, z);
      can.castShadow = can.receiveShadow = true;
      this.group.add(can);
      this.physics.addStaticBox({ x, y: h / 2, z, hx: w / 2, hy: h / 2, hz: d / 2 });
      this.keepOut.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });
      cans++;
    }

    // Named ICs.
    const names = ['PMIC', 'NFC', 'MODEM', 'WIFI/BT', 'GNSS', 'AUDIO', 'HAPTIC', 'CHG'];
    const icMat = new MeshStandardMaterial({ color: '#141414', roughness: 0.45, metalness: 0.1 });
    const pinMat = new MeshStandardMaterial({ color: '#c9a457', metalness: 1, roughness: 0.3 });
    let placed = 0;
    for (let tries = 0; tries < 800 && placed < names.length; tries++) {
      const w = 2 + rand() * 1.4;
      const d = 2 + rand() * 1.2;
      const x = (rand() - 0.5) * (L.width - 8);
      const z = -L.depth / 2 + 4 + rand() * (L.logicBoardZMax + L.depth / 2 - 6);
      if (!this.onLogicBoard(x, z, 1.5) || this.blocked(x, z, 2.2)) continue;
      const h = 0.5;
      const [tc, tctx] = makeCanvas(256, 256);
      tctx.fillStyle = '#151515';
      tctx.fillRect(0, 0, 256, 256);
      tctx.fillStyle = '#8f948f';
      tctx.font = `600 50px ${FONT_MONO}`;
      tctx.textAlign = 'center';
      tctx.fillText(names[placed]!, 128, 120);
      tctx.font = `400 26px ${FONT_MONO}`;
      tctx.fillText(`IC${placed + 10} · ${(rand() * 9000 + 1000) | 0}`, 128, 170);
      tctx.beginPath();
      tctx.arc(36, 36, 10, 0, Math.PI * 2);
      tctx.fill();
      const tex = toTexture(tc);
      this.textures.push(tex);
      const ic = new Mesh(new BoxGeometry(w, h, d), [icMat, icMat, new MeshStandardMaterial({ map: tex, roughness: 0.45 }), icMat, icMat, icMat]);
      ic.position.set(x, h / 2, z);
      ic.castShadow = ic.receiveShadow = true;
      this.group.add(ic);
      const pins = new InstancedMesh(new BoxGeometry(0.1, 0.07, 0.3), pinMat, 24);
      let k = 0;
      for (let i = 0; i < 6; i++) {
        const t = -w / 2 + ((i + 0.5) / 6) * w;
        const u = -d / 2 + ((i + 0.5) / 6) * d;
        for (const side of [-1, 1]) {
          m.makeTranslation(x + t, 0.04, z + side * (d / 2 + 0.13));
          pins.setMatrixAt(k++, m);
          m.compose(new Vector3(x + side * (w / 2 + 0.13), 0.04, z + u), q.setFromAxisAngle(up, Math.PI / 2), new Vector3(1, 1, 1));
          pins.setMatrixAt(k++, m);
        }
      }
      this.group.add(pins);
      this.physics.addStaticBox({ x, y: h / 2, z, hx: w / 2, hy: h / 2, hz: d / 2 });
      this.keepOut.push({ x0: x - w / 2 - 0.4, x1: x + w / 2 + 0.4, z0: z - d / 2 - 0.4, z1: z + d / 2 + 0.4 });
      placed++;
    }

    // Dense SMD field — real boards have almost no empty copper.
    const max = 1400;
    const smd = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ color: '#ffffff', roughness: 0.5, metalness: 0.25 }), max);
    smd.castShadow = false; // tiny parts: shadows are invisible but cost a full pass
    smd.receiveShadow = true;
    const colors = ['#2b2b2b', '#c9a457', '#8a6b3d', '#1d1d1d', '#d6d0c4', '#3a3a3a', '#6b4a2a'];
    let count = 0;
    for (let tries = 0; tries < 12000 && count < max; tries++) {
      const x = (rand() - 0.5) * L.width;
      const z = (rand() - 0.5) * L.depth;
      if (!(this.onLogicBoard(x, z, 0) || this.onSubBoard(x, z, 0)) || this.blocked(x, z, 0.4)) continue;
      const long = rand() > 0.45;
      const sx = long ? 0.35 + rand() * 0.45 : 0.18 + rand() * 0.25;
      const sz = long ? 0.18 + rand() * 0.14 : 0.18 + rand() * 0.25;
      const sy = 0.08 + rand() * 0.22;
      q.setFromAxisAngle(up, rand() > 0.5 ? 0 : Math.PI / 2);
      m.compose(new Vector3(x, sy / 2, z), q, new Vector3(sx, sy, sz));
      smd.setMatrixAt(count, m);
      smd.setColorAt(count, new Color(colors[Math.floor(rand() * colors.length)]!));
      count++;
    }
    smd.count = count;
    this.group.add(smd);

    // Screws holding the board and brackets.
    const screwHead = new MeshStandardMaterial({ color: '#9aa0a8', metalness: 1, roughness: 0.25 });
    const screwGeo = new CylinderGeometry(0.55, 0.55, 0.25, 20);
    const hw = L.width / 2;
    const hd = L.depth / 2;
    const screws: [number, number][] = [
      [-hw + 4, -hd + 4], [hw - 4, -hd + 4], [-hw + 4, L.logicBoardZMax - 2], [hw - 4, L.logicBoardZMax - 2],
      [-hw + 4, hd - 4], [hw - 4, hd - 4], [L.subBoard.x0 + 1.5, L.subBoard.z0 + 1.5], [L.subBoard.x1 - 1.5, L.subBoard.z0 + 1.5],
      [0, -hd + 3],
    ];
    for (const [x, z] of screws) {
      const sc = new Mesh(screwGeo, screwHead);
      sc.position.set(x, 0.13, z);
      sc.receiveShadow = true;
      this.group.add(sc);
      const slot = new Mesh(new BoxGeometry(0.7, 0.05, 0.12), new MeshBasicMaterial({ color: '#2a2d31' }));
      slot.position.set(x, 0.27, z);
      slot.rotation.y = Math.PI / 4;
      this.group.add(slot, slot.clone().rotateY(Math.PI / 2));
    }

    // Loudspeaker and haptic engine in the bottom corners.
    const [gc, gctx] = makeCanvas(256, 256);
    gctx.fillStyle = '#16181b';
    gctx.fillRect(0, 0, 256, 256);
    gctx.fillStyle = '#050506';
    for (let y = 14; y < 256; y += 18) for (let x = 14; x < 256; x += 18) {
      gctx.beginPath();
      gctx.arc(x, y, 5, 0, Math.PI * 2);
      gctx.fill();
    }
    const grille = toTexture(gc);
    this.textures.push(grille);
    const dark = new MeshStandardMaterial({ color: '#1c1f23', roughness: 0.6, metalness: 0.3 });
    const speaker = new Mesh(new BoxGeometry(9, 1.6, 7), [dark, dark, new MeshStandardMaterial({ map: grille, roughness: 0.7 }), dark, dark, dark]);
    speaker.position.set(-hw + 7.5, 0.8, hd - 6);
    speaker.castShadow = speaker.receiveShadow = true;
    this.group.add(speaker);
    this.physics.addStaticBox({ x: speaker.position.x, y: 0.8, z: speaker.position.z, hx: 4.5, hy: 0.8, hz: 3.5 });
    const taptic = new Mesh(new BoxGeometry(9, 1.6, 5), new MeshStandardMaterial({ color: '#b9bec4', metalness: 1, roughness: 0.3 }));
    taptic.position.set(hw - 7.5, 0.8, hd - 6);
    taptic.castShadow = taptic.receiveShadow = true;
    this.group.add(taptic);
    this.physics.addStaticBox({ x: taptic.position.x, y: 0.8, z: taptic.position.z, hx: 4.5, hy: 0.8, hz: 2.5 });
  }

  // ------------------------------------------------------------------ packets
  private buildPackets(): void {
    const rand = mulberry32(3);
    const n = Math.min(240, this.routes.length * 6);
    this.packets = new InstancedMesh(new BoxGeometry(0.16, 0.06, 0.7), new MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), n);
    for (let i = 0; i < n; i++) {
      const route = i % this.routes.length;
      const r = this.routes[route]!;
      this.packetState.push({ route, t: rand(), speed: 0.08 + rand() * 0.12, offset: r.kind === 'flex' ? (rand() - 0.5) * 1 : 0 });
      this.packets.setColorAt(i, r.color.clone().multiplyScalar(2.6));
    }
    this.packets.frustumCulled = false;
    this.group.add(this.packets);
  }

  private sample(route: Route, t: number): { x: number; z: number; angle: number } {
    const d = t * route.total;
    let i = 1;
    while (i < route.lengths.length - 1 && route.lengths[i]! < d) i++;
    const a = route.points[i - 1]!;
    const b = route.points[i]!;
    const seg = route.lengths[i]! - route.lengths[i - 1]!;
    const k = seg > 0 ? (d - route.lengths[i - 1]!) / seg : 0;
    return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, angle: Math.atan2(b.x - a.x, b.z - a.z) };
  }

  update(dt: number): void {
    for (let i = 0; i < this.packetState.length; i++) {
      const p = this.packetState[i]!;
      const route = this.routes[p.route]!;
      p.t += (dt * p.speed * 40) / route.total;
      if (p.t > 1) p.t -= 1;
      const s = this.sample(route, p.t);
      const ox = Math.cos(s.angle) * p.offset;
      const oz = -Math.sin(s.angle) * p.offset;
      this.tmp.position.set(s.x + ox, 0.05, s.z + oz);
      this.tmp.rotation.set(0, s.angle, 0);
      this.tmp.updateMatrix();
      this.packets.setMatrixAt(i, this.tmp.matrix);
    }
    this.packets.instanceMatrix.needsUpdate = true;
  }
}
