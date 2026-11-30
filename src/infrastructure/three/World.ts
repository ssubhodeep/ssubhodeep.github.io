import {
  Color,
  type Texture,
  DirectionalLight,
  FogExp2,
  HalfFloatType,
  HemisphereLight,
  MathUtils,
  PCFShadowMap,
  PMREMGenerator,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BloomEffect, EffectComposer, EffectPass, RenderPass, ToneMappingEffect, ToneMappingMode, VignetteEffect } from 'postprocessing';
import type { Actions, ExperienceStore } from '../../application/experience';
import { ZoneTracker } from '../../application/zoneTracker';
import type { Portfolio } from '../../domain/portfolio';
import type { SectionId, Vec2, Zone } from '../../domain/zone';
import type { SoundEngine } from '../audio/SoundEngine';
import type { Capabilities } from '../capabilities';
import type { Input } from '../input/Input';
import { Physics } from '../physics/Physics';
import { FONT_DISPLAY, FONT_MONO } from './canvas';
import { Atmosphere } from './world/Atmosphere';
import { Board, type PhoneLayout } from './world/Board';
import { CameraRig } from './world/CameraRig';
import { createLandmark, type Landmark } from './world/landmarks';
import { Phone } from './world/Phone';
import { Player } from './world/Player';

export interface WorldOptions {
  canvas: HTMLCanvasElement;
  store: ExperienceStore;
  actions: Actions;
  portfolio: Portfolio;
  zones: readonly Zone[];
  layout: PhoneLayout;
  spawn: Vec2;
  caps: Capabilities;
  input: Input;
  sound: SoundEngine;
  onProgress(p: number): void;
  onFlash(): void;
  onTick(player: Vec2): void;
}

const PHONE_POS = new Vector3(0, 95, 0);
const INTRO_CAM = new Vector3(0, 95, 27);
const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const easeOutQuint = (t: number) => 1 - (1 - t) ** 5;
const DIVE_TARGET = PHONE_POS.clone().add(new Vector3(0, 0, 1.2));

/**
 * Composition of everything 3D. Owns the render loop and translates world
 * events (entering a zone, landing after fast travel) into application actions.
 */
export class World {
  private readonly renderer: WebGLRenderer;
  private readonly composer: EffectComposer;
  private readonly scene = new Scene();
  private readonly rig: CameraRig;
  private readonly tracker: ZoneTracker;
  private readonly focus = new Map<SectionId, number>();
  private time = 0;
  private last = 0;
  private active = true;
  private dive = -1;
  private flashed = false;
  private readonly diveFrom = new Vector3();
  private readonly diveStart = new Vector3();
  private readonly diveLook = new Vector3();
  private readonly scratch = new Vector3();
  private readonly introWobble = new Vector3();
  // Adaptive resolution: trade pixels for a steady frame rate.
  private dpr: number;
  private frameSum = 0;
  private frameCount = 0;
  private lastAdjust = 0;
  private lastDown = -Infinity;
  private readonly unsubs: (() => void)[] = [];

