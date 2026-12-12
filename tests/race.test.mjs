import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  makeRoad,
  start,
  step,
  sample,
  pilot,
  replay,
  clock,
  LAPS,
  MAX_TICKS,
  boosted,
  turboSide,
  pads,
} from '../src/race.ts';
import { handle } from '../src/api.ts';
for (const i of [0, 1, 2]) {
  test('road ' + i + ' has a seamless join and bounded curvature', () => {
    const road = makeRoad(i);
    assert.ok(road.length > 600);
    const p = sample(road, 0),
      q = sample(road, road.length * 2);
    assert.ok(Math.hypot(p.x - q.x, p.z - q.z) < 0.00001);
    assert.ok(Math.max(...road.points.map((x) => Math.abs(x.k))) < 0.1);
    const neg = sample(road, -3);
    assert.ok(Number.isFinite(neg.x));
    const z = sample(road, 0, 3);
    assert.ok(Math.abs(Math.hypot(p.x - z.x, p.z - z.z) - 3) < 0.00001);
  });
  test('trial ' + i + ' is finishable in all lanes and replays identically', () => {
    const r = makeRoad(i);
    for (const [lane, speed] of [
      [0, 1],
      [-3.4, 0.85],
      [3.4, 0.91],
    ]) {
      const p = start(lane);
      let inputs = '';
      while (!p.end) {
        const bits = pilot(r, p, lane, speed);
        inputs += bits.toString(16);
        step(r, p, bits);
      }
      assert.equal(p.end, 'finish');
      assert.equal(p.splits.length, LAPS * 3);
      assert.equal(p.bumps, 0);
      assert.ok(p.tick < 90 * 60);
      if (lane === 0) {
        assert.deepEqual(replay(i, inputs), p);
        assert.deepEqual(handle({ track: i, inputs }), {
          tick: p.tick,
          splits: p.splits,
          bumps: p.bumps,
        });
        assert.throws(() => replay(i, inputs + '0'));
        assert.throws(() => handle({ track: i, inputs, tick: 1 }));
      }
    }
  });
}
test('kerbs slow the car and collisions recover', () => {
  const r = makeRoad(0),
    p = start();
  for (let n = 0; n < 170; n++) step(r, p, 9);
  assert.ok(p.bumps > 0);
  assert.ok(Math.abs(p.offset) <= 8.15);
  for (let n = 0; n < 260; n++) step(r, p, pilot(r, p));
  assert.ok(Math.abs(p.offset) < 4);
});
test('pads activate only on the correct side', () => {
  const r = makeRoad(1),
    p = start(turboSide(1, 1));
  p.d = pads[1] * r.length;
  assert.ok(boosted(r, p));
  p.offset *= -1;
  assert.ok(!boosted(r, p));
});
test('invalid tracks and runs fail fast', () => {
  assert.throws(() => makeRoad(-1));
  assert.throws(() => makeRoad(3));
  assert.throws(() => replay(0, '0'.repeat(MAX_TICKS + 1)));
  assert.throws(() => replay(0, 'xy'));
  assert.throws(() => replay(0, '12'));
  assert.equal(clock(3675), '1:01.25');
  const p = start(),
    r = makeRoad(1);
  p.tick = MAX_TICKS - 1;
  step(r, p, 0);
  assert.equal(p.end, 'time');
});
