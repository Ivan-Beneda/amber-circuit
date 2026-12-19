import { test } from 'node:test';
import { Box3, Matrix4 } from 'three';
import { landmarks } from '../src/landmarks.js';
import { makeRoad } from '../src/race.ts';
import { strict as assert } from 'node:assert';
import { car, grandstand, arch } from '../src/models.js';

for (const [factory, span, height, length] of [
  [car, 2, 1.25, 4.1],
  [arch, 17.966, 8.331, 2.575],
  [grandstand, 19, 6.23, 5.27],
]) {
  test(factory.name + ' creates one vertex-painted, deterministic non-degenerate mesh', () => {
    const base = factory(),
      second = factory();
    assert.ok(base.isGroup && base !== second);
    assert.equal(base.children.length, 1);
    const child = base.children[0],
      g = child.geometry;
    assert.ok(child.isMesh && child.material.vertexColors);
    const attrs = g.attributes,
      refs = second.children[0].geometry.attributes;
    assert.equal(attrs.normal.count, attrs.position.count);
    assert.equal(attrs.color.count, attrs.position.count);
    for (const name of ['position', 'normal', 'color']) {
      assert.ok(attrs[name].array.every(Number.isFinite));
      assert.deepEqual(attrs[name].array, refs[name].array);
    }
    for (let i = 0; i < attrs.normal.count; i += 3) {
      const n = attrs.normal;
      assert.ok(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > 0.999);
    }
    const b = g.boundingBox,
      size = b.max.clone().sub(b.min).toArray();
    [span, height, length].forEach((v, i) =>
      assert.ok(Math.abs(size[i] - v) < 0.035, JSON.stringify(size))
    );
    assert.ok(Math.abs(b.min.y) < 0.00001);
  });
}
for (const f of [car])
  test(f.name + ' tint changes only paint', () => {
    const a = f(0xdd5417).children[0].geometry.attributes,
      b = f(0x20aed9).children[0].geometry.attributes;
    assert.deepEqual(a.position.array, b.position.array);
    assert.notDeepEqual(a.color.array, b.color.array);
  });
test('Gantry clearance and variable readable lettering', () => {
  for (const word of [
    'APEX',
    'FINISH',
    'CIEĽ',
    'START 12',
    '0123456789',
    'RACE-01',
    'FRONT STRAIGHT',
    '',
  ]) {
    const g = arch(word).children[0].geometry;
    const p = g.attributes.position;
    assert.ok(p.count > 0);
    for (let i = 0; i < p.count; i++) {
      if (Math.abs(p.getX(i)) < 7.249) assert.ok(p.getY(i) > 5.56);
    }
  }
});

test('landmark batches stay clear of all three driving corridors', () => {
  for (const id of [0, 1, 2]) {
    const scene = landmarks(id),
      road = makeRoad(id);
    assert.ok(scene.children.length <= 3);
    for (const mesh of scene.children) {
      mesh.geometry.computeBoundingBox();
      const bounds = mesh.geometry.boundingBox;
      assert.ok(bounds && !bounds.isEmpty());
      if (!mesh.isInstancedMesh) {
        assert.ok(bounds.min.y > 8);
        continue;
      }
      for (let i = 0; i < mesh.count; i++) {
        const matrix = new Matrix4();
        mesh.getMatrixAt(i, matrix);
        const box = new Box3().copy(bounds).applyMatrix4(matrix);
        assert.ok([...box.min.toArray(), ...box.max.toArray()].every(Number.isFinite));
        if (box.min.y > 8) continue;
        assert.ok(
          !road.points.some(
            (p) =>
              p.x > box.min.x - 10 &&
              p.x < box.max.x + 10 &&
              p.z > box.min.z - 10 &&
              p.z < box.max.z + 10
          )
        );
      }
    }
  }
});
