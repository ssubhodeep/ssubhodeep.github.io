import {
  AdditiveBlending,
  BoxGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Quaternion,
  RingGeometry,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  TorusGeometry,
  Vector3,
  type Material,
} from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Portfolio } from '../../../domain/portfolio';
import { projectsIn } from '../../../domain/portfolio';
import type { LandmarkKind, Zone } from '../../../domain/zone';
import type { Physics } from '../../physics/Physics';
import { FONT_DISPLAY, FONT_MONO, fitText, labelTexture, makeCanvas, ringTexture, toTexture } from '../canvas';
import { mulberry32 } from './random';

export interface LandmarkFrame {
  readonly time: number;
  readonly dt: number;
  /** 0 = far away, 1 = player inside the zone. Smoothed. */
  readonly focus: number;
}

export interface Landmark {
  readonly zone: Zone;
  readonly group: Group;
  update(frame: LandmarkFrame): void;
  onEnter?(): void;
}

export interface LandmarkDeps {
  readonly physics: Physics;
  readonly portfolio: Portfolio;
}

interface Behaviour {
  update?(frame: LandmarkFrame): void;
  enter?(): void;
}

type Builder = (zone: Zone, deps: LandmarkDeps, root: Group) => Behaviour;

const GOLD = new MeshStandardMaterial({ color: '#d4ad5c', metalness: 1, roughness: 0.28 });
const BLACK = new MeshStandardMaterial({ color: '#101112', roughness: 0.42, metalness: 0.1 });

const glow = (color: string, k = 2.2): MeshBasicMaterial =>
  new MeshBasicMaterial({ color: new Color(color).multiplyScalar(k), toneMapped: false });

function add<T extends Object3D>(parent: Object3D, obj: T, x = 0, y = 0, z = 0, shadow = true): T {
  obj.position.set(x, y, z);
  obj.traverse((o) => {
    if ((o as Mesh).isMesh) {
      o.castShadow = shadow;
      o.receiveShadow = true;
    }
  });
  parent.add(obj);
  return obj;
}

/** Pins along the edges of a rectangular chip. */
function pins(parent: Object3D, w: number, d: number, perSide: number, sides: 2 | 4, y = 0.06): void {
  const count = perSide * sides;
  const mesh = new InstancedMesh(new BoxGeometry(0.22, 0.1, 0.7), GOLD, count);
  const m = new Matrix4();
  const rot = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2);
  const one = new Vector3(1, 1, 1);
  const id = new Quaternion();
  let k = 0;
  for (let i = 0; i < perSide; i++) {
    const t = -w / 2 + ((i + 0.5) / perSide) * w;
    m.compose(new Vector3(t, y, -d / 2 - 0.3), id, one);
    mesh.setMatrixAt(k++, m);
    m.compose(new Vector3(t, y, d / 2 + 0.3), id, one);
    mesh.setMatrixAt(k++, m);
    if (sides === 4) {
      const u = -d / 2 + ((i + 0.5) / perSide) * d;
      m.compose(new Vector3(-w / 2 - 0.3, y, u), rot, one);
      mesh.setMatrixAt(k++, m);
      m.compose(new Vector3(w / 2 + 0.3, y, u), rot, one);
      mesh.setMatrixAt(k++, m);
    }
  }
  mesh.receiveShadow = true;
  parent.add(mesh);
}

/** A box whose top face carries a texture. */
function labelledBox(w: number, h: number, d: number, top: CanvasTexture | ReturnType<typeof labelTexture>, side: Material, topRough = 0.4, topMetal = 0.2): Mesh {
  const topMat = new MeshStandardMaterial({ map: top, roughness: topRough, metalness: topMetal });
  return new Mesh(new BoxGeometry(w, h, d), [side, side, topMat, side, side, side]);
}

