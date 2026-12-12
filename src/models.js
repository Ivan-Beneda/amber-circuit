import * as THREE from 'three';

const TAU = Math.PI * 2;
const sides = [-1, 1];
const shade = (color, brightness) => new THREE.Color(color).multiplyScalar(brightness);

// Hard edges and paint boundaries share a single draw call. All points use metres.
function model(name, build) {
  const vertices = [],
    colors = [],
    swatches = new Map();
  function tri(a, b, c, color) {
    if (!swatches.has(color)) swatches.set(color, new THREE.Color(color).toArray());
    const rgb = swatches.get(color);
    vertices.push(...a, ...b, ...c);
    colors.push(...rgb, ...rgb, ...rgb);
  }
  function quad(a, b, c, d, color) {
    tri(a, b, c, color);
    tri(a, c, d, color);
  }
  function join(a, b, color) {
    for (let i = 0; i < a.length; i++) {
      const n = (i + 1) % a.length;
      quad(a[i], a[n], b[n], b[i], typeof color === 'function' ? color(i) : color);
    }
  }
  function block(x, y, z, width, height, depth, color) {
    const face = (dx) => [
      [x + dx, y - height / 2, z - depth / 2],
      [x + dx, y - height / 2, z + depth / 2],
      [x + dx, y + height / 2, z + depth / 2],
      [x + dx, y + height / 2, z - depth / 2],
    ];
    const a = face(-width / 2),
      b = face(width / 2);
    join(a, b, color);
    quad(...a, color);
    quad(...b, color);
  }
  // Square-section strut aligned between two sockets.
  function beam(a, b, width, color) {
    const axis = new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a)).normalize();
    const u = new THREE.Vector3(Math.abs(axis.y) > 0.9 ? 1 : 0, Math.abs(axis.y) > 0.9 ? 0 : 1, 0)
      .cross(axis)
      .normalize()
      .multiplyScalar(width / 2);
    const v = new THREE.Vector3().crossVectors(axis, u);
    function face(p) {
      return [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([i, j]) =>
        new THREE.Vector3().fromArray(p).addScaledVector(u, i).addScaledVector(v, j).toArray()
      );
    }
    const p = face(a),
      q = face(b);
    join(p, q, color);
    quad(...p, color);
    quad(...q, color);
  }

  build({ tri, quad, join, block, beam });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name + ' · facets';
  mesh.castShadow = true;
  const group = new THREE.Group();
  group.name = name;
  group.add(mesh);
  return group;
}

const black = 0x141825,
  coal = 0x242934,
  graphite = 0x384051,
  nickel = 0xb3bac1;
const ice = 0xfff9e4,
  amber = 0xffb33e,
  red = 0xf75228,
  midnight = 0x162941;

function wheel(parts, side, centre) {
  const { join, tri, quad } = parts;
  const point = (x, r, theta) => [
    x * side,
    0.35 + Math.cos(theta) * r,
    centre + Math.sin(theta) * r,
  ];
  const rim = (x, r) => Array.from({ length: 20 }, (_, i) => point(x, r, (i * TAU) / 20));
  const layers = [
    // Axial offset, radius, material to next ring
    [0.695, 0.298, black],
    [0.726, 0.35, 0x1d1c23],
    [0.932, 0.35, 0x2a2b33],
    [0.971, 0.325, black],
    [0.983, 0.301, 0x262730],
    [0.985, 0.25, 0x111623],
    [0.987, 0.231, nickel],
    [0.987, 0.218, 0x60534a],
    [0.971, 0.191, midnight],
  ];
  let last;
  layers.forEach(([x, r], i) => {
    const loop = rim(x, r);
    if (last) join(last, loop, layers[i - 1][2]);
    if (i === layers.length - 1 || i === 0)
      loop.forEach((v, j) => tri(v, loop[(j + 1) % loop.length], point(x, 0, 0), coal));
    last = loop;
  });
  const hub = rim(0.992, 0.063);
  for (let i = 0; i < 10; i++) {
    const a = (TAU * i) / 10,
      twist = i % 2 ? 0.052 : -0.052;
    const inner = (s) => point(0.991, 0.05, a + s * 0.24);
    const outer = (s) => point(0.984, 0.208, a + twist + s * 0.078);
    quad(inner(-1), inner(1), outer(1), outer(-1), i % 2 === 0 ? 0xffd484 : 0xe9a64a);
    tri(hub[i * 2], hub[(i * 2 + 2) % 20], point(0.992, 0, 0), graphite);
    tri(hub[i * 2], hub[i * 2 + 1], hub[(i * 2 + 2) % 20], nickel);
  }
  for (let i = 0; i < 5; i++) {
    const a = (TAU * i) / 5;
    quad(
      point(0.993, 0.022, a - 0.23),
      point(0.993, 0.022, a + 0.23),
      point(0.993, 0.039, a + 0.2),
      point(0.993, 0.039, a - 0.2),
      nickel
    );
  }
  // The rolled lip follows the wheel opening, clear of the tyre.
  const hoop = (x, r) =>
    Array.from({ length: 13 }, (_, i) => point(x, r, -2.066 + (i * 4.132) / 12));
  const arches = [hoop(0.886, 0.357), hoop(0.999, 0.361), hoop(1, 0.389), hoop(0.944, 0.421)];
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 12; j++)
      quad(
        arches[i][j],
        arches[i][j + 1],
        arches[i + 1][j + 1],
        arches[i + 1][j],
        [black, coal, graphite][i]
      );
}

