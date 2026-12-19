import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRoad, sample, start, boosted, courses } from '../src/race.ts';
import { boostGates, chase } from '../src/overhead.js';

test('top-down camera crosses the lap seam without a position or direction jump', () => {
  for (let id = 0; id < courses.length; id++) {
    const r = makeRoad(id),
      p = start(4);
    const from = chase(r, { ...p, d: r.length - 0.01 }, 1200, 600, false, false);
    const to = chase(r, { ...p, d: r.length + 0.01 }, 1200, 600, false, false);
    assert.ok(Math.hypot(from.x - to.x, from.z - to.z) < 0.03);
    assert.ok(Math.cos(from.yaw - to.yaw) > 0.999);
    for (const [w, h] of [
      [320, 384],
      [840, 240],
      [1400, 680],
    ]) {
      const camera = chase(r, p, w, h, true, false);
      assert.deepEqual(
        chase(r, { ...p, impact: 15, boost: 12, tick: 99, speed: 45 }, w, h, true, false),
        camera
      );
      assert.ok(camera.scale * 19.7 < w);
      const ahead = sample(r, 10);
      assert.ok(
        (ahead.x - camera.x) * Math.sin(camera.yaw) - (ahead.z - camera.z) * Math.cos(camera.yaw) >
          9
      );
    }
  }
});

test('each 2D turbo pad is drawn on the lane accepted by the physics, in both laps', () => {
  for (let id = 0; id < courses.length; id++) {
    const r = makeRoad(id),
      gates = boostGates(r);
    assert.equal(gates.length, 3);
    for (const { d, offset } of gates) {
      for (const lap of [0, 1]) {
        const player = { ...start(offset), d: d + lap * r.length };
        assert.ok(boosted(r, player));
        assert.ok(!boosted(r, { ...player, offset: -offset }));
        assert.ok(!boosted(r, { ...player, d: player.d + 5.6 }));
      }
    }
  }
});