// ---------------------------------------------------------------- SoC (intro)
const soc: Builder = (zone, { physics, portfolio }, root) => {
  const g = new Group();
  add(g, new Mesh(new BoxGeometry(10, 1.2, 10), BLACK), 0, 0.6, 0);
  const [c, ctx] = makeCanvas(1024, 1024);
  const grd = ctx.createLinearGradient(0, 0, 1024, 1024);
  grd.addColorStop(0, '#9aa0a6');
  grd.addColorStop(0.5, '#c9cdd1');
  grd.addColorStop(1, '#8b9095');
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 1024, 1024);
  ctx.fillStyle = '#1b1e21';
  ctx.textAlign = 'center';
  ctx.font = `700 108px ${FONT_DISPLAY}`;
  fitText(ctx, portfolio.profile.name.toUpperCase(), 512, 430, 900);
  ctx.font = `500 54px ${FONT_MONO}`;
  fitText(ctx, portfolio.profile.role.toUpperCase(), 512, 530, 680);
  ctx.font = `400 34px ${FONT_MONO}`;
  fitText(ctx, 'U1 · ARM64-V8A · KOTLIN · FLUTTER · 6.5+ YRS', 512, 610, 680);
  ctx.fillText(`${portfolio.profile.location.toUpperCase()} · REV 2026`, 512, 660);
  ctx.beginPath();
  ctx.arc(110, 110, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#1b1e21';
  ctx.strokeRect(70, 260, 884, 480);
  const spreader = labelledBox(8.2, 0.26, 8.2, toTexture(c, 8), new MeshStandardMaterial({ color: '#a8adb2', metalness: 0.9, roughness: 0.35 }), 0.35, 0.85);
  add(g, spreader, 0, 1.33, 0);
  pins(g, 10, 10, 22, 4);
  // Glowing frame that pulses with "clock" activity.
  const frameMat = glow(zone.accent, 1.6);
  for (const [w, d, x, z] of [[8.6, 0.12, 0, 4.3], [8.6, 0.12, 0, -4.3], [0.12, 8.6, 4.3, 0], [0.12, 8.6, -4.3, 0]] as const) {
    add(g, new Mesh(new BoxGeometry(w, 0.08, d), frameMat), x, 1.24, z, false);
  }
  // Shield-can fence around the SoC (lid removed, like a teardown).
  const fence = new MeshStandardMaterial({ color: '#aab0b7', metalness: 1, roughness: 0.3 });
  for (const [w, d, x, z] of [[13.6, 0.18, 0, 6.8], [13.6, 0.18, 0, -6.8], [0.18, 13.6, 6.8, 0], [0.18, 13.6, -6.8, 0]] as const) {
    add(g, new Mesh(new BoxGeometry(w, 0.45, d), fence), x, 0.225, z);
  }
  physics.addStaticBox({ x: zone.position.x, y: 0.73, z: zone.position.z, hx: 5, hy: 0.73, hz: 5 });
  root.add(g);
  const base = frameMat.color.clone();
  return { update: ({ time, focus }) => {
    const pulse = 0.7 + Math.sin(time * 3) * 0.3;
    frameMat.color.copy(base).multiplyScalar(0.6 + pulse * (0.6 + focus * 1.4));
  } };
};

// ---------------------------------------------------------------- Battery (impact)
const battery: Builder = (zone, { physics, portfolio }, root) => {
  const g = new Group();
  const W = 50;
  const D = 32;
  const H = 1.2;
  const B = 2.2; // bevel width, so the player can roll up onto the battery
  const pts: number[] = [];
  for (const [x, y, z] of [
    [-W / 2, 0, -D / 2], [W / 2, 0, -D / 2], [-W / 2, 0, D / 2], [W / 2, 0, D / 2],
    [-W / 2 + B, H, -D / 2 + B], [W / 2 - B, H, -D / 2 + B], [-W / 2 + B, H, D / 2 - B], [W / 2 - B, H, D / 2 - B],
  ] as const) pts.push(x, y, z);
  const foil = new MeshStandardMaterial({ color: '#2a2d33', metalness: 0.75, roughness: 0.38 });
  add(g, new Mesh(new ConvexGeometry(chunk3(pts)), foil), 0, 0, 0);
  const label = labelTexture({
    width: 2048,
    height: 1100,
    background: '#16181c',
    color: '#e9ecef',
    lines: [
      ['BT1 · Li-ion POLYMER · SUBHODEEP.DEV', 64, FONT_MONO, '#8a919a'],
      [portfolio.stats.slice(0, 3).map((s) => s.value).join('    ·    '), 230],
      ['YEARS  ·  APPS ON THE PLAY STORE  ·  CRASH RATE', 62, FONT_MONO, '#c9ced4'],
      [portfolio.stats.slice(3).map((s) => `${s.value} ${s.label}`).join('   ·   ').toUpperCase(), 40, FONT_MONO, '#8a919a'],
      ['3.85 V  ·  4,999 mAh  ·  ZERO-CRASH CHEMISTRY  ·  DO NOT PUNCTURE', 36, FONT_MONO, '#5c636c'],
    ],
  });
  const lw = W - B * 2 - 2;
  const plane = new Mesh(new PlaneGeometry(lw, lw * (1100 / 2048)), new MeshStandardMaterial({ map: label, roughness: 0.6, metalness: 0.2 }));
  plane.rotation.x = -Math.PI / 2;
  add(g, plane, 0, H + 0.01, 1.2, false);
  // Charge indicator along the top edge.
  const bars: MeshBasicMaterial[] = [];
  for (let i = 0; i < 10; i++) {
    const m = glow(zone.accent, 0.3);
    bars.push(m);
    add(g, new Mesh(new BoxGeometry(3.2, 0.12, 0.9), m), -16.2 + i * 3.6, H + 0.06, -D / 2 + B + 1.2, false);
  }
  // Connector tab where the flex cable leaves for the logic board.
  add(g, new Mesh(new BoxGeometry(4, 0.3, 2), GOLD), 0, 0.15, -D / 2 - 0.6);
  physics.addStaticHull(new Float32Array(pts), zone.position.x, 0, zone.position.z);
  root.add(g);
  const base = new Color(zone.accent);
  return { update: ({ time, focus }) => {
    const level = focus > 0.5 ? 10 : Math.floor((time * 3) % 11);
    bars.forEach((m, i) => m.color.copy(base).multiplyScalar(i < level ? 1.4 + focus * 1.6 : 0.12));
  } };
};