// A short wheelbase, flared arches and a fastback roof. Nose faces -Z.
export function car(tint = 0xff623e) {
  return model('Summit coupe', (parts) => {
    const { quad, block, beam } = parts;
    const paint = new THREE.Color(tint),
      inset = shade(paint, 0.66),
      bright = paint.clone().lerp(new THREE.Color(ice), 0.17);
    const centre = [0, 0.044, 0.058, 0.217, 0.231];
    const bands = [paint, midnight, ice, midnight];
    function stripes(y1, z1, y2, z2, w1, w2) {
      for (const s of sides) {
        const profile = (width) => [...centre, width];
        const a = profile(w1),
          b = profile(w2);
        for (let i = 0; i < a.length - 1; i++)
          quad(
            [s * a[i], y1, z1],
            [s * a[i + 1], y1, z1],
            [s * b[i + 1], y2, z2],
            [s * b[i], y2, z2],
            bands[i] || paint
          );
      }
    }
    const body = [
      // z, centre deck height, width to crease, shoulder width, shoulder height
      [-1.992, 0.602, 0.729, 0.852, 0.589],
      [-1.794, 0.674, 0.758, 0.91, 0.659],
      [-1.545, 0.714, 0.772, 0.954, 0.746],
      [-1.123, 0.748, 0.78, 0.96, 0.766],
      [-0.831, 0.759, 0.771, 0.958, 0.746],
      [0.739, 0.78, 0.769, 0.958, 0.748],
      [1.124, 0.793, 0.772, 0.959, 0.788],
      [1.468, 0.801, 0.789, 0.959, 0.783],
      [1.81, 0.785, 0.784, 0.923, 0.742],
      [1.979, 0.76, 0.748, 0.89, 0.714],
    ];
    for (let i = 1; i < body.length; i++) {
      const [za, ya, wa, ea, ha] = body[i - 1],
        [zb, yb, wb, eb, hb] = body[i];
      stripes(ya, za, yb, zb, wa, wb);
      for (const s of sides) {
        const edge = (x, y, z) => [x * s, y, z];
        const shoulderA = edge(ea, ha, za),
          shoulderB = edge(eb, hb, zb);
        quad(edge(wa, ya, za), shoulderA, shoulderB, edge(wb, yb, zb), paint);
        quad(shoulderA, edge(ea, ha - 0.049, za), edge(eb, hb - 0.049, zb), shoulderB, bright);
        quad(
          edge(ea, ha - 0.049, za),
          edge(0.812, 0.485, za),
          edge(0.812, 0.485, zb),
          edge(eb, hb - 0.049, zb),
          inset
        );
        quad(
          edge(0.812, 0.485, za),
          edge(0.788, 0.151, za),
          edge(0.788, 0.151, zb),
          edge(0.812, 0.485, zb),
          inset
        );
      }
    }
    block(0, 0.176, 0, 1.56, 0.096, 3.988, black);
    // Hood vents and twin split-finish racing stripes.
    for (const s of sides) {
      for (let i = 0; i < 5; i++) {
        const z = -1.421 + 0.061 * i,
          y = 0.714 + (z + 1.545) * 0.08;
        block(s * 0.522, y + 0.004, z, 0.222, 0.012, 0.034, coal);
      }
      wheel(parts, s, -1.23);
      wheel(parts, s, 1.23);
      // Chamfer the bumper corners where they meet the flared front and rear wings.
      for (const end of sides) {
        const far = end > 0 ? 1.986 : 2.007;
        const outside = (x, y, z) => [x * s, y, z * end];
        const high = end > 0 ? 0.714 : 0.589;
        const near = outside(0.953, 0.622, 1.585),
          tip = outside(0.877, high, far);
        quad(near, tip, outside(0.877, 0.187, far), outside(0.953, 0.174, 1.585), paint);
        quad(
          near,
          tip,
          outside(end > 0 ? 0.89 : 0.852, high, far - 0.028),
          outside(0.948, end > 0 ? 0.779 : 0.731, 1.585),
          paint
        );
        quad(
          near,
          outside(0.953, 0.174, 1.585),
          outside(0.783, 0.174, 1.585),
          outside(0.781, 0.604, 1.585),
          inset
        );
        quad(
          outside(0.932, 0.394, 1.809),
          outside(0.889, 0.386, far - 0.02),
          outside(0.889, 0.454, far - 0.02),
          outside(0.932, 0.455, 1.809),
          end < 0 ? amber : 0xbd341f
        );
      }
      block(0.916 * s, 0.417, 0, 0.066, 0.595, 1.755, paint);
      block(0.799 * s, 0.197, 0, 0.36, 0.146, 1.73, coal);
      block(0.961 * s, 0.215, 0, 0.052, 0.065, 1.756, bright);
      // A sweep of ivory and navy carries the bonnet livery across the doors.
      const stripe = (y, z) => [0.953 * s, y, z];
      const paintLines = [
        [0.254, 0.255],
        [0.281, 0.37],
        [0.384, 0.556],
        [0.405, 0.612],
        [0.432, 0.668],
      ];
      for (let j = 1; j < paintLines.length; j++) {
        const [a, b] = paintLines[j - 1],
          [c, d] = paintLines[j];
        quad(
          stripe(a, -0.848),
          stripe(c, -0.848),
          stripe(d, 0.848),
          stripe(b, 0.848),
          [midnight, ice, midnight, amber][j - 1]
        );
      }
      block(0.962 * s, 0.613, 0.403, 0.025, 0.048, 0.193, black);
      // Inset number plate.
      block(0.962 * s, 0.491, -0.138, 0.02, 0.359, 0.354, ice);
      block(0.973 * s, 0.595, -0.138, 0.008, 0.058, 0.207, midnight);
      beam(
        [0.975 * s, 0.593, -0.138 - 0.079 * s],
        [0.975 * s, 0.369, -0.138 + 0.034 * s],
        0.058,
        midnight
      );
      // Mirror stalk, body and glass.
      beam([0.784 * s, 0.79, -0.67], [0.937 * s, 0.862, -0.596], 0.035, black);
      block(0.933 * s, 0.883, -0.605, 0.134, 0.077, 0.131, paint);
      block(0.937 * s, 0.884, -0.534, 0.107, 0.052, 0.014, 0x75afc2);
    }
    // Pillars and glazing use their own silhouette so the side windows stay flush.
    const windows = [
      // deck-edge z,y,width, roof-edge z,y,width
      [-0.884, 0.756, 0.774, -0.24, 1.22, 0.624],
      [-0.755, 0.765, 0.787, -0.19, 1.237, 0.622],
      [0.21, 0.78, 0.8, 0.211, 1.249, 0.633],
      [0.309, 0.784, 0.799, 0.304, 1.25, 0.631],
      [0.992, 0.793, 0.787, 0.572, 1.222, 0.621],
      [1.405, 0.789, 0.752, 0.729, 1.209, 0.613],
    ];
    for (const s of sides) {
      function pane(i, f) {
        const [z, y, x, v, h, w] = windows[i];
        return [s * (x + (w - x) * f), y + (h - y) * f, z + (v - z) * f];
      }
      for (let i = 1; i < windows.length; i++) {
        const column = i === 1 || i === 3 || i === 5;
        const fractions = [0, 0.08, 0.54, 0.79, 0.925, 1];
        const reflection = [black, 0x18283d, 0x26485d, 0x477089, black];
        for (let j = 1; j < fractions.length; j++) {
          const a = fractions[j - 1],
            b = fractions[j];
          quad(
            pane(i - 1, a),
            pane(i - 1, b),
            pane(i, b),
            pane(i, a),
            column ? (i === 3 ? black : paint) : reflection[j - 1]
          );
        }
        const u = windows[i - 1],
          v = windows[i];
        quad(
          pane(i - 1, 0),
          pane(i, 0),
          [s * 0.743, v[1] - 0.035, v[0]],
          [s * 0.74, u[1] - 0.035, u[0]],
          inset
        );
      }
    }
    for (let i = 1; i < windows.length; i++) {
      const [, , , z1, y1, w1] = windows[i - 1],
        [, , , z2, y2, w2] = windows[i];
      stripes(y1, z1, y2, z2, w1, w2);
    }
    function windscreen(which, sky) {
      const [z0, y0, x0, z1, y1, x1] = windows[which];
      const corner = (s, f) => [s * (x0 + (x1 - x0) * f), y0 + (y1 - y0) * f, z0 + (z1 - z0) * f];
      const f = [0, 0.062, 0.27, 0.68, 0.784, 0.845, 0.933, 1];
      for (let i = 1; i < f.length; i++)
        quad(
          corner(-1, f[i - 1]),
          corner(1, f[i - 1]),
          corner(1, f[i]),
          corner(-1, f[i]),
          sky[i - 1]
        );
    }
    windscreen(0, [black, 0x1b2c3c, 0x234759, 0x5d8592, 0x436379, 0x355564, black]);
    windscreen(5, [black, 0x132331, 0x284152, 0x335669, 0x396175, 0x416980, black]);
    // Black window gaskets also hide the deck seam.
    block(0, 0.785, 1.408, 1.529, 0.041, 0.09, black);
    block(0, 0.755, -0.881, 1.54, 0.034, 0.057, black);

    // Front air dam, lamps and grille.
    block(0, 0.353, -1.978, 1.768, 0.443, 0.061, paint);
    block(0, 0.556, -1.981, 1.702, 0.086, 0.029, paint);
    block(0, 0.185, -1.981, 1.865, 0.116, 0.13, black);
    block(0, 0.153, -2.018, 1.851, 0.036, 0.064, midnight);
    block(0, 0.473, -2.014, 1.614, 0.155, 0.029, black);
    block(0, 0.306, -2.012, 0.824, 0.119, 0.047, coal);
    for (let i = -5; i <= 5; i++) block(i * 0.067, 0.306, -2.039, 0.014, 0.112, 0.011, black);
    for (const s of sides) {
      for (const x of [0.444, 0.657]) {
        block(s * x, 0.481, -2.028, 0.187, 0.113, 0.025, nickel);
        block(s * x, 0.486, -2.044, 0.157, 0.082, 0.01, ice);
      }
      block(s * 0.79, 0.462, -2.031, 0.071, 0.091, 0.029, amber);
      block(s * 0.699, 0.299, -2.01, 0.209, 0.118, 0.043, black);
      block(s * 0.699, 0.302, -2.035, 0.152, 0.064, 0.021, amber);
    }
    block(0, 0.486, -2.03, 0.145, 0.041, 0.018, amber);
    // Rear valance, split lamps, dual exhaust sleeves and diffuser vanes.
    block(0, 0.46, 1.95, 1.812, 0.526, 0.086, paint);
    block(0, 0.728, 1.953, 1.69, 0.049, 0.048, paint);
    block(0, 0.558, 1.996, 1.772, 0.233, 0.038, black);
    block(0, 0.298, 1.963, 1.894, 0.181, 0.159, graphite);
    block(0, 0.194, 1.981, 1.756, 0.128, 0.097, black);
    block(0, 0.372, 2.035, 1.85, 0.047, 0.027, paint);
    block(0, 0.522, 2.02, 0.459, 0.171, 0.025, 0xecc769);
    for (let i = 0; i < 5; i++)
      block((i - 2) * 0.072, 0.524, 2.035, 0.044, i === 2 ? 0.023 : 0.072, 0.013, midnight);
    for (const s of sides) {
      for (const sideLight of [0, 1]) {
        const x = s * (0.534 + sideLight * 0.216);
        block(x, 0.561, 2.02, 0.196, 0.172, 0.022, 0xd22922);
        block(x, 0.587, 2.036, 0.163, 0.064, 0.014, 0xff4630);
        block(x, 0.511, 2.037, 0.165, 0.027, 0.014, 0xff7361);
      }
      block(s * 0.371, 0.551, 2.026, 0.082, 0.112, 0.017, ice);
      block(s * 0.864, 0.561, 2.029, 0.064, 0.153, 0.015, amber);
      block(s * 0.622, 0.212, 2.016, 0.226, 0.139, 0.058, nickel);
      block(s * 0.622, 0.212, 2.047, 0.195, 0.112, 0.006, black);
      for (const x of [0.166, 0.371]) block(s * x, 0.179, 2.002, 0.039, 0.127, 0.093, graphite);
      beam([s * 0.607, 0.752, 1.636], [s * 0.694, 1.05, 1.817], 0.071, coal);
      block(s * 0.927, 1.012, 1.821, 0.044, 0.194, 0.329, paint);
    }
    block(0, 1.025, 1.819, 1.86, 0.075, 0.246, black);
    block(0, 1.072, 1.924, 1.846, 0.037, 0.046, bright);
    block(0, 0.972, 1.886, 0.402, 0.05, 0.077, 0xff3820);
    for (const s of sides) block(0.14 * s, 1.067, 1.802, 0.161, 0.014, 0.2, ice);
  });
}

