import { BoxGeometry, Color, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, type CanvasTexture } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Profile } from '../../../domain/portfolio';
import { FONT_DISPLAY, FONT_MONO, makeCanvas, toTexture } from '../canvas';

/** The phone you see on the boot screen. The camera dives into its display. */
export class Phone {
  readonly group = new Group();
  private readonly screenMat: MeshBasicMaterial;
  private readonly texture: CanvasTexture;
  private readonly ctx: CanvasRenderingContext2D;
  private lastMinute = -1;
  brightness = 1;

  static readonly WIDTH = 7.6;
  static readonly HEIGHT = 16;

  constructor(private readonly profile: Profile) {
    const frame = new MeshStandardMaterial({ color: '#2a2d31', metalness: 1, roughness: 0.32 });
    const back = new MeshStandardMaterial({ color: '#0e1a16', metalness: 0.4, roughness: 0.25 });
    const body = new Mesh(new RoundedBoxGeometry(Phone.WIDTH, Phone.HEIGHT, 0.8, 6, 0.95), [frame, frame, frame, frame, frame, back]);
    this.group.add(body);
    // Side buttons.
    for (const [y, h] of [[3.6, 1.6], [1.4, 2.4]] as const) {
      const b = new Mesh(new BoxGeometry(0.12, h, 0.3), frame);
      b.position.set(Phone.WIDTH / 2 + 0.04, y, 0);
      this.group.add(b);
    }
    // Rear camera bump.
    const bump = new Mesh(new RoundedBoxGeometry(3.2, 3.2, 0.3, 4, 0.6), new MeshStandardMaterial({ color: '#15171a', metalness: 0.6, roughness: 0.2 }));
    bump.position.set(-1.6, 5.6, -0.5);
    this.group.add(bump);
    for (const [x, y] of [[-2.3, 6.3], [-0.9, 6.3], [-2.3, 4.9]] as const) {
      const lens = new Mesh(new CylinderGeometry(0.5, 0.5, 0.2, 24), new MeshStandardMaterial({ color: '#05060a', metalness: 0.2, roughness: 0.05 }));
      lens.rotation.x = Math.PI / 2;
      lens.position.set(x, y, -0.7);
      this.group.add(lens);
    }

    const [canvas, ctx] = makeCanvas(760, 1600);
    this.ctx = ctx;
    this.texture = toTexture(canvas, 8);
    this.screenMat = new MeshBasicMaterial({ map: this.texture, toneMapped: false });
    const screen = new Mesh(new PlaneGeometry(Phone.WIDTH - 0.5, Phone.HEIGHT - 0.5), this.screenMat);
    screen.position.z = 0.41;
    this.group.add(screen);
    this.draw();
  }

  private draw(): void {
    const ctx = this.ctx;
    const W = 760;
    const H = 1600;
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#04110d');
    bg.addColorStop(0.55, '#0a2a22');
    bg.addColorStop(1, '#06202c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    // Wallpaper: a hint of the circuit board inside.
    ctx.strokeStyle = 'rgba(61,220,151,0.16)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 18; i++) {
      const x = 40 + ((i * 97) % (W - 80));
      const y = 700 + ((i * 173) % 800);
      ctx.beginPath();
      ctx.moveTo(x, H);
      ctx.lineTo(x, y + 80);
      ctx.lineTo(x + (i % 2 ? 60 : -60), y);
      ctx.lineTo(x + (i % 2 ? 60 : -60), y - 120);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + (i % 2 ? 60 : -60), y - 130, 8, 0, Math.PI * 2);
      ctx.stroke();
    }
    const now = new Date();
    this.lastMinute = now.getMinutes();
    // Status bar.
    ctx.fillStyle = '#e9f5ef';
    ctx.font = `500 30px ${FONT_MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), 50, 70);
    ctx.textAlign = 'right';
    ctx.fillText('5G ▮▮▮  100%', W - 50, 70);
    // Lock-screen clock.
    ctx.textAlign = 'center';
    ctx.font = `300 220px ${FONT_DISPLAY}`;
    ctx.fillText(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }), W / 2, 420);
    ctx.font = `400 36px ${FONT_DISPLAY}`;
    ctx.fillStyle = '#9fd8bf';
    ctx.fillText(now.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' }), W / 2, 490);
    // Notification card.
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    roundRect(ctx, 50, 600, W - 100, 210, 36);
    ctx.fill();
    ctx.fillStyle = '#3ddc97';
    ctx.beginPath();
    ctx.arc(110, 660, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e9f5ef';
    ctx.font = `600 32px ${FONT_DISPLAY}`;
    ctx.fillText('subhodeep.dev', 150, 670);
    ctx.font = `400 28px ${FONT_DISPLAY}`;
    ctx.fillStyle = '#b7cdc4';
    ctx.fillText(`${this.profile.name} · ${this.profile.role}`, 80, 740);
    ctx.fillText('There’s a whole world inside. Power on ↓', 80, 782);
    // Unlock affordance.
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e9f5ef';
    ctx.font = `500 30px ${FONT_MONO}`;
    ctx.fillText('POWER ON TO ENTER', W / 2, H - 150);
    ctx.fillStyle = 'rgba(233,245,239,0.8)';
    roundRect(ctx, W / 2 - 110, H - 80, 220, 10, 5);
    ctx.fill();
    this.texture.needsUpdate = true;
  }

  update(time: number): void {
    if (new Date().getMinutes() !== this.lastMinute) this.draw();
    this.group.rotation.y = Math.sin(time * 0.4) * 0.22 * this.idle;
    this.group.rotation.x = Math.sin(time * 0.3) * 0.06 * this.idle;
    this.group.position.y = this.baseY + Math.sin(time * 0.8) * 0.25 * this.idle;
    this.screenMat.color.copy(new Color(1, 1, 1).multiplyScalar(this.brightness));
  }

  /** 1 = floating idly, 0 = held still (during the dive). */
  idle = 1;
  baseY = 0;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
