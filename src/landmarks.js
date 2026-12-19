import * as T from 'three';

/** Course silhouettes use the same metre scale as the track.
 * A handful of batches covers every truss, rope, bulb and balloon panel. */
export function landmarks(track) {
  const out = new T.Group();
  const batches = { frames: [], lamps: [], skin: [] };
  const up = new T.Vector3(0, 1, 0);
  function put(batch, centre, size, tint, quaternion) {
    const object = new T.Object3D();
    object.position.set(...centre);
    object.scale.set(...size);
    if (quaternion) object.quaternion.copy(quaternion);
    object.updateMatrix();
    batches[batch].push([object.matrix, new T.Color(tint)]);
  }
  function beam(a, b, size, color, lit = false) {
    const p = new T.Vector3(...a),
      q = new T.Vector3(...b);
    const delta = q.clone().sub(p);
    put(
      lit ? 'lamps' : 'frames',
      p.lerp(q, 0.5).toArray(),
      [size, delta.length(), size],
      color,
      new T.Quaternion().setFromUnitVectors(up, delta.normalize())
    );
  }
  function balloon(x, y, z, r, paint) {
    const rings = [
      [-1.42, 0.235],
      [-1.08, 0.46],
      [-0.44, 0.88],
      [0.03, 1],
      [0.53, 0.91],
      [0.91, 0.54],
      [1.04, 0.13],
      [1.06, 0],
    ];
    const count = 16;
    const point = (ring, i) => [
      x + r * ring[1] * Math.cos((i * Math.PI * 2) / count),
      y + r * ring[0],
      z + r * ring[1] * Math.sin((i * Math.PI * 2) / count),
    ];
    for (let i = 0; i < count; i++) {
      for (let j = 1; j < rings.length; j++) {
        const a = point(rings[j - 1], i),
          b = point(rings[j - 1], i + 1),
          c = point(rings[j], i + 1),
          d = point(rings[j], i);
        const tint = new T.Color(j === 1 || j === 6 ? paint[0] : paint[i % paint.length]);
        for (const v of j === rings.length - 1 ? [a, b, d] : [a, b, c, a, c, d])
          batches.skin.push([v, tint]);
      }
      if (i % 4 === 0) beam(point(rings[0], i), point([-1.83, 0.12], i), r * 0.018, 0x56372c);
    }
    put('frames', [x, y - 1.91 * r, z], [0.29 * r, 0.22 * r, 0.29 * r], 0x7f4e39);
    put('lamps', [x, y - 1.55 * r, z], [0.09 * r, 0.22 * r, 0.09 * r], 0xffd877);
  }
  function crane(x, z, size, paint) {
    const p = (u, v, w = 0) => [x + size * u, size * v, z + size * w];
    const frame = 0x2a4662;
    for (const s of [-1, 1]) {
      beam(p(4 * s, -3), p(0, 24), 1.2 * size, frame);
      beam(p(4 * s, -3, 5), p(0, 24, 5), 1.2 * size, frame);
      beam(p(0, 35), p(s * (s < 0 ? 14 : 28), 26), 0.24 * size, frame);
    }
    for (const u of [-12, 0, 9, 24]) beam(p(u, 24), p(u, 26), 0.5 * size, paint);
    for (const v of [24, 26]) beam(p(-15, v), p(29, v), 0.94 * size, paint);
    for (let i = -14; i < 28; i += 3) beam(p(i, 24), p(i + 3, 26), 0.44 * size, paint);
    beam(p(0, 24), p(0, 35), 1.12 * size, paint);
    beam(p(-5, 9), p(5, 9), 0.67 * size, frame);
    beam(p(0, 24, -1.7), p(0, 24, 6.7), 1.9 * size, frame);
    for (const n of [17, 20]) beam(p(n, 24), p(n, 11), 0.18 * size, frame);
    put('frames', p(18.5, 10), [8 * size, 2.4 * size, 2.4 * size], paint);
    put('frames', p(-10, 22), [6 * size, 3.8 * size, 3.2 * size], frame);
    put('lamps', p(0, 35), [1.2 * size, 1.3 * size, 1.2 * size], 0xffeb9c);
  }
  function antenna(x, z, height) {
    const side = (i, j) => [x + i * (1 - j / 9) * 4, (height * j) / 9, z];
    for (let i = 0; i < 9; i++) {
      const red = i % 2 ? 0xf9ad8b : 0x9d3458;
      for (const s of [-1, 1]) {
        beam(side(s, i), side(s, i + 1), 0.59, red);
        if (i < 8) beam(side(s, i), side(-s, i + 1), 0.25, red);
      }
      if (i % 3 === 0) beam(side(-1, i), side(1, i), 0.55, 0x9e9fad);
    }
    put('lamps', [x, height, z], [1.25, 2.5, 1.25], 0xff7c65);
    put('lamps', [x, height - 13, z], [8.5, 0.4, 0.7], 0xffcccb);
    put('frames', [x, height - 14, z], [9.2, 1.7, 1.8], 0x2b3146);
  }

  if (track === 0) {
    balloon(-91, 37, -173, 10, [0xffd985, 0xcc4934, 0xc3402b, 0xffe6ad]);
    balloon(124, 48, -237, 14, [0x2d8193, 0xffdeb1, 0x2d8193, 0x244267]);
    balloon(235, 24, 245, 8, [0xffce52, 0xc74e27]);
  } else if (track === 1) {
    crane(-51, -120, 1.49, 0xeb682e);
    crane(27, -203, 1.8, 0xe29b2f);
    crane(263, 54, 1.3, 0xe86a25);
    crane(41, 249, 1.45, 0xf1ad38);
  } else {
    antenna(-86, -143, 44);
    antenna(-109, -160, 33);
    antenna(351, -123, 52);
    antenna(77, 222, 39);
    for (let n = 0; n < 10; n++) {
      const angle = (Math.PI * 2 * n) / 10;
      put(
        'lamps',
        [140 + Math.cos(angle) * 280, 35 + (n % 4) * 3, Math.sin(angle) * 265],
        [1, 1.4, 1],
        0xffba70
      );
    }
  }
  for (const key of ['frames', 'lamps']) {
    const items = batches[key];
    if (!items.length) continue;
    const mesh = new T.InstancedMesh(
      new T.BoxGeometry(),
      key === 'lamps' ? new T.MeshBasicMaterial() : new T.MeshLambertMaterial(),
      items.length
    );
    items.forEach(([matrix, tint], i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, tint);
    });
    out.add(mesh);
  }
  if (batches.skin.length) {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute(
      'position',
      new T.Float32BufferAttribute(
        batches.skin.flatMap(([p]) => p),
        3
      )
    );
    geometry.setAttribute(
      'color',
      new T.Float32BufferAttribute(
        batches.skin.flatMap(([, c]) => c.toArray()),
        3
      )
    );
    geometry.computeVertexNormals();
    out.add(
      new T.Mesh(
        geometry,
        new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, flatShading: true })
      )
    );
  }
  return out;
}