function checker(quad, x, y, z, cell, columns, rows) {
  for (let i = 0; i < columns; i++)
    for (let j = 0; j < rows; j++) {
      const u = x + (i - columns / 2) * cell,
        v = y + (j - rows / 2) * cell;
      quad(
        [u, v, z],
        [u + cell, v, z],
        [u + cell, v + cell, z],
        [u, v + cell, z],
        (i + j) % 2 ? ice : black
      );
    }
}

// Open front faces +Z. Spectator placement is fixed across restarts.
export function grandstand() {
  return model('Paddock grandstand', ({ quad, block, beam }) => {
    const steel = 0x304559,
      grey = 0x798b90,
      green = 0x0d7673;
    const shirts = [red, amber, ice, 0x68b8d8, 0x158e87, 0x394765, 0xb53944, 0xf1cfaf];
    const skin = [0xb96d47, 0xe29d6b, 0xf6bf92, 0x744433];
    const hair = [0x34212a, 0x6a362d, 0x201e28, 0xdb8d42];
    let seed = 739;
    const roll = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 8) / 16777216;
    const pick = (arr) => arr[Math.floor(roll() * arr.length)];

    block(0, 0.224, 0, 18.48, 0.448, 4.421, steel);
    block(0, 1.278, -2.14, 18.441, 1.733, 0.112, grey);
    for (let i = 0; i < 5; i++) {
      const y = 0.557 + 0.414 * i,
        z = 1.592 - i * 0.8;
      block(0, y / 2, z, 18.426, y, 0.809, i % 2 ? 0x7d8f93 : 0x9ca6a2);
      for (const x of [-3.016, 3.016])
        block(x, y - 0.127, z + 0.491, 1.062, 0.224, 0.288, 0xa7a699);
      // Three blocks of seats, separated by two aisles.
      for (const section of [-1, 0, 1]) {
        const middle = section * 6.032;
        block(middle, y + 0.09, z, 4.902, 0.18, 0.486, i % 2 ? 0x933e32 : 0xc0532e);
        for (let j = 0; j < 7; j++) {
          if (roll() < 0.196) continue;
          const x = middle + (j - 3) * 0.691;
          const top = y + 0.615 + roll() * 0.154;
          const shirt = pick(shirts);
          block(x, y + 0.202, z + 0.239, 0.349, 0.187, 0.428, midnight);
          block(x, (top + y + 0.235) / 2, z, 0.425, top - y - 0.228, 0.283, shirt);
          block(x, top + 0.116, z + 0.03, 0.206, 0.246, 0.235, pick(skin));
          block(x, top + 0.211, z - 0.007, 0.231, 0.108, 0.248, roll() < 0.32 ? shirt : pick(hair));
          if (roll() < 0.14)
            beam([x + 0.177, top - 0.072, z], [x + 0.311, top + 0.21, z + 0.085], 0.103, shirt);
        }
      }
    }
    for (const x of [-9, -3, 3, 9]) {
      block(x, 2.185, -2.008, 0.158, 4.37, 0.158, steel);
      beam([x, 3.291, -2.011], [x, 4.613, 0.945], 0.142, steel);
      beam([x, 4.032, -2.404], [x, 4.841, 2.48], 0.158, steel);
      beam([x, 4.417, 0.003], [x, 4.831, 2.422], 0.094, grey);
    }
    // A folded awning in alternating enamel panels.
    for (let i = 0; i < 12; i++) {
      const xa = (i / 12 - 0.5) * 19,
        xb = ((i + 1) / 12 - 0.5) * 19;
      const roof = i % 2 === 0 ? red : ice;
      quad([xa, 4.071, -2.588], [xb, 4.071, -2.588], [xb, 4.937, 2.57], [xa, 4.937, 2.57], roof);
      block((xa + xb) / 2, 4.811, 2.548, xb - xa, 0.301, 0.104, roof);
      block((xa + xb) / 2, 4.025, -2.56, xb - xa, 0.171, 0.112, roof);
    }
    block(0, 4.689, 2.61, 18.988, 0.078, 0.079, midnight);
    for (const x of [-8.671, -0.754, 7.44]) {
      block(x, 5.045, -1.69, 0.062, 2.37, 0.062, steel);
      const flag = x < -1 ? red : x < 0 ? amber : green;
      const a = [x, 6.191, -1.69],
        b = [x + 0.62, 6.085, -1.517],
        c = [x + 1.314, 6.211, -1.78];
      const low = ([u, v, w]) => [u, v - 0.598, w];
      quad(a, b, low(b), low(a), flag);
      quad(b, c, low(c), low(b), shade(flag, 0.87));
    }
    for (const side of sides) {
      const x = side * 9.144;
      block(x, 2.675, -1.976, 0.095, 1.577, 0.095, steel);
      block(x, 0.859, 2.033, 0.095, 1.584, 0.095, steel);
      beam([x, 3.428, -1.994], [x, 1.573, 2.048], 0.095, steel);
      beam([x, 3.035, -1.994], [x, 1.179, 2.048], 0.066, steel);
    }
    block(0, 0.727, 2.192, 18.582, 0.926, 0.224, ice);
    block(0, 1.204, 2.205, 18.608, 0.112, 0.288, steel);
    for (const x of [-6.112, 0, 6.112]) {
      const color = x === 0 ? red : green;
      block(x, 0.736, 2.329, 6.049, 0.849, 0.076, color);
      checker(quad, x - 1.812, 0.741, 2.371, 0.277, 6, 3);
      for (let j = 0; j < 3; j++) {
        const a = x + 0.217 + j * 0.739;
        quad(
          [a, 0.406, 2.373],
          [a + 0.47, 0.406, 2.373],
          [a + 0.929, 1.076, 2.373],
          [a + 0.459, 1.076, 2.373],
          ice
        );
      }
    }
  });
}

