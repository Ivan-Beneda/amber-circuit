import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRoad, step, start, replay } from '../src/race.ts';
import { crossing, delta, trace, sector, splitTime, gap, traceMarkers } from '../src/timing.ts';

for (const track of [0, 1, 2]) {
  test('track ' + track + ' all six flying entries reproduce the benchmark', () => {
    const road = makeRoad(track),
      ref = trace(road);
    const controls = [...ref.keys.slice(0, ref.finish.tick)].map((k) => k.toString(16)).join('');
    assert.deepEqual(replay(track, controls), ref.finish);
    assert.deepEqual(trace(road, controls).finish, ref.finish);
    assert.equal(ref.entries.length, 6);
    for (let i = 0; i < 6; i++) {
      const { entry, ticks, end } = sector(ref, i),
        first = entry.tick,
        p = structuredClone(entry);
      assert.equal(entry.splits.length, i);
      assert.equal(delta(ref, p), 0);
      assert.equal(ticks, splitTime(ref.finish, i));
      while (p.splits.length === i && !p.end) step(road, p, ref.keys[p.tick]);
      assert.equal(p.tick - first, ticks);
      assert.equal(p.d, end);
      assert.deepEqual(p, ref.entries[i + 1] ?? ref.finish);
      assert.equal(delta(ref, p), 0);
      entry.splits.push(-1);
      assert.equal(ref.entries[i].splits.length, i);
      const points = traceMarkers(ref, i);
      assert.ok(points.length > 60);
      assert.ok(points.every((m) => m.d > entry.d && m.d < end && Math.abs(m.offset) < 8.16));
      assert.ok(points.every((m) => ['brake', 'gas', 'lift'].includes(m.cue)));
    }
    assert.throws(() => sector(ref, 6));
  });
  test('track ' + track + ' gap uses distance, including a delayed start', () => {
    const road = makeRoad(track),
      ref = trace(road);
    const inputs = [...ref.keys.slice(0, ref.finish.tick)].map((k) => k.toString(16)).join('');
    const delayed = trace(road, '0'.repeat(60) + inputs);
    assert.equal(crossing(delayed, 0), 0);
    const p = start();
    for (let i = 0; i < 100; i++) {
      step(road, p, ref.keys[i]);
      assert.equal(delta(delayed, p), -60);
      assert.equal(delta(ref, p), 0);
    }
    assert.equal(gap(delta(delayed, p)), '−1.00');
    assert.equal(gap(delta(ref, delayed.finish)), '+1.00');
    assert.equal(crossing(ref, road.length * 3), ref.finish.tick);
    assert.throws(() => trace(road, inputs + '1'));
    assert.throws(() => trace(road, inputs.slice(0, -1)));
    assert.throws(() => trace(road, 'x'));
  });
}
