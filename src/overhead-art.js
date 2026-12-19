import { sample } from './race.ts';

// All sprites are drawn locally at construction time. Distances are in the same
// metres as the ribbon. Positive local Y points towards the rear of a car.
function surface(w, h, draw, density = 14) {
  const tile = document.createElement('canvas');
  tile.width = Math.ceil(w * density);
  tile.height = Math.ceil(h * density);
  const c = tile.getContext('2d');
  c.translate(tile.width / 2, tile.height / 2);
  c.scale(density, density);
  draw(c);
  return (ctx) => ctx.drawImage(tile, -w / 2, -h / 2, w, h);
}

export function polygon(c, color, points) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.closePath();
  c.fill();
}
export function rect(c, color, x, y, w, h) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}

function ellipse(c, color, x, y, w, h) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
  c.fill();
}

function bloom(c, color, x, y, radius) {
  const halo = c.createRadialGradient(x, y, 0, x, y, radius);
  halo.addColorStop(0, color);
  halo.addColorStop(1, color.slice(0, 7) + '00');
  rect(c, halo, x - radius, y - radius, 2 * radius, 2 * radius);
}

const paint = [
  ['#ff4a20', '#ff9e49', '#bd2921'],
  ['#ffb928', '#ffe479', '#c26815'],
  ['#3385f3', '#74daff', '#254faa'],
  ['#57eee0', '#c3fff4', '#219bbf'],
];

function coupe(index) {
  return surface(
    3.8,
    5.6,
    (c) => {
      // Paint the cabin, body kit and stripes in a 100 × 200 design grid.
      c.scale(0.022, 0.022);
      const [main, edge, shade] = paint[index];
      const ink = '#111829',
        glass = '#26374d',
        stripe = '#fff7e2';
      if (index !== 3) {
        polygon(c, '#17142380', [-44, -74, 31, -87, 70, -58, 73, 81, 58, 112, -30, 112, -46, 85]);
      }
      for (const x of [-49, 36]) {
        rect(c, ink, x, -67, 13, 35);
        rect(c, ink, x, 50, 13, 33);
      }
      polygon(
        c,
        ink,
        [-46, -73, -39, -92, -25, -96, 25, -96, 39, -92, 46, -73, 47, 83, 41, 95, -41, 95, -47, 83]
      );
      polygon(
        c,
        shade,
        [-43, -72, -36, -89, -24, -92, 24, -92, 36, -89, 43, -72, 44, 82, 39, 92, -39, 92, -44, 82]
      );
      polygon(
        c,
        main,
        [-42, -70, -35, -87, -23, -91, 23, -91, 35, -87, 42, -70, 43, 76, 37, 85, -37, 85, -43, 76]
      );
      for (const s of [-1, 1]) {
        c.save();
        c.scale(s, 1);
        rect(c, stripe, 3, -90, 9, 175);
        rect(c, ink, 12, -90, 1.6, 175);
        polygon(c, ink, [18, -88, 35, -88, 40, -73, 17, -73]);
        polygon(c, '#fff9cf', [20, -86, 34, -86, 37, -77, 20, -77]);
        polygon(c, ink, [17, -65, 30, -68, 27, -55, 19, -53]);
        polygon(c, edge, [34, -69, 41, -71, 43, 65, 37, 48]);
        polygon(c, ink, [32, -26, 52, -31, 55, -24, 36, -15]);
        rect(c, main, 43, -27, 10, 5);
        polygon(c, glass, [32, -20, 38, -27, 39, 41, 31, 34]);
        rect(c, '#abdcf5', 36, -15, 2, 38);
        rect(c, ink, 32, 14, 9, 4);
        rect(c, ink, 24, 76, 6, 9);
        rect(c, '#f15132', 19, 85, 22, 4);
        c.restore();
      }
      polygon(c, ink, [-39, -38, -30, -44, 30, -44, 39, -38, 30, -10, -30, -10]);
      polygon(c, glass, [-35, -37, -27, -41, 29, -41, 36, -37, 27, -14, -27, -14]);
      polygon(c, '#58778e', [-34, -36, -27, -39, 18, -39, -16, -15, -27, -15]);
      polygon(c, '#91bacb', [-31, -36, -25, -39, -13, -39, -29, -26]);
      polygon(c, ink, [-29, 30, 29, 30, 36, 53, 32, 60, -32, 60, -36, 53]);
      polygon(c, '#34445c', [-26, 32, 26, 32, 31, 56, -31, 56]);
      rect(c, edge, -28, -14, 56, 3);
      rect(c, shade, -28, 28, 56, 3);
      rect(c, ink, -49, 68, 98, 10);
      rect(c, edge, -47, 68, 94, 2);
      for (const x of [-51, 46]) rect(c, main, x, 63, 5, 17);
      for (const x of [-31, 20]) rect(c, ink, x, 92, 11, 5);
    },
    36
  );
}