// Five-bit rows form a small italic display face. No textures or DOM dependency.
const glyphs = {
  A: [14, 17, 17, 31, 17, 17, 17],
  B: [30, 17, 17, 30, 17, 17, 30],
  C: [15, 16, 16, 16, 16, 16, 15],
  D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31],
  F: [31, 16, 16, 30, 16, 16, 16],
  G: [15, 16, 16, 19, 17, 17, 15],
  H: [17, 17, 17, 31, 17, 17, 17],
  I: [31, 4, 4, 4, 4, 4, 31],
  J: [7, 2, 2, 2, 2, 18, 12],
  K: [17, 18, 20, 24, 20, 18, 17],
  L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17],
  N: [17, 25, 25, 21, 19, 19, 17],
  O: [14, 17, 17, 17, 17, 17, 14],
  P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13],
  R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30],
  T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14],
  V: [17, 17, 17, 17, 17, 10, 4],
  W: [17, 17, 17, 21, 21, 21, 10],
  X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4],
  Z: [31, 1, 2, 4, 8, 16, 31],
  '-': [0, 0, 0, 31, 0, 0, 0],
  0: [14, 17, 19, 21, 25, 17, 14],
  1: [4, 12, 4, 4, 4, 4, 14],
  2: [14, 17, 1, 2, 4, 8, 31],
  3: [30, 1, 1, 14, 1, 1, 30],
  4: [2, 6, 10, 18, 31, 2, 2],
  5: [31, 16, 16, 30, 1, 1, 30],
  6: [14, 16, 16, 30, 17, 17, 14],
  7: [31, 1, 2, 4, 8, 8, 8],
  8: [14, 17, 17, 14, 17, 17, 14],
  9: [14, 17, 17, 15, 1, 1, 14],
};

