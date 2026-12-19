import * as T from 'three';
import { landmarks } from './landmarks.js';
import { car, grandstand, arch } from './models.js';
import { pads, sample, turboSide } from './race.ts';

// Each circuit has a small, fixed colour script. The mountains and foliage are
// generated from the circuit number so a saved run has the same landmarks.
const themes = [
  [
    '#60b6da',
    '#ffe7b0',
    '#ffed88',
    '#ffdfb4',
    '#b5a65b',
    '#496479',
    '#657b85',
    '#ffd565',
    '#fc7741',
    '#bc4441',
    '#317762',
  ],
  [
    '#428eca',
    '#caeff6',
    '#fffdd1',
    '#bcdfec',
    '#44a9b5',
    '#5976a0',
    '#376580',
    '#74b148',
    '#308670',
    '#39b79c',
    '#ff8454',
  ],
  [
    '#0c1749',
    '#ca6286',
    '#fff1d2',
    '#955f8f',
    '#2a3758',
    '#423463',
    '#564276',
    '#9161a0',
    '#4277a3',
    '#262c5b',
    '#9c4a71',
  ],
];
export function circuit(canvas) {
  // Probe once so that an unavailable GPU is an expected route into the 2D view.
  const context = canvas.getContext('webgl2', { antialias: true, alpha: false });
  if (!context || context.isContextLost()) return null;
  const renderer = new T.WebGLRenderer({ canvas, context, antialias: true, alpha: false });
  const camera = new T.PerspectiveCamera(54, 1, 0.08, 1500);
  const scene = new T.Scene();
  const sun = new T.DirectionalLight(0xffefd6, 2.1),
    ambient = new T.HemisphereLight(0xfffaff, 0xffdbbd, 1.52);
  sun.position.set(-80, 110, -75);
  scene.add(sun, ambient);
  let road, land, sky;
  const drivers = [0xff4a20, 0xffbb25, 0x378df8, 0xb7ffff].map((tint, i) => {
    const body = car(tint);
    body.rotation.order = 'YXZ';
    if (i === 3)
      body.traverse((m) => {
        if (m.material) {
          m.material.transparent = true;
          m.material.opacity = 0.26;
          m.material.depthWrite = false;
          m.material.side = T.FrontSide;
        }
      });
    const shade = new T.Mesh(
      new T.CircleGeometry(1, 18),
      new T.MeshBasicMaterial({
        transparent: true,
        opacity: 0.48,
        color: 0x151628,
        depthWrite: false,
      })
    );
    shade.geometry.rotateX(-Math.PI / 2);
    shade.scale.set(1.46, 1, 2.43);
    scene.add(body, shade);
    return { body, shade };
  });
  // Separate unlit lenses only light up under braking. Exhausts sit in the
  // actual two tailpipes. Their silhouette stays still with a steady camera.
  const brakeLights = new T.Group(),
    jets = new T.Group();
  const lampMaterial = new T.MeshBasicMaterial({ color: 0xff7849 });
  for (const side of [-1, 1]) {
    for (const x of [0.534, 0.75]) {
      const light = new T.Mesh(new T.BoxGeometry(0.185, 0.146, 0.018), lampMaterial);
      light.position.set(side * x, 0.561, 2.053);
      brakeLights.add(light);
    }
    for (const core of [false, true]) {
      const flame = new T.Mesh(
        new T.ConeGeometry(core ? 0.052 : 0.09, core ? 0.56 : 1.04, 7),
        new T.MeshBasicMaterial({
          color: core ? 0xfffcdc : 0x48d6ff,
          transparent: true,
          opacity: core ? 1 : 0.68,
          depthWrite: false,
        })
      );
      flame.rotation.x = Math.PI / 2;
      flame.position.set(side * 0.622, 0, core ? 0.28 : 0.52);
      jets.add(flame);
    }
  }
  jets.position.set(0, 0.212, 2.053);
  const strip = new T.Mesh(new T.BoxGeometry(0.407, 0.056, 0.02), lampMaterial);
  strip.position.set(0, 0.972, 1.935);
  brakeLights.add(strip);
  drivers[0].body.add(brakeLights, jets);

  let ribbon = null;
  function showLine(points = []) {
    if (ribbon) {
      scene.remove(ribbon);
      ribbon.geometry.dispose();
      ribbon.material.dispose();
      ribbon = null;
    }
    if (!points.length) return;
    const verts = [],
      colors = [];
    for (const { d, offset, cue } of points) {
      const color = new T.Color(cue === 'brake' ? 0xff7048 : cue === 'gas' ? 0x3eefd6 : 0xffdf8c);
      const quad = (a, b, c, e) => {
        for (const [x, z] of [a, b, c, a, c, e]) {
          const v = sample(road, d + z, offset + x);
          verts.push(v.x, 0.067, v.z);
          colors.push(color.r, color.g, color.b);
        }
      };
      // Shapes also distinguish braking, coasting and throttle in greyscale.
      if (cue === 'brake') {
        for (const z of [-0.42, 0.27])
          quad([-0.82, z], [0.82, z], [0.82, z + 0.32], [-0.82, z + 0.32]);
      } else if (cue === 'lift') {
        quad([-0.37, 0], [0, 0.54], [0.37, 0], [0, -0.54]);
      } else {
        for (const s of [-1, 1]) quad([s * 0.58, -0.65], [0, 0.31], [0, 0.83], [s * 0.58, -0.13]);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    ribbon = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
    scene.add(ribbon);
  }
  function resize() {
    const w = Math.max(2, canvas.clientWidth),
      h = Math.max(2, canvas.clientHeight);
    renderer.setPixelRatio(Math.min(1.65, devicePixelRatio, Math.sqrt(1760000 / (w * h))));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  function build(r) {
    if (land) {
      scene.remove(land);
      land.traverse((x) => {
        x.geometry?.dispose();
        x.material?.dispose();
        if (x.isInstancedMesh) x.dispose();
      });
    }
    land = new T.Group();
    scene.add(land);
    road = r;
    land.add(landmarks(r.id));
    let seed = 42023 + r.id * 765;
    const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const [high, low, disc, fog, ground, back, front, ...autumn] = themes[r.id],
      night = r.id === 2,
      port = r.id === 1;
    scene.fog = new T.Fog(fog, night ? 60 : 100, night ? 445 : 550);
    ambient.color.set(night ? 0xa2b9ff : 0xfffaff);
    ambient.groundColor.set(night ? 0xe292b5 : 0xffdbbd);
    sun.intensity = night ? 1.18 : 2.1;
    sun.color.set(night ? 0xffae9f : 0xffefd6);
    sky = new T.Mesh(
      new T.SphereGeometry(1020, 36, 22),
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        uniforms: {
          high: { value: new T.Color(high) },
          low: { value: new T.Color(low) },
          solar: { value: new T.Color(disc) },
        },
        vertexShader:
          'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec3 v;uniform vec3 high,low,solar;
   void main(){
    vec3 n=normalize(v);
    float d=distance(n,normalize(vec3(.32,.23,-1.)));
    vec3 color=mix(low,high,smoothstep(-.05,.55,n.y));
    color=mix(color,solar,.49*exp(-7.*d));
    color=mix(color,solar*1.52,1.-smoothstep(.085,.087,d));
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
   }`,
      })
    );
    land.add(sky);
    const base = new T.Mesh(
      new T.PlaneGeometry(2000, 2000),
      new T.MeshLambertMaterial({ color: ground })
    );
    base.rotation.x = -Math.PI * 0.5;
    base.position.y = port ? -2.8 : -0.1;
    land.add(base);
    const boxes = [],
      pines = [],
      stones = [],
      haze = [],
      crowns = [],
      glow = [];
    function item(list, x, y, z, w, h, d, a, col) {
      list.push([x, y, z, w, h, d, a, col]);
    }
    function at(ds, lateral, el, y = 0, turn = 0) {
      const o = sample(r, ds, lateral);
      el.rotation.y = -o.yaw + turn;
      el.position.set(o.x, y, o.z);
      land.add(el);
      return el;
    }
    function box(ds, lat, y, w, h, d, c, rot = 0, list = boxes) {
      const o = sample(r, ds, lat);
      item(list, o.x, y, o.z, w, h, d, -o.yaw + rot, c);
    }
    for (let i = 0; i < 88; i++) {
      const a = (i / 88) * Math.PI * 2,
        l = 306 + rand() * 123,
        h = 40 + rand() * 122,
        w = 52 + rand() * 72;
      const x = 127 + l * Math.sin(a),
        z = l * Math.cos(a);
      item(pines, x, h * 0.45 - 8, z, w, h, w * 0.86, a, i % 2 ? back : front);
      if (i % 4 === 0)
        item(
          pines,
          x,
          h * 0.825 - 8,
          z,
          w * 0.28,
          h * 0.28,
          w * 0.24,
          a,
          night ? 0xae8aaa : 0xffefda
        );
      if (i % 2 === 0)
        item(haze, x, 90 + rand() * 48, z, 78 + rand() * 76, 3 + rand() * 6, 29, a, '#fff6dd');
    }
    // Ribbon stations share the centreline used by the tyre and timing model.
    const positions = [],
      colors = [];
    function vertex(d, x, y) {
      const o = sample(r, d, x);
      return [o.x, y, o.z];
    }
    function quad(a, b, c, d, hex) {
      const color = new T.Color(hex);
      for (const v of [a, b, c, a, c, d]) {
        positions.push(...v);
        colors.push(color.r, color.g, color.b);
      }
    }
    function stripe(d, e, x, X, y, Y, c) {
      quad(vertex(d, x, y), vertex(d, X, Y), vertex(e, X, Y), vertex(e, x, y), c);
    }
    const N = Math.ceil(r.length / 1.49);
    for (let i = 0; i < N; i++) {
      const d = (i / N) * r.length,
        e = ((i + 1) / N) * r.length;
      stripe(d, e, -9.6, 9.6, -0.028, -0.028, night ? 0x373448 : 0x918479);
      stripe(d, e, -6.5, 6.5, 0, 0, night ? 0x292b40 : port ? 0x495769 : 0x514f57);
      if (i % 6 < 3) stripe(d, e, -0.068, 0.068, 0.011, 0.011, night ? 0xd4ac76 : 0xefcf88);
      for (const s of [-1, 1]) {
        stripe(d, e, 6.24 * s, 6.42 * s, 0.015, 0.015, 0xfff7dc);
        stripe(d, e, 6.5 * s, 7.18 * s, 0.02, 0.067, i % 4 < 2 ? 0xf34532 : 0xf9eed2);
        stripe(
          d,
          e,
          9.35 * s,
          9.35 * s,
          -0.06,
          0.72,
          i % 14 < 7 ? 0x263953 : night ? 0xff639b : 0xf8f2d9
        );
        stripe(d, e, 9.35 * s, 9.7 * s, 0.72, 0.72, night ? 0xffc040 : 0xebd2a4);
        if (port) stripe(d, e, 9.65 * s, 9.65 * s, -3, 0.72, 0x4d565f);
        if (i % 10 === 0) {
          box(d, 9.48 * s, 0.71, 0.24, 1.24, 0.24, 0x242840);
          box(d, 9.48 * s, 1.29, 0.29, 0.26, 0.29, s < 0 ? 0xffd441 : 0xff683a, 0, glow);
        }
        const a = sample(r, d);
        if (i % 4 === 0 && Math.abs(a.k) > 0.014 && Math.sign(a.k) === -s) {
          box(d, 9.5 * s, 1.66, 1.36, 1.07, 0.15, 0x192331, 0.38 * s);
          for (const j of [-1, 1])
            box(
              d + j * 0.19,
              9.48 * s,
              1.66 + j * -s * 0.2,
              0.65,
              0.25,
              0.19,
              0xffbd30,
              0.39 * s,
              glow
            );
        }
      }
    }
    // Timing gates follow distance crossings exactly on all three roads.
    for (const index of [1, 2]) {
      const cut = (index * r.length) / 3;
      for (const side of [-1, 1]) {
        box(cut, side * 9.22, 2.55, 0.29, 5.1, 0.38, 0x151f2c);
        box(cut, side * 9.22, 4.0, 0.38, 1.88, 0.45, 0x8febdb, 0, glow);
        box(cut, side * 8.15, 5.08, 2.45, 0.22, 0.35, 0x162137);
        for (let i = 0; i <= index; i++)
          box(cut, side * (7.3 + i * 0.42), 5.08, 0.22, 0.24, 0.39, 0x8febdb, 0, glow);
        stripe(cut - 0.08, cut + 0.08, side * 1.6, side * 6.2, 0.029, 0.029, 0x86dccd);
      }
    }
    for (let i = 0; i < 20; i++)
      for (let j = 0; j < 3; j++)
        stripe(
          19 + j * 0.65,
          19.65 + j * 0.65,
          i * 0.65 - 6.5,
          (i + 1) * 0.65 - 6.5,
          0.021,
          0.021,
          (i + j) % 2 ? 0x121c25 : 0xffffff
        );
    for (const [i, pct] of pads.entries()) {
      const d = pct * r.length,
        x = turboSide(r.id, i);
      stripe(d - 5.5, d + 5.5, x - 2.1, x + 2.1, 0.022, 0.022, 0xd95619);
      for (let j = -4; j <= 4; j += 2)
        for (const s of [-1, 1]) {
          quad(
            vertex(d + j - 1, x + 2 * s, 0.045),
            vertex(d + j, x, 0.045),
            vertex(d + j + 0.8, x, 0.045),
            vertex(d + j - 0.2, x + 2 * s, 0.045),
            0xffeb50
          );
        }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    land.add(new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })));
    at(20, 0, arch(['AMBER', 'HARBOUR', 'NIGHT PASS'][r.id]));
    for (const s of [-1, 1]) {
      const stand = grandstand();
      for (let i = 0; i < 3; i++) {
        const o = at(2 + i * 24, 15.2 * s, stand.clone(), 0, (-s * Math.PI) / 2);
        o.scale.x = 0.93;
        if (port) box(2 + i * 24, s * 15, -1.5, 12, 3, 24, 0x526576);
      }
    }
    for (let d = 0; d < r.length; d += 31) {
      const s = d % 2 ? 1 : -1;
      box(d, s * 10.4, 3.8, 0.18, 7.6, 0.18, 0x22334b);
      box(d, s * 9.24, 7.55, 2.5, 0.17, 0.22, 0x26334c);
      box(d, s * 8.46, 7.38, 1.13, 0.19, 0.76, night ? 0xffc391 : 0xfff6df, 0, glow);
      if (!night && d % 3 !== 0) {
        box(d, s * 10.4, 5.9, 0.12, 2.79, 1.46, d % 3 === 1 ? 0xf45525 : 0xffc940);
        box(d, s * 10.4, 5.12, 0.13, 0.16, 1.47, 0xfff9df);
      }
    }
    for (let i = 0; i < 1600; i++) {
      const d = rand() * r.length,
        s = rand() < 0.5 ? -1 : 1,
        dist = 12 + rand() ** 1.5 * 114;
      if ((d < 67 || d > r.length - 19) && dist < 24) continue;
      const { x, z } = sample(r, d, dist * s);
      if (r.points.some((p, j) => j % 6 === 0 && (p.x - x) ** 2 + (p.z - z) ** 2 < 144)) continue;
      let size = 3 + rand() * 6.6,
        a = rand() * 6.28;
      if (port) {
        if (i % 5 === 0) {
          item(boxes, x, -2, z, 7, 3.8, 11, a, 0x697b8c);
          for (let j = 0; j < 1 + Math.floor(i % 4); j++) {
            item(
              boxes,
              x,
              1.24 + j * 2.7,
              z,
              5.6,
              2.64,
              9.4,
              a,
              [0xf66639, 0xf4af36, 0x4182ac, 0x2a766d][(i + j) % 4]
            );
            item(boxes, x, 2.52 + j * 2.7, z, 5.8, 0.13, 9.55, a, 0x253c52);
          }
        } else if (i % 3 === 0) item(haze, x, -2.61, z, 1.6, 0.09, 7, 0.2, 0xa7efd9);
        continue;
      }
      if (i % 7 === 0) {
        item(stones, x, 0.15, z, size * 0.8, size * 0.5, size, a, night ? 0x513959 : 0xb47250);
        continue;
      }
      const tint = autumn[i % autumn.length];
      item(boxes, x, size * 0.22, z, 0.42, size * 0.52, 0.42, a, 0x512d31);
      if (i % 4 === 3 || night) {
        item(pines, x, size * 0.6, z, size * 0.27, size * 0.73, size * 0.3, a, tint);
        item(pines, x, size * 0.86, z, size * 0.22, size * 0.61, size * 0.2, a, tint);
      } else {
        item(crowns, x, size * 0.69, z, size * 0.36, size * 0.43, size * 0.4, a, tint);
        item(
          crowns,
          x + size * 0.22,
          size * 0.54,
          z - 0.4,
          size * 0.25,
          size * 0.27,
          size * 0.24,
          a,
          tint
        );
      }
    }
    function batch(items, shape, unlit = false) {
      if (!items.length) {
        shape.dispose();
        return;
      }
      const mat = unlit
        ? new T.MeshBasicMaterial()
        : new T.MeshLambertMaterial({ flatShading: true });
      const group = new T.InstancedMesh(shape, mat, items.length),
        o = new T.Object3D();
      items.forEach(([x, y, z, w, h, d, a, c], i) => {
        o.position.set(x, y, z);
        o.rotation.y = a;
        o.scale.set(w, h, d);
        o.updateMatrix();
        group.setMatrixAt(i, o.matrix);
        group.setColorAt(i, new T.Color(c));
      });
      land.add(group);
    }
    batch(boxes, new T.BoxGeometry());
    batch(stones, new T.DodecahedronGeometry(1));
    batch(crowns, new T.IcosahedronGeometry(1));
    batch(pines, new T.ConeGeometry(1, 1, 7));
    batch(glow, new T.BoxGeometry(), true);
    batch(haze, new T.IcosahedronGeometry(1), true);
  }
  function render(racers, steady = false, braking = false) {
    const player = racers[0];
    brakeLights.visible = braking;
    jets.visible = player.boost > 0;
    jets.scale.z =
      (steady ? 0.84 : 0.88 + 0.12 * Math.sin(player.tick * 0.38)) * Math.min(1, player.boost / 12);
    drivers.forEach(({ body, shade }, i) => {
      const p = racers[i];
      body.visible = !!p;
      shade.visible = !!p && i !== 3;
      if (!p) return;
      if (i === 3 && Math.abs(player.d - p.d) < 1.9 && Math.abs(player.offset - p.offset) < 1.26)
        body.visible = false;
      const a = sample(road, p.d, p.offset);
      body.position.set(a.x, 0.043, a.z);
      body.rotation.y = -a.yaw - p.slip;
      body.rotation.z = -p.steer * 0.036;
      shade.position.set(a.x + 0.18, 0.034, a.z + 0.12);
      shade.rotation.y = body.rotation.y;
    });
    const p = player,
      tight = Math.max(0, 1.28 - camera.aspect);
    const chase = sample(road, p.d - 7.9 - 2.8 * tight, p.offset * 0.95 - p.slip * 1.2);
    const aim = sample(road, p.d + 8.8, p.offset * 0.89 + p.slip * 1.7);
    camera.fov = 52 + tight * 20 + (steady ? 2 : p.speed * 0.075 + (p.boost ? 4 : 0));
    camera.updateProjectionMatrix();
    camera.position.set(chase.x, 3.28 + 1.6 * tight, chase.z);
    camera.lookAt(aim.x, 1.05 + tight * 0.26, aim.z);
    if (!steady) camera.rotateZ(-0.025 * p.steer - 0.005 * p.impact * Math.sin(p.tick * 1.17));
    sky.position.copy(camera.position);
    renderer.render(scene, camera);
  }
  resize();
  function dispose() {
    const resources = new Set();
    scene.traverse((object) => {
      if (object.geometry) resources.add(object.geometry);
      if (object.material) resources.add(object.material);
      if (object.isInstancedMesh) resources.add(object);
    });
    for (const resource of resources) resource.dispose();
    renderer.dispose();
    if (!context.isContextLost()) renderer.forceContextLoss();
  }
  return { resize, build, render, showLine, dispose };
}