export function garage() {
  const sheet = paint.map((_, i) => coupe(i));
  const beam = surface(12, 21, (c) => {
    const g = c.createLinearGradient(0, 9, 0, -10);
    g.addColorStop(0, '#ffecbc8a');
    g.addColorStop(1, '#ffeecc00');
    for (const s of [-1, 1]) {
      polygon(c, g, [s * 0.43, 9.5, s * 0.8, 9.5, s * 5.7, -10.5, -s * 1.1, -10.5]);
    }
  });
  const lamp = surface(3.6, 3.6, (c) => bloom(c, '#ff3e1acc', 0, 0, 1.8));
  return function drive(c, index, racer, braking, night, steady) {
    if (index === 3) c.globalAlpha = 0.54;
    if (night && index !== 3) shifted(beam, c, 0, -11.2);
    if (index === 0 && racer.boost) {
      const size =
        (steady ? 1.6 : 1.75 + 0.17 * Math.sin(racer.tick * 0.4)) * Math.min(1, racer.boost / 8);
      for (const x of [-0.6, 0.6]) {
        polygon(c, '#2fd1ffca', [x - 0.24, 2.03, x + 0.24, 2.03, x, 2.1 + size]);
        polygon(c, '#e3ffff', [x - 0.13, 2.03, x + 0.13, 2.03, x, 2.1 + size * 0.7]);
      }
    }
    sheet[index](c);
    if (index === 0 && (night || braking)) {
      for (const x of [-0.66, 0.66]) {
        if (braking) shifted(lamp, c, x, 1.94);
        rect(c, braking ? '#fff5b4' : '#ff5337', x - 0.2, 1.87, 0.4, 0.14);
      }
    }
  };
}

function shifted(draw, c, x, y) {
  c.translate(x, y);
  draw(c);
  c.translate(-x, -y);
}

function crown(colors, pine) {
  return surface(11, 11, (c) => {
    polygon(c, '#20213650', [-2, 1, 1, -2, 4, 0, 5, 3, 2, 5, -1, 4]);
    for (let i = 0; i < (pine ? 2 : 1); i++) {
      const n = pine ? 14 : 10;
      const outline = [];
      const s = i ? 0.69 : 1;
      for (let j = 0; j < n; j++) {
        const a = (2 * Math.PI * j) / n;
        const r = s * (pine ? (j % 2 ? 1.94 : 3.85) : 3.3 + Math.sin(j * 8) * 0.46);
        outline.push([Math.cos(a) * r, Math.sin(a) * r]);
      }
      for (let j = 0; j < n; j++) {
        const [x, y] = outline[j];
        const tint = x + y > 2 ? 0 : x + y > -0.5 ? 1 : x + y > -3 ? 2 : 3;
        polygon(c, colors[tint], [-0.65 * s, -0.6 * s, x, y, ...outline[(j + 1) % n]]);
      }
      if (!pine) {
        polygon(c, colors[2], [-2.8, -1.1, -0.8, -2.4, 0.42, -0.75, -1.15, 0.42]);
        polygon(c, colors[3], [-1.95, -1.72, -0.8, -2.4, -0.54, -1.25]);
      }
    }
  });
}

