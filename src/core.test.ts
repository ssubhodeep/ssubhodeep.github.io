import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createActions, createExperience } from './application/experience';
import { createStore } from './application/store';
import { ZoneTracker } from './application/zoneTracker';
import { portfolio } from './data/portfolio';
import { zones } from './data/zones';
import { zoneAt } from './domain/zone';
import { esc, renderClassic, renderSection } from './presentation/templates';

test('store notifies selectors only on change', () => {
  const store = createStore({ a: 1, b: 1 });
  const seen: number[] = [];
  store.select((s) => s.a, (v) => seen.push(v));
  store.set({ b: 2 });
  store.set({ a: 2 });
  store.set({ a: 2 });
  assert.deepEqual(seen, [2]);
});

test('experience follows loading → ready → diving → exploring', () => {
  const store = createExperience();
  const a = createActions(store);
  a.powerOn(true);
  assert.equal(store.get().phase, 'loading', 'cannot power on before loading');
  a.loaded();
  a.open('intro');
  assert.equal(store.get().openSection, null, 'cannot open panels before exploring');
  a.powerOn(false);
  assert.equal(store.get().phase, 'diving');
  a.arrived();
  assert.equal(store.get().phase, 'exploring');
  a.approach('fleet');
  a.openNearby();
  assert.equal(store.get().openSection, 'fleet');
  assert.deepEqual(store.get().visited, ['fleet']);
  a.close();
  a.open('fleet');
  assert.deepEqual(store.get().visited, ['fleet'], 'visited is de-duplicated');
});

test('zones are well-formed and do not overlap', () => {
  const ids = new Set(zones.map((z) => z.id));
  assert.equal(ids.size, zones.length);
  for (const a of zones) {
    for (const b of zones) {
      if (a === b) continue;
      const d = Math.hypot(a.position.x - b.position.x, a.position.z - b.position.z);
      assert.ok(d > a.radius + b.radius - 1, `${a.id} overlaps ${b.id}`);
    }
  }
});

test('zone tracker applies hysteresis', () => {
  const t = new ZoneTracker(zones);
  const soc = zones.find((z) => z.id === 'intro')!;
  const { x, z } = soc.position;
  assert.equal(t.update({ x, z }).zone, soc);
  // Just outside the radius but inside the exit band: stay.
  assert.equal(t.update({ x: x + soc.radius + 1, z }).zone, soc);
  const far = { x: x + soc.radius * 1.3, z };
  assert.equal(t.update(far).zone, zoneAt(zones, far));
});

test('templates escape content and render every section', () => {
  assert.equal(esc(`<a href="x">'&'</a>`), '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
  for (const z of zones) assert.ok(renderSection(z.id, portfolio).length > 50, z.id);
  const html = renderClassic(portfolio, zones);
  for (const p of portfolio.projects) assert.ok(html.includes(esc(p.name)), p.name);
  assert.ok(!html.includes('javascript:'));
});