function chunk3(flat: number[]): Vector3[] {
  const out: Vector3[] = [];
  for (let i = 0; i < flat.length; i += 3) out.push(new Vector3(flat[i], flat[i + 1], flat[i + 2]));
  return out;
}

// ---------------------------------------------------------------- RAM (work)
const ram: Builder = (zone, { physics, portfolio }, root) => {
  const g = new Group();
  const jobs = [...portfolio.experience].reverse(); // oldest → newest, left → right
  const leds: MeshBasicMaterial[] = [];
  jobs.forEach((job, i) => {
    const h = 1 + i * 0.5;
    const x = (i - (jobs.length - 1) / 2) * 4.3;
    const top = labelTexture({
      width: 512,
      height: 1100,
      background: '#121315',
      lines: [
        [`U${4 + i}`, 44, FONT_MONO, '#6f7680'],
        [job.period.replace(' — ', '–').replace('Present', 'NOW').toUpperCase(), 52, FONT_MONO, zone.accent],
        [job.company.split(' ').slice(0, 2).join(' ').toUpperCase(), 70],
        [job.role.toUpperCase(), 40, FONT_MONO, '#aab'],
        [`LPDDR · ${8 << i}GB`, 34, FONT_MONO, '#555c66'],
      ],
    });
    const chip = labelledBox(3.4, h, 6.6, top, BLACK, 0.5, 0.1);
    add(g, chip, x, h / 2, 0);
    // Long-side pins.
    const pinMesh = new InstancedMesh(new BoxGeometry(0.7, 0.1, 0.22), GOLD, 24);
    const m = new Matrix4();
    for (let k = 0; k < 12; k++) {
      const z = -3.3 + ((k + 0.5) / 12) * 6.6;
      m.makeTranslation(x - 2, 0.06, z);
      pinMesh.setMatrixAt(k * 2, m);
      m.makeTranslation(x + 2, 0.06, z);
      pinMesh.setMatrixAt(k * 2 + 1, m);
    }
    g.add(pinMesh);
    const led = glow(zone.accent, 0.5);
    leds.push(led);
    add(g, new Mesh(new BoxGeometry(0.5, 0.2, 0.5), led), x, h + 0.1, 2.7, false);
    physics.addStaticBox({ x: zone.position.x + x, y: h / 2, z: zone.position.z, hx: 1.7, hy: h / 2, hz: 3.3 });
  });
  root.add(g);
  const base = new Color(zone.accent);
  const rand = mulberry32(5);
  const next = leds.map(() => 0);
  return { update: ({ time, focus }) => {
    leds.forEach((m, i) => {
      if (time > next[i]!) {
        next[i] = time + 0.05 + rand() * 0.4;
        m.color.copy(base).multiplyScalar(rand() > 0.4 ? 2 + focus * 2 : 0.2);
      }
    });
  } };
};