function balloon(colors) {
  return surface(15, 15, (c) => {
    ellipse(c, '#25203144', 2.55, 3.28, 4.36, 3.84);
    ellipse(c, '#612f28', 0, 0, 4.28, 4.28);
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8;
      c.fillStyle = colors[i % 2];
      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, 4.15, a, a + Math.PI / 8 + 0.01);
      c.fill();
    }
    const shade = c.createRadialGradient(-1.6, -1.6, 0.12, -0.7, -0.4, 4.55);
    shade.addColorStop(0, '#fff0c083');
    shade.addColorStop(0.63, '#fff0cd00');
    shade.addColorStop(1, '#4721377e');
    ellipse(c, shade, 0, 0, 4.15, 4.15);
    ellipse(c, '#743738', 0, 0, 0.7, 0.7);
    ellipse(c, '#fe8c3b', 0, 0, 0.5, 0.5);
  });
}

function cargo(tint) {
  return surface(12, 18, (c) => {
    rect(c, '#17466370', -3.85, -6.55, 9.38, 15.08);
    rect(c, '#b3a285', -4.8, -7.5, 9.6, 15);
    rect(c, '#77685c', -4.5, -7.1, 9, 14.2);
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 2; j++) {
        const color = ['#ee6436', '#ffa539', '#337aab', '#227862'][(tint + i + 2 * j) % 4];
        const x = -4.23 + i * 2.88,
          y = -6.66 + j * 6.86;
        rect(c, '#233c5188', x + 0.31, y + 0.31, 2.7, 6.35);
        rect(c, color, x, y, 2.7, 6.35);
        rect(c, '#fff1c381', x, y, 0.15, 6.35);
        for (let r = 1; r < 14; r++) rect(c, '#19263e3e', x + 0.27, y + 0.42 * r, 2.22, 0.13);
        rect(c, '#fff0d6', x + 0.3, y + 0.2, 0.73, 0.47);
      }
    for (let i = 0; i < 4; i++) ellipse(c, '#273149', -4.85, -5.5 + i * 3.65, 0.43, 0.65);
  });
}

function boat() {
  return surface(9, 17, (c) => {
    polygon(c, '#1852716e', [-2.4, -3, 0.5, -6.8, 3.3, -4, 3.6, 5.6, 2.9, 7, -1.85, 7]);
    polygon(
      c,
      '#fff6df',
      [
        -2.6, -3.3, -1.5, -5.3, 0, -7.4, 1.5, -5.3, 2.6, -3.3, 2.8, 5.6, 1.8, 6.4, -1.8, 6.4, -2.8,
        5.6,
      ]
    );
    polygon(c, '#db8054', [-2.2, -3.2, 0, -6.5, 2.2, -3.2, 2.27, 5.6, -2.27, 5.6]);
    rect(c, '#263947', -2, -2.7, 4, 6);
    rect(c, '#72b0c1', -1.6, -2.43, 3.2, 1.6);
    rect(c, '#ffeed1', -1.85, -1.05, 3.7, 3.65);
    rect(c, '#eebd83', -1.25, -0.6, 2.5, 1.4);
    ellipse(c, '#39485d', 0, 1.4, 0.37, 0.37);
    for (const x of [-1.6, 0.8]) rect(c, '#21364a', x, 5.8, 0.8, 1.3);
  });
}

function pylon() {
  return surface(16, 16, (c) => {
    polygon(c, '#14132a9a', [-2, 1, -1, -1, 6, 2, 7, 5, 4, 7]);
    rect(c, '#282544', -2, -2, 4, 4);
    for (const a of [0, Math.PI / 2]) {
      c.save();
      c.rotate(a);
      for (const side of [-1, 1]) {
        rect(c, '#97a8c3', -5, side * 1.35, 10, 0.23);
        for (let n = 0; n < 5; n++) {
          const x = -5 + n * 2;
          polygon(c, '#6874a9', [
            x,
            side * 1.35,
            x + 0.18,
            side * 1.35,
            x + 2,
            -side * 1.35,
            x + 1.79,
            -side * 1.35,
          ]);
        }
        bloom(c, '#ff577d89', 5 * side, 0, 2);
        ellipse(c, '#ff8b79', 5 * side, 0, 0.4, 0.4);
      }
      c.restore();
    }
    rect(c, '#fa8877', -0.53, -0.53, 1.06, 1.06);
  });
}