  private constructor(
    private readonly o: WorldOptions,
    private readonly physics: Physics,
    private readonly phone: Phone,
    private readonly player: Player,
    private readonly board: Board,
    private readonly landmarks: Landmark[],
    private readonly atmosphere: Atmosphere,
    renderer: WebGLRenderer,
  ) {
    this.renderer = renderer;
    this.rig = new CameraRig(innerWidth / innerHeight, o.canvas);
    this.tracker = new ZoneTracker(o.zones);
    this.dpr = o.caps.pixelRatio;
    const high = o.caps.tier === 'high';

    this.scene.background = new Color('#04070a');
    this.scene.fog = new FogExp2('#04070a', 0.0065);
    const pmrem = new PMREMGenerator(renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.35;
    pmrem.dispose();

    this.scene.add(new HemisphereLight('#a8e8ff', '#0a1410', 0.7));
    const sun = new DirectionalLight('#fff3e0', 2.4);
    sun.position.set(30, 60, 28);
    sun.castShadow = true;
    sun.shadow.mapSize.set(high ? 2048 : 1024, high ? 2048 : 1024);
    const sc = sun.shadow.camera;
    sc.left = -o.layout.width / 2 - 5;
    sc.right = o.layout.width / 2 + 5;
    sc.top = o.layout.depth / 2 + 5;
    sc.bottom = -o.layout.depth / 2 - 5;
    sc.near = 10;
    sc.far = 160;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    this.scene.add(sun, sun.target);

    // The phone glows on its own; give it a rim light.
    const rim = new DirectionalLight('#7fe9c3', 1.2);
    rim.position.set(-20, 110, -20);
    rim.target.position.copy(PHONE_POS);
    this.scene.add(rim, rim.target);

    phone.group.position.copy(PHONE_POS);
    phone.baseY = PHONE_POS.y;
    this.scene.add(phone.group, board.group, player.group, atmosphere.points);
    for (const l of landmarks) this.scene.add(l.group);

    this.composer = new EffectComposer(renderer, { frameBufferType: HalfFloatType, multisampling: high ? (o.caps.pixelRatio >= 2 ? 2 : 4) : 0 });
    this.composer.addPass(new RenderPass(this.scene, this.rig.camera));
    this.composer.addPass(
      new EffectPass(
        this.rig.camera,
        new BloomEffect({ mipmapBlur: true, intensity: 1.1, luminanceThreshold: 0.62, luminanceSmoothing: 0.22, radius: 0.72 }),
        new VignetteEffect({ darkness: 0.6, offset: 0.28 }),
        new ToneMappingEffect({ mode: ToneMappingMode.AGX }),
      ),
    );

    this.rig.camera.position.copy(INTRO_CAM);
    this.rig.camera.lookAt(PHONE_POS);
    this.bind();
    this.resize();
  }

  static async create(o: WorldOptions): Promise<World> {
    o.onProgress(0.05);
    await Promise.all([
      document.fonts.load(`700 40px ${FONT_DISPLAY}`),
      document.fonts.load(`500 40px ${FONT_MONO}`),
      document.fonts.load(`300 40px ${FONT_DISPLAY}`),
    ]).catch(() => undefined);
    o.onProgress(0.15);
    const physics = await Physics.create();
    o.onProgress(0.4);
    await frame();

    const renderer = new WebGLRenderer({ canvas: o.canvas, powerPreference: 'high-performance', antialias: false, stencil: false, depth: false });
    renderer.setPixelRatio(o.caps.pixelRatio);
    renderer.setSize(innerWidth, innerHeight, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;

    const accent = o.zones[0]?.accent ?? '#3ddc97';
    const maxSide = Math.max(o.layout.width, o.layout.depth);
    const px = Math.min(o.caps.tier === 'high' ? 30 : 15, Math.floor(4000 / maxSide));
    const board = new Board(o.layout, o.zones, physics, px, o.spawn);
    o.onProgress(0.6);
    await frame();
    const landmarks: Landmark[] = [];
    for (const [i, zone] of o.zones.entries()) {
      landmarks.push(createLandmark(zone, { physics, portfolio: o.portfolio }));
      o.onProgress(0.6 + ((i + 1) / o.zones.length) * 0.25);
      if (i % 2) await frame();
    }
    const player = new Player(physics, o.spawn, accent);
    const phone = new Phone(o.portfolio.profile);
    const atmosphere = new Atmosphere(o.caps.tier === 'high' ? 1800 : 700);
    const world = new World(o, physics, phone, player, board, landmarks, atmosphere, renderer);

    // Compile shaders up front so the first frames don't stutter.
    await renderer.compileAsync(world.scene, world.rig.camera).catch(() => undefined);
    // Upload every texture to the GPU now; otherwise the board's big textures
    // upload on the first frame after the dive and cause a visible hitch.
    world.scene.traverse((obj) => {
      const mats = (obj as { material?: unknown }).material;
      for (const mat of Array.isArray(mats) ? mats : mats ? [mats] : []) {
        for (const value of Object.values(mat as Record<string, unknown>)) {
          if (value && (value as Texture).isTexture) renderer.initTexture(value as Texture);
        }
      }
    });
    // Let the skill blocks settle before anyone sees them.
    for (let i = 0; i < 90; i++) physics.step(Physics.STEP);
    o.onProgress(1);
    world.start();
    return world;
  }

  private bind(): void {
    const { store, actions, input, sound } = this.o;
    this.unsubs.push(
      store.select((s) => s.phase, (phase) => {
        if (phase === 'diving') this.beginDive();
      }),
      store.select((s) => s.sound, (on) => sound.setEnabled(on), true),
      store.select((s) => s.travelTarget, (id) => {
        if (!id) return;
        const zone = this.o.zones.find((z) => z.id === id);
        if (!zone) return actions.travelDone();
        sound.whoosh(1.2);
        this.player.flyTo({ x: zone.position.x, z: zone.position.z + zone.radius * 0.72 }, () => {
          actions.travelDone();
          actions.open(zone.id);
        });
      }),
      store.select((s) => s.openSection, (open) => {
        this.rig.shift = open && innerWidth > 900 ? 7 : 0;
      }),
      input.on('jump', () => {
        if (this.player.jump()) sound.jump();
      }),
      input.on('interact', () => {
        const s = store.get();
        if (s.openSection) actions.close();
        else actions.openNearby();
      }),
      input.on('map', () => actions.toggleMenu()),
      input.on('escape', () => actions.close()),
    );
    const onResize = () => this.resize();
    const onVisibility = () => (document.hidden ? this.stop() : this.active && this.start());
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVisibility);
    this.unsubs.push(
      () => window.removeEventListener('resize', onResize),
      () => document.removeEventListener('visibilitychange', onVisibility),
    );
  }

  private beginDive(): void {
    this.dive = 0;
    this.diveStart.copy(this.rig.camera.position);
    this.flashed = false;
    this.o.sound.whoosh(this.o.caps.reducedMotion ? 0.6 : 2.2);
  }

  private updateDive(dt: number): void {
    const duration = this.o.caps.reducedMotion ? 0.8 : 3.2;
    this.dive = Math.min(1, this.dive + dt / duration);
    const cam = this.rig.camera;
    const split = 0.45;
    if (this.dive < split) {
      const u = this.dive / split;
      const k = easeInOut(u);
      cam.position.lerpVectors(this.diveStart, DIVE_TARGET, k);
      cam.lookAt(PHONE_POS);
      cam.fov = 40 - k * 8;
      cam.updateProjectionMatrix();
      this.phone.idle = 1 - easeInOut(Math.min(1, u * 1.6));
      this.phone.brightness = 1 + u ** 2 * 7;
      this.phone.update(this.time);
      return;
    }
    if (!this.flashed) {
      this.flashed = true;
      this.o.onFlash();
      this.phone.group.visible = false;
      this.diveFrom.copy(this.player.position).add(this.scratch.set(0, 70, 34));
      this.diveLook.copy(this.player.position).add(this.scratch.set(0, 0, -30));
    }
    const k = easeOutQuint((this.dive - split) / (1 - split));
    cam.position.lerpVectors(this.diveFrom, this.rig.desired(this.player.position), k);
    cam.fov = 32 + k * 8;
    cam.updateProjectionMatrix();
    this.scratch.copy(this.diveLook).lerp(this.player.position, k);
    cam.lookAt(this.scratch);
    if (this.dive >= 1) {
      this.dive = -1;
      this.rig.snap(this.player.position);
      this.o.input.enabled = true;
      this.o.actions.arrived();
    }
  }

  private loop = (): void => {
    const now = performance.now() / 1000;
    const raw = this.last ? now - this.last : 1 / 60;
    const dt = Math.min(1 / 20, raw);
    this.adaptResolution(raw);
    this.last = now;
    this.time += dt;
    const { store, actions, input, sound } = this.o;
    const phase = store.get().phase;

    if (phase === 'ready' || phase === 'loading') {
      this.phone.update(this.time);
      const cam = this.rig.camera;
      this.introWobble.set(Math.sin(this.time * 0.25) * 1.5, Math.cos(this.time * 0.2) * 0.8, 0).add(INTRO_CAM);
      cam.position.lerp(this.introWobble, 1 - Math.exp(-3 * dt));
      cam.lookAt(PHONE_POS);
    } else if (this.dive >= 0) {
      this.updateDive(dt);
    }

    if (phase === 'exploring' || phase === 'diving') {
      const state = input.read();
      this.physics.step(dt, (h) => this.player.step(h, state));
      this.player.update(dt, this.time, this.physics.alpha);
      if (this.dive < 0) this.rig.follow(this.player.position, dt);
      sound.setSpeed(this.player.speed01);

      const p = { x: this.player.position.x, z: this.player.position.z };
      const { zone, changed } = this.tracker.update(p);
      if (changed && phase === 'exploring') {
        actions.approach(zone?.id ?? null);
        if (zone) {
          sound.chime();
          this.landmarks.find((l) => l.zone === zone)?.onEnter?.();
        }
      }
      this.o.onTick(p);
    }

    for (const l of this.landmarks) {
      const target = this.tracker.zone === l.zone ? 1 : 0;
      const f = MathUtils.damp(this.focus.get(l.zone.id) ?? 0, target, 4, dt);
      this.focus.set(l.zone.id, f);
      l.update({ time: this.time, dt, focus: f });
    }
    this.board.update(dt);
    this.atmosphere.update(dt);
    this.composer.render(dt);
  };

  private adaptResolution(raw: number): void {
    if (this.dive >= 0 || raw > 0.25) return; // ignore the dive and tab switches
    this.frameSum += raw;
    this.frameCount++;
    if (this.time - this.lastAdjust < 2 || this.frameCount < 60) return;
    const avg = this.frameSum / this.frameCount;
    this.frameSum = 0;
    this.frameCount = 0;
    this.lastAdjust = this.time;
    let next = this.dpr;
    // Step down quickly when struggling; step back up only after a long calm
    // period, so the (costly) resize never ping-pongs.
    if (avg > 1 / 48) {
      next = Math.max(0.75, this.dpr - 0.25);
      this.lastDown = this.time;
    } else if (avg < 1 / 58 && this.time - this.lastDown > 12) {
      next = Math.min(this.o.caps.pixelRatio, this.dpr + 0.25);
    }
    if (next !== this.dpr) {
      this.dpr = next;
      this.renderer.setPixelRatio(next);
      this.resize();
    }
  }

  private resize(): void {
    const w = innerWidth;
    const h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h, false);
    this.rig.resize(w / h);
  }

  start(): void {
    this.last = 0;
    this.renderer.setAnimationLoop(this.loop);
  }

  stop(): void {
    this.renderer.setAnimationLoop(null);
  }

  setActive(active: boolean): void {
    this.active = active;
    this.o.input.enabled = active && this.o.store.get().phase === 'exploring';
    if (active) this.start();
    else this.stop();
    this.o.sound.setEnabled(active && this.o.store.get().sound);
  }

  dispose(): void {
    this.stop();
    this.unsubs.forEach((u) => u());
    this.rig.dispose();
    this.composer.dispose();
    this.renderer.dispose();
  }
}

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