// ---------------------------------------------------------------- Antenna (fleet)
const antenna: Builder = (zone, { physics }, root) => {
  const g = new Group();
  const copper = new MeshStandardMaterial({ color: '#c98a4b', metalness: 1, roughness: 0.3, emissive: new Color(zone.accent), emissiveIntensity: 0.05 });
  // Flat circular coil (like a phone's wireless-charging / NFC coil) on a ferrite disc.
  add(g, new Mesh(new CylinderGeometry(6.6, 6.6, 0.12, 64), new MeshStandardMaterial({ color: '#15171a', roughness: 0.8 })), 0, 0.06, 0, false);
  for (let t = 0; t < 9; t++) {
    const ring = new Mesh(new TorusGeometry(2 + t * 0.5, 0.11, 6, 72), copper);
    ring.rotation.x = Math.PI / 2;
    add(g, ring, 0, 0.16, 0, false);
  }
  // BLE chip at the centre with a glowing status LED.
  add(g, new Mesh(new BoxGeometry(2.2, 0.5, 2.2), BLACK), 0, 0.25, 0);
  const tipMat = glow(zone.accent, 3);
  add(g, new Mesh(new SphereGeometry(0.35, 20, 12), tipMat), 0, 0.6, 0, false);
  physics.addStaticBox({ x: zone.position.x, y: 0.25, z: zone.position.z, hx: 1.1, hy: 0.25, hz: 1.1 });

  // BLE waves.
  const waves: Mesh<RingGeometry, MeshBasicMaterial>[] = [];
  for (let i = 0; i < 4; i++) {
    const w = new Mesh(
      new RingGeometry(0.94, 1, 64),
      new MeshBasicMaterial({ color: new Color(zone.accent).multiplyScalar(2), transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, toneMapped: false }),
    );
    w.rotation.x = -Math.PI / 2;
    add(g, w, 0, 0.25, 0, false);
    waves.push(w);
  }

  // A small truck doing laps, carrying an ELD dongle. It's kinematic, so it pushes you.
  const truck = new Group();
  const white = new MeshStandardMaterial({ color: '#e9ecef', roughness: 0.5 });
  const trailerTex = labelTexture({ width: 1024, height: 256, background: '#d0d4d9', color: '#20252b', lines: [['FLEET 042 · HOS OK', 120]] });
  add(truck, new Mesh(new BoxGeometry(1.7, 1.5, 1.6), white), 0, 1.05, 2.4);
  add(truck, new Mesh(new BoxGeometry(1.5, 0.6, 0.05), new MeshStandardMaterial({ color: '#0d1b2a', roughness: 0.1, metalness: 0.6 })), 0, 1.4, 3.21, false);
  const trailerSide = new MeshStandardMaterial({ map: trailerTex, roughness: 0.6 });
  const plain = new MeshStandardMaterial({ color: '#c9cdd2', roughness: 0.6 });
  add(truck, new Mesh(new BoxGeometry(1.9, 1.9, 4.6), [trailerSide, trailerSide, plain, plain, plain, plain]), 0, 1.35, -1);
  const wheelGeo = new CylinderGeometry(0.38, 0.38, 0.3, 16);
  const tyre = new MeshStandardMaterial({ color: '#111', roughness: 0.9 });
  for (const z of [2.4, 0.2, -2.6]) {
    for (const x of [-0.95, 0.95]) {
      const w = add(truck, new Mesh(wheelGeo, tyre), x, 0.38, z);
      w.rotation.z = Math.PI / 2;
    }
  }
  const headlight = glow('#fff4d6', 3);
  add(truck, new Mesh(new BoxGeometry(0.3, 0.2, 0.05), headlight), -0.55, 0.65, 3.22, false);
  add(truck, new Mesh(new BoxGeometry(0.3, 0.2, 0.05), headlight), 0.55, 0.65, 3.22, false);
  const dongle = glow(zone.accent, 0.4);
  add(truck, new Mesh(new BoxGeometry(0.5, 0.25, 0.5), dongle), 0, 1.92, 2.4, false);
  truck.scale.setScalar(0.8);
  g.add(truck);
  const truckBody = physics.addKinematicBox(0.8, 0.9, 2.4);
  root.add(g);

  const base = new Color(zone.accent);
  const R = 7.3;
  return { update: ({ time, focus }) => {
    waves.forEach((w, i) => {
      const k = ((time * 0.45 + i / waves.length) % 1);
      const s = 1 + k * R * 1.15;
      w.scale.setScalar(s);
      w.material.opacity = (1 - k) * (0.35 + focus * 0.5);
    });
    tipMat.color.copy(base).multiplyScalar(2 + Math.sin(time * 6) * 0.8 + focus * 2);
    const a = time * 0.22;
    const x = Math.cos(a) * R;
    const z = Math.sin(a) * R;
    truck.position.set(x, 0, z);
    truck.rotation.y = -a + Math.PI; // tangent to the circle (moving counter-clockwise from above)
    truckBody.setNextKinematicTranslation({ x: zone.position.x + x, y: 0.9, z: zone.position.z + z });
    truckBody.setNextKinematicRotation({ x: 0, y: Math.sin(truck.rotation.y / 2), z: 0, w: Math.cos(truck.rotation.y / 2) });
    // The dongle lights up whenever a wave passes the truck.
    const hit = waves.some((w) => Math.abs(w.scale.x - R) < 0.8);
    dongle.color.copy(base).multiplyScalar(hit ? 4 : 0.4);
  } };
};