function stand(rand, night) {
  return surface(10, 24, (c) => {
    rect(c, '#21213560', -3.1, -10, 8, 21.8);
    rect(c, '#16253a', -3.8, -10.9, 7.6, 21.8);
    const clothes = night
      ? ['#78d2c8', '#49487c', '#c16186', '#65446b', '#987eb6']
      : ['#ffc346', '#d14e27', '#efddd0', '#477491', '#725546'];
    for (let i = 0; i < 5; i++) {
      rect(c, '#7b818d', -3.5 + i * 0.86, -10.6, 0.57, 21.2);
      for (let j = 0; j < 34; j++) {
        if (rand() > 0.87 || j === 16 || j === 17) continue;
        const x = -3.3 + i * 0.86,
          y = -10.25 + j * 0.62;
        rect(c, clothes[Math.floor(rand() * clothes.length)], x - 0.23, y - 0.23, 0.48, 0.52);
        ellipse(c, '#262437', x - 0.09, y, 0.17, 0.22);
      }
    }
    for (const y of [-10.45, -5.22, 0, 5.22]) {
      rect(c, '#ffe9b7', 0.66, y, 2.93, 5.02);
      rect(c, '#ee5529', 1.18, y, 2.42, 5.02);
      rect(c, '#ffc540', 3.31, y, 0.3, 5.02);
      polygon(c, '#22273d44', [1.18, y, 3.61, y + 3.1, 3.61, y + 5.02, 1.18, y + 5.02]);
    }
    rect(c, '#25344c', -3.82, -10.8, 0.47, 21.6);
    for (let y = -10.7; y < 10.7; y += 3.54) rect(c, '#73e8ce', -3.87, y, 0.3, 1.73);
  });
}

function terrain(ctx, id, rand) {
  const colors = [
    ['#b2a25c', '#b6a45f', '#c3ac65', '#bdac6b', '#af9f59'],
    ['#318d9f', '#3499aa', '#42a5b5', '#48acb4', '#3d9dac'],
    ['#282d52', '#303658', '#32395e', '#34355c', '#392f53'],
  ][id];
  const sheet = document.createElement('canvas');
  sheet.width = sheet.height = 512;
  const c = sheet.getContext('2d');
  rect(c, colors[0], 0, 0, 512, 512);
  const pick = () => colors[Math.floor(rand() * colors.length)];
  for (let y = 0; y < 512; y += 128)
    for (let x = 0; x < 512; x += 128) {
      const u = x + 35 + rand() * 65,
        v = y + 35 + rand() * 65;
      for (const [a, b, j, k] of [
        [0, 0, 128, 0],
        [128, 0, 128, 128],
        [128, 128, 0, 128],
        [0, 128, 0, 0],
      ])
        polygon(c, pick(), [x + a, y + b, x + j, y + k, u, v]);
    }
  for (let i = 0; i < 220; i++) {
    const x = rand() * 512,
      y = rand() * 512;
    if (id === 1) {
      const n = 2 + rand() * 28;
      polygon(c, i % 3 ? '#97e4dc6b' : '#22658244', [
        x,
        y,
        x + n,
        y - 5,
        x + n + 6,
        y - 4,
        x + 4,
        y + 2,
      ]);
    } else {
      const color = id === 2 ? '#9685ce4c' : '#f1d0749e';
      rect(c, i % 3 ? color : '#6b5c5a50', x, y, 1 + rand() * 3, 1 + rand() * 3);
    }
  }
  const pattern = ctx.createPattern(sheet, 'repeat');
  pattern.setTransform(new DOMMatrix().scale(0.09));
  return pattern;
}

