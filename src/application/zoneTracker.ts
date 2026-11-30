import { distance, zoneAt, type Vec2, type Zone } from '../domain/zone';

/**
 * Tracks which zone the player is inside. Uses hysteresis so standing on the
 * edge of a zone doesn't make the prompt flicker.
 */
export class ZoneTracker {
  private current: Zone | null = null;

  constructor(
    private readonly zones: readonly Zone[],
    private readonly exitFactor = 1.2,
  ) {}

  /** Returns the zone the point is in; `changed` is true when it differs from the last call. */
  update(point: Vec2): { zone: Zone | null; changed: boolean } {
    const prev = this.current;
    if (prev && distance(prev.position, point) <= prev.radius * this.exitFactor) {
      const closer = zoneAt(this.zones, point);
      // Switch only if we're clearly inside a different zone.
      if (closer && closer !== prev) this.current = closer;
    } else {
      this.current = zoneAt(this.zones, point);
    }
    return { zone: this.current, changed: this.current !== prev };
  }

  get zone(): Zone | null {
    return this.current;
  }
}