// ---------------------------------------------------------------- App towers (apps)
const apps: Builder = (zone, { physics, portfolio }, root) => {
  const g = new Group();
  const list = projectsIn(portfolio, ['fintech', 'enterprise', 'consumer', 'freelance']);
  const palette = ['#ff7ac6', '#7aa2ff', '#ffd166', '#3ddc97', '#4cc9f0', '#b388ff', '#ff9f43', '#c3f73a'];
  const rand = mulberry32(11);
  const cols = 4;
  const items: { label: string; icon: string }[] = [
    ...list.map((p) => ({ label: p.name, icon: p.icon })),
    { label: '+ 30 more', icon: '▦' },
  ];
  while (items.length < 12) items.push({ label: '', icon: '' });
  const tops: Mesh[] = [];
  items.forEach((item, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = (col - (cols - 1) / 2) * 3.1;
    const z = (row - 1) * 3.1;
    const h = item.label ? 1.2 + rand() * 3 : 0.5 + rand() * 0.6;
    const color = palette[i % palette.length]!;
    const mat = new MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.05 });
    add(g, new Mesh(new RoundedBoxGeometry(2.7, h, 2.7, 3, 0.45), mat), x, h / 2, z);
    if (item.label) {
      const [c, ctx] = makeCanvas(256, 256);
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 256, 256);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `120px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
      ctx.fillText(item.icon, 128, 108);
      ctx.fillStyle = '#0b0d10';
      ctx.font = `700 30px ${FONT_DISPLAY}`;
      fitText(ctx, item.label, 128, 210, 230);
      const top = new Mesh(new PlaneGeometry(2.2, 2.2), new MeshStandardMaterial({ map: toTexture(c), roughness: 0.4 }));
      top.rotation.x = -Math.PI / 2;
      add(g, top, x, h + 0.01, z, false);
      tops.push(top);
    }
    physics.addStaticBox({ x: zone.position.x + x, y: h / 2, z: zone.position.z + z, hx: 1.35, hy: h / 2, hz: 1.35 });
  });
  root.add(g);
  return {};
};

// ---------------------------------------------------------------- Skill blocks (toolkit)
const components: Builder = (zone, { physics, portfolio }, root) => {
  const palette = ['#c3f73a', '#3ddc97', '#4cc9f0', '#7aa2ff', '#b388ff', '#ff7ac6', '#ffd166', '#ff9f43'];
  const blocks: Object3D[] = [];
  const rand = mulberry32(21);
  let i = 0;
  portfolio.skills.forEach((group, gi) => {
    const color = palette[gi % palette.length]!;
    for (const skill of group.skills) {
      const w = Math.min(4.2, Math.max(1.8, 0.9 + skill.length * 0.2));
      const h = 0.9;
      const d = 1.2;
      const [c, ctx] = makeCanvas(512, 128);
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 512, 128);
      ctx.fillStyle = '#0b0d10';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `700 58px ${FONT_DISPLAY}`;
      fitText(ctx, skill, 256, 68, 470);
      const face = new MeshStandardMaterial({ map: toTexture(c), roughness: 0.4 });
      const end = new MeshStandardMaterial({ color, roughness: 0.4 });
      const mesh = new Mesh(new BoxGeometry(w, h, d), [end, end, face, face, face, face]);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      // Loose spiral around the zone centre.
      const a = i * 2.4;
      const r = 1.2 + Math.sqrt(i) * 1.18;
      mesh.position.set(zone.position.x + Math.cos(a) * r, h / 2 + 0.02 + (rand() > 0.85 ? h : 0), zone.position.z + Math.sin(a) * r * 0.8);
      mesh.rotation.y = rand() * Math.PI;
      root.add(mesh);
      physics.addDynamicBox(mesh, w / 2, h / 2, d / 2, 0.35);
      blocks.push(mesh);
      i++;
    }
  });
  // A few electrolytic capacitors to knock over.
  const capMat = new MeshStandardMaterial({ color: '#23306b', roughness: 0.35, metalness: 0.3 });
  const capTop = new MeshStandardMaterial({ color: '#c8ccd2', metalness: 1, roughness: 0.3 });
  for (let k = 0; k < 6; k++) {
    const cap = new Group();
    add(cap, new Mesh(new CylinderGeometry(0.55, 0.55, 1.5, 24), capMat));
    add(cap, new Mesh(new CylinderGeometry(0.5, 0.5, 0.05, 24), capTop), 0, 0.76, 0);
    const a = (k / 6) * Math.PI * 2 + 0.3;
    cap.position.set(zone.position.x + Math.cos(a) * 8, 0.76, zone.position.z + Math.sin(a) * 6.5);
    root.add(cap);
    physics.addDynamicCylinder(cap, 0.75, 0.55, 0.4);
  }
  return {};
};

// ---------------------------------------------------------------- Camera module (about)
const camera: Builder = (zone, { physics }, root) => {
  const g = new Group();
  // Raised camera island, like the back of a flagship phone.
  const glass = new MeshPhysicalMaterial({ color: '#15171c', metalness: 0.5, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 });
  add(g, new Mesh(new RoundedBoxGeometry(12.4, 1, 12.4, 6, 2.6), glass), 0, 0.5, 0);
  const ringMat = new MeshStandardMaterial({ color: '#c9ccd4', metalness: 1, roughness: 0.2 });
  const lensMat = new MeshPhysicalMaterial({
    color: '#0a1024',
    metalness: 0.1,
    roughness: 0.04,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
    iridescence: 1,
    iridescenceIOR: 1.6,
    iridescenceThicknessMinimum: 200,
    iridescenceThicknessMaximum: 800,
  });
  // Main, ultra-wide and telephoto, packed tight.
  const lenses: [number, number, number][] = [[-2.9, -2.9, 2.45], [-2.9, 2.9, 2.45], [2.9, 0, 2.45]];
  const pupil = new MeshStandardMaterial({ color: '#05070c', roughness: 0.1 });
  for (const [x, z, r] of lenses) {
    add(g, new Mesh(new CylinderGeometry(r, r, 0.8, 64), ringMat), x, 1.35, z);
    add(g, new Mesh(new CylinderGeometry(r * 0.84, r * 0.84, 0.82, 64), BLACK), x, 1.37, z);
    add(g, new Mesh(new CylinderGeometry(r * 0.62, r * 0.62, 0.84, 48), pupil), x, 1.38, z, false);
    const dome = new Mesh(new SphereGeometry(r * 0.7, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), lensMat);
    dome.scale.y = 0.35;
    add(g, dome, x, 1.78, z);
    physics.addStaticCylinder(zone.position.x + x, 1, zone.position.z + z, 0.8, r);
  }
  const flashMat = glow('#ffe7b8', 1);
  add(g, new Mesh(new CylinderGeometry(0.75, 0.75, 0.2, 32), flashMat), 3.1, 1.08, -4.1, false);
  add(g, new Mesh(new CylinderGeometry(0.6, 0.6, 0.2, 32), new MeshStandardMaterial({ color: '#07080b', roughness: 0.05, metalness: 0.4 })), 3.1, 1.08, 4.1, false);
  add(g, new Mesh(new CylinderGeometry(0.18, 0.18, 0.2, 16), BLACK), 4.6, 1.08, 2.4, false);
  physics.addStaticBox({ x: zone.position.x, y: 0.5, z: zone.position.z, hx: 6.2, hy: 0.5, hz: 6.2 });
  root.add(g);

  let flashT = 10;
  return {
    update(frame) {
      flashT += frame.dt;
      const k = Math.max(0, 1 - flashT / 0.35);
      flashMat.color.set('#ffe7b8').multiplyScalar(1 + k * 14);
    },
    enter() {
      flashT = 0;
    },
  };
};

// ---------------------------------------------------------------- USB-C port (contact)
const usb: Builder = (zone, { physics }, root) => {
  const g = new Group();
  const steel = new MeshStandardMaterial({ color: '#c3c7cc', metalness: 1, roughness: 0.25 });
  add(g, new Mesh(new RoundedBoxGeometry(7.6, 1.8, 4.6, 4, 0.85), steel), 0, 0.9, 4.6);
  // The opening faces the board edge.
  add(g, new Mesh(new RoundedBoxGeometry(7, 1.1, 0.4, 3, 0.5), new MeshStandardMaterial({ color: '#050505', roughness: 0.9 })), 0, 0.2, 9.6, false);
  const tongue = glow(zone.accent, 1.5);
  add(g, new Mesh(new BoxGeometry(5, 0.28, 0.1), tongue), 0, 0.2, 9.82, false);
  // Glowing strip on the board side of the housing.
  add(g, new Mesh(new BoxGeometry(5, 0.2, 0.1), tongue), 0, 1.3, 2.28, false);
  physics.addStaticBox({ x: zone.position.x, y: 0.9, z: zone.position.z + 4.6, hx: 3.8, hy: 0.9, hz: 2.3 });
  root.add(g);
  const base = new Color(zone.accent);
  return { update: ({ time, focus }) => {
    tongue.color.copy(base).multiplyScalar(1.2 + focus * 3 + Math.sin(time * 4) * 0.3);
  } };
};

const BUILDERS: Record<LandmarkKind, Builder> = { soc, battery, ram, antenna, apps, components, camera, usb };

/** Hologram title + ground halo shared by every landmark. */
function hologram(zone: Zone, height: number): { sprite: Sprite; halo: Mesh<PlaneGeometry, MeshBasicMaterial> } {
  const tex = labelTexture({
    width: 1024,
    height: 300,
    lines: [
      [`${zone.ref} · ${zone.component.toUpperCase()}`, 46, FONT_MONO, zone.accent],
      [zone.title, 120, undefined, '#ffffff'],
    ],
  });
  const sprite = new Sprite(new SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.6 }));
  sprite.scale.set(10, 2.9, 1);
  sprite.position.y = height;
  sprite.renderOrder = 10;
  const halo = new Mesh(
    new PlaneGeometry(zone.radius * 2.25, zone.radius * 2.25),
    new MeshBasicMaterial({ map: ringTexture(zone.accent), transparent: true, blending: AdditiveBlending, depthWrite: false, opacity: 0.25, toneMapped: false }),
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.03;
  return { sprite, halo };
}

const HOLO_HEIGHT: Record<LandmarkKind, number> = { soc: 5, battery: 4.5, ram: 5.4, antenna: 5.5, apps: 7, components: 4.5, camera: 5, usb: 5 };

export function createLandmark(zone: Zone, deps: LandmarkDeps): Landmark {
  const group = new Group();
  group.name = `landmark-${zone.id}`;
  const local = new Group();
  local.position.set(zone.position.x, 0, zone.position.z);
  group.add(local);
  // Dynamic objects (skill blocks) live in world space, the rest in local space.
  const root = zone.landmark === 'components' ? group : local;
  const behaviour = BUILDERS[zone.landmark](zone, deps, root);
  const { sprite, halo } = hologram(zone, HOLO_HEIGHT[zone.landmark]);
  local.add(sprite, halo);
  const baseY = sprite.position.y;
  return {
    zone,
    group,
    update(frame) {
      behaviour.update?.(frame);
      sprite.position.y = baseY + Math.sin(frame.time * 1.2 + zone.position.x) * 0.25 + frame.focus * 0.8;
      sprite.material.opacity = 0.45 + frame.focus * 0.55;
      halo.material.opacity = 0.18 + frame.focus * 0.7;
      halo.rotation.z += frame.dt * (0.05 + frame.focus * 0.3);
    },
    onEnter() {
      behaviour.enter?.();
    },
  };
}