function lettering(quad, label, side) {
  const name =
    String(label)
      .normalize('NFD')
      .toUpperCase()
      .replace(/[^ A-Z0-9-]/g, '')
      .trim()
      .slice(0, 15) || 'APEX';
  const columns = name.length * 6 - 1;
  const dx = Math.min(0.254, 8.35 / columns),
    dy = Math.min(0.178, dx * 1.632);
  const point = (i, j) => [
    (dx * (i - columns / 2) + (3.5 - j) * dy * 0.166) * side,
    7.147 + dy * (3.5 - j),
    0.58 * side,
  ];
  [...name].forEach((ch, index) => {
    const rows = glyphs[ch];
    if (!rows) return;
    rows.forEach((bits, y) => {
      let start = -1;
      for (let x = 0; x <= 5; x++) {
        const filled = x < 5 && bits & (16 >> x);
        if (filled && start < 0) start = x;
        if (!filled && start >= 0) {
          const a = index * 6 + start,
            b = index * 6 + x;
          quad(point(a, y), point(b, y), point(b, y + 1), point(a, y + 1), ice);
          start = -1;
        }
      }
    });
  });
}

// Width between base plates 14.5 m, minimum clearance under lamps 5.57 m.
export function arch(label = 'APEX') {
  return model('Finish gantry', ({ quad, block, beam }) => {
    for (const s of sides) {
      const centre = s * 8.006;
      block(centre, 0.301, 0, 1.512, 0.602, 2.575, graphite);
      block(centre, 0.794, 0, 1.361, 0.421, 1.885, red);
      block(centre, 3.624, 0, 1.029, 5.452, 1.121, midnight);
      for (const direction of sides) {
        block(centre, 3.609, direction * 0.594, 0.747, 5.415, 0.082, red);
        checker(quad, centre, 1.697, direction * 0.642, 0.237, 3, 5);
        for (let j = 0; j < 3; j++) {
          const y = 3.882 + j * 0.55;
          for (const d of sides)
            quad(
              [centre + 0.322 * d, y - 0.19, direction * 0.641],
              [centre + 0.322 * d, y + 0.045, direction * 0.641],
              [centre, y + 0.275, direction * 0.641],
              [centre, y + 0.031, direction * 0.641],
              ice
            );
        }
        beam(
          [centre + s * 0.535, 0.391, direction * 1.123],
          [centre + s * 0.535, 3.55, direction * 0.385],
          0.14,
          graphite
        );
        block(centre + s * 0.512, 4.099, direction * 0.501, 0.123, 5.815, 0.132, nickel);
      }
    }
    block(0, 7.144, 0, 17.872, 2.141, 1.133, midnight);
    block(0, 8.148, 0, 17.954, 0.366, 1.227, red);
    block(0, 7.984, 0, 17.966, 0.094, 1.254, amber);
    block(0, 6.224, 0, 17.942, 0.265, 1.261, red);
    block(0, 6.355, 0, 17.924, 0.068, 1.28, amber);
    for (const facing of sides) {
      lettering(quad, label, facing);
      for (const sign of sides) {
        checker(quad, sign * 6.97, 7.14, facing * 0.574, 0.369, 10, 4);
        for (let i = 0; i < 2; i++) {
          const base = sign * (4.37 + i * 0.358);
          quad(
            [base, 6.427, facing * 0.58],
            [base + 0.179 * sign, 6.427, facing * 0.58],
            [base + 0.417 * sign, 7.84, facing * 0.58],
            [base + 0.238 * sign, 7.84, facing * 0.58],
            i === 0 ? red : amber
          );
        }
      }
    }
    block(0, 5.886, 0, 3.65, 0.63, 0.735, black);
    for (let i = -2; i <= 2; i++) {
      block(i * 0.671, 5.878, 0, 0.528, 0.471, 0.772, graphite);
      block(i * 0.671, 5.878, 0, 0.362, 0.312, 0.799, 0x52f6a0);
    }
  });
}
