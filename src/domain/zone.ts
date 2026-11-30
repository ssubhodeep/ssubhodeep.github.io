/**
 * A Zone is a place on the circuit board that holds one section of content.
 * Positions are in world units on the board plane (x, z).
 */

export type SectionId =
  | 'intro'
  | 'impact'
  | 'work'
  | 'fleet'
  | 'apps'
  | 'toolkit'
  | 'about'
  | 'contact';

export type LandmarkKind = 'soc' | 'battery' | 'ram' | 'antenna' | 'apps' | 'components' | 'camera' | 'usb';

export interface Vec2 {
  readonly x: number;
  readonly z: number;
}

export interface Zone {
  readonly id: SectionId;
  /** Short component designator, printed on the board like real silkscreen (U1, BT1…). */
  readonly ref: string;
  readonly component: string;
  readonly title: string;
  readonly kicker: string;
  readonly landmark: LandmarkKind;
  readonly position: Vec2;
  /** Distance at which the zone is considered "entered". */
  readonly radius: number;
  /** Accent colour used by the landmark, the HUD and the panel. */
  readonly accent: string;
}

export function distance(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

/** Returns the closest zone whose radius contains the point, or null. */
export function zoneAt(zones: readonly Zone[], point: Vec2): Zone | null {
  let best: Zone | null = null;
  let bestD = Infinity;
  for (const zone of zones) {
    const d = distance(zone.position, point);
    if (d <= zone.radius && d < bestD) {
      best = zone;
      bestD = d;
    }
  }
  return best;
}