// Scatter props alongside the sampled track, then draw the road on top.
// Seeded placement avoids popping when changing camera or restarting practice.
export function scenery(ctx, road) {
  let seed = 381023 + road.id * 491;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const night = road.id === 2,
    port = road.id === 1;
  const floor = terrain(ctx, road.id, rand);
  const objects = [];
  function add(sprite, distance, offset, scale = 1, angle = 0) {
    const p = sample(road, distance, offset);
    objects.push({ ...p, sprite, angle, scale });
  }
  if (port) {
    const freighter = boat();
    const container = [0, 1, 2].map(cargo);
    const berths = [];
    function berth(sprite, d, x, scale, angle) {
      const p = sample(road, d, x);
      const radius = 9 * scale;
      if (berths.some((b) => (b.x - p.x) ** 2 + (b.z - p.z) ** 2 < (radius + b.radius) ** 2))
        return;
      if (
        road.points.some(
          (v, i) => i % 5 === 0 && (v.x - p.x) ** 2 + (v.z - p.z) ** 2 < (10 + radius) ** 2
        )
      )
        return;
      berths.push({ ...p, radius });
      add(sprite, d, x, scale, angle);
    }
    for (const side of [-1, 1]) {
      for (let d = 0; d < road.length; d += 23 + rand() * 6) {
        const p = sample(road, d);
        const sail = d < 61 || rand() > 0.51;
        berth(
          sail ? freighter : container[Math.floor(rand() * 3)],
          d,
          side * (d < 61 ? 26 : 19 + rand() * 7),
          0.76 + rand() * 0.28,
          p.yaw + (sail ? (rand() - 0.5) * 1.1 : 0)
        );
        if (rand() > 0.4) berth(container[0], d + 9, side * (41 + rand() * 5), 1, p.yaw + 0.1);
      }
    }
  } else {
    const colors = night
      ? [
          ['#181d40', '#28285c', '#415994', '#548cad'],
          ['#242041', '#492c5f', '#773d6f', '#bc597e'],
          ['#151c43', '#1d3d5a', '#28668b', '#478aa3'],
          ['#251c45', '#442e6f', '#705094', '#9a76b5'],
        ]
      : [
          ['#9b4126', '#ce6430', '#ed8933', '#ffc748'],
          ['#7a3534', '#af3832', '#d34928', '#fe7547'],
          ['#573a2b', '#bf762a', '#efae31', '#ffdf72'],
          ['#184249', '#215946', '#357962', '#63937a'],
        ];
    const trees = colors.map((row, i) => crown(row, i === 3 || night));
    for (const side of [-1, 1]) {
      for (let d = 0; d < road.length; d += 4 + rand() * 2.2) {
        for (let row = 0; row < 5; row++) {
          const distance = d + rand() * 6;
          const lateral = 14 + row * 8.15 + rand() * 6;
          if (rand() < 0.24 || ((distance < 66 || distance > road.length - 15) && lateral < 23))
            continue;
          add(
            trees[Math.floor(rand() * trees.length)],
            distance,
            side * lateral,
            0.67 + rand() * 0.82,
            rand() * 0.88
          );
        }
      }
    }
    const landmarks = night
      ? [pylon()]
      : [balloon(['#ee5b34', '#ffdf85']), balloon(['#23788c', '#fcdfbb'])];
    for (let n = 0; n < 12; n++) {
      const d = 9 + (road.length * n) / 12;
      add(
        landmarks[n % landmarks.length],
        d,
        (n % 2 ? 1 : -1) * (n < 1 ? 26 : 20 + rand() * 14),
        night ? 1 : 1.13,
        sample(road, d).yaw
      );
    }
  }
  const seats = stand(rand, night);
  for (const side of [-1, 1])
    for (const d of [2, 26, 50]) {
      add(seats, d, side * 15.25, 1, sample(road, d).yaw + (side === 1 ? 0 : Math.PI));
    }
  return function drawTerrain(c, cam) {
    const { x, z, radius } = cam;
    rect(c, floor, x - radius, z - radius, 2 * radius, 2 * radius);
    const bound = (radius + 16) ** 2;
    for (const item of objects) {
      if ((item.x - x) ** 2 + (item.z - z) ** 2 > bound) continue;
      c.save();
      c.translate(item.x, item.z);
      c.rotate(item.angle);
      c.scale(item.scale, item.scale);
      item.sprite(c);
      c.restore();
    }
  };
}
