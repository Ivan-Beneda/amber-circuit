/** A closed horizontal ribbon. Distances are metres, velocities are m/s. */
type Point = [number, number];
export type Sample = { x: number; z: number; yaw: number; k: number };
export type Road = { points: Sample[]; length: number; spacing: number; id: number };
export const courses = [
  {
    name: ['Jantárové údolie', 'Amber Valley'],
    points: [
      [0, 0],
      [0, -92],
      [28, -148],
      [125, -169],
      [190, -135],
      [213, -43],
      [168, 47],
      [171, 113],
      [131, 164],
      [53, 158],
      [4, 101],
    ],
  },
  {
    name: ['Soľný prístav', 'Salt Harbour'],
    points: [
      [0, 0],
      [0, -100],
      [44, -164],
      [158, -171],
      [201, -141],
      [214, -76],
      [150, -28],
      [134, 17],
      [203, 61],
      [224, 112],
      [184, 171],
      [90, 200],
      [15, 148],
    ],
  },
  {
    name: ['Nočný priesmyk', 'Night Pass'],
    points: [
      [0, 0],
      [0, -122],
      [43, -174],
      [113, -149],
      [141, -86],
      [214, -100],
      [244, -154],
      [305, -138],
      [322, -44],
      [260, 11],
      [190, 53],
      [166, 147],
      [89, 182],
      [14, 146],
    ],
  },
] as const;
export const DT = 1 / 60,
  LAPS = 2,
  MAX_TICKS = 16200;
export const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const angle = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));
const mix = (a: number, b: number, q: number) => a + (b - a) * q;
function curve(a: number, b: number, c: number, d: number, t: number) {
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
}
export function makeRoad(id: number): Road {
  if (!Number.isInteger(id) || !courses[id]) throw Error('track');
  const controls = courses[id].points as readonly (readonly number[])[];
  const n = controls.length,
    raw: Point[] = [],
    distance: number[] = [];
  for (let i = 0; i < n; i++)
    for (let j = 0; j < 90; j++) {
      const component = (k: number) =>
        curve(
          controls[(i + n - 1) % n][k],
          controls[i][k],
          controls[(i + 1) % n][k],
          controls[(i + 2) % n][k],
          j / 90
        );
      raw.push([component(0), component(1)]);
    }
  raw.push(raw[0]);
  distance.push(0);
  for (let i = 1; i < raw.length; i++)
    distance[i] =
      distance[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]);
  const length = distance.at(-1)!,
    count = Math.ceil(length / 0.9),
    spacing = length / count,
    points: Sample[] = [];
  let pos = 0;
  for (let i = 0; i < count; i++) {
    const d = i * spacing;
    while (distance[pos + 1] < d) pos++;
    const t = (d - distance[pos]) / (distance[pos + 1] - distance[pos]);
    const [x, z] = [0, 1].map((k) => mix(raw[pos][k], raw[pos + 1][k], t));
    points.push({ x, z, yaw: 0, k: 0 });
  }
  const at = (i: number) => points[(i + count) % count];
  for (let i = 0; i < count; i++)
    points[i].yaw = Math.atan2(at(i + 1).x - at(i - 1).x, at(i - 1).z - at(i + 1).z);
  for (let i = 0; i < count; i++)
    points[i].k = angle(at(i + 3).yaw - at(i - 3).yaw) / (spacing * 6);
  return { id, length, spacing, points };
}
export function sample(road: Road, d: number, lat = 0): Sample {
  const pos = (((d % road.length) + road.length) % road.length) / road.spacing,
    n = Math.floor(pos),
    q = pos - n;
  const a = road.points[n % road.points.length],
    b = road.points[(n + 1) % road.points.length];
  const yaw = a.yaw + angle(b.yaw - a.yaw) * q;
  return {
    x: mix(a.x, b.x, q) + lat * Math.cos(yaw),
    z: mix(a.z, b.z, q) + lat * Math.sin(yaw),
    yaw,
    k: mix(a.k, b.k, q),
  };
}
export type Racer = {
  d: number;
  offset: number;
  speed: number;
  steer: number;
  slip: number;
  tick: number;
  splits: number[];
  boost: number;
  wheels: number;
  impact: number;
  end: null | 'finish' | 'time';
  bumps: number;
};
export function start(lane = 0): Racer {
  return {
    d: 0,
    offset: lane,
    speed: 0,
    steer: 0,
    slip: 0,
    tick: 0,
    splits: [],
    boost: 0,
    wheels: 0,
    impact: 0,
    end: null,
    bumps: 0,
  };
}
export const pads = [0.145, 0.435, 0.785];
export function turboSide(id: number, index: number) {
  return ((id + index) % 2 === 0 ? -1 : 1) * 2.65;
}
export function boosted(r: Road, p: Racer) {
  const d = p.d % r.length;
  return pads.some(
    (pct, i) => Math.abs(d - pct * r.length) < 5.5 && Math.abs(p.offset - turboSide(r.id, i)) < 2.1
  );
}
/** Bits are throttle, brake, left, right. The bounded shoulder restores a forward heading after contact. */
export function step(r: Road, p: Racer, keys: number) {
  if (p.end) return;
  const direction = (keys & 8 ? 1 : 0) - (keys & 4 ? 1 : 0),
    brake = !!(keys & 2),
    gas = !!(keys & 1) && !brake;
  const c = sample(r, p.d),
    rough = Math.abs(p.offset) > 6.15;
  if (boosted(r, p)) p.boost = 55;
  p.impact = Math.max(0, p.impact - 1);
  p.boost = Math.max(0, p.boost - 1);
  p.steer += (direction - p.steer) * (direction ? 0.136 : 0.215);
  const accel =
    (gas ? 11.8 : 0) -
    (brake ? 22 : 0) +
    (p.boost ? 8 : 0) -
    (rough ? 4.8 + 0.018 * p.speed * p.speed : 0.8 + 0.0039 * p.speed * p.speed);
  p.speed = clamp(p.speed + accel * DT, 0, p.boost ? 62 : 56);
  const yawRate = p.steer * Math.min(1.68, p.speed * 0.14) * (rough ? 0.8 : 1);
  const distance = (p.speed * Math.cos(p.slip) * DT) / clamp(1 - c.k * p.offset, 0.6, 1.4);
  p.slip = clamp(p.slip + yawRate * DT - c.k * distance, -1.15, 1.15);
  p.slip *= 1 - (direction ? 0.012 : 0.031);
  p.offset += Math.sin(p.slip) * p.speed * DT;
  if (Math.abs(p.offset) > 8.15) {
    const side = Math.sign(p.offset);
    p.offset = side * 8.15;
    p.slip = -side * 0.19;
    p.steer = 0;
    if (!p.impact) {
      p.speed *= 0.68;
      p.bumps++;
    }
    p.impact = 16;
  }
  p.d += distance;
  p.tick++;
  p.wheels += p.speed * DT;
  if (p.d / r.length >= (p.splits.length + 1) / 3) p.splits.push(p.tick);
  if (p.d >= r.length * LAPS) {
    p.end = 'finish';
    p.d = r.length * LAPS;
  } else if (p.tick >= MAX_TICKS) p.end = 'time';
}
export function pilot(r: Road, p: Racer, lane = 0, pace = 1) {
  const base = sample(r, p.d),
    look = sample(r, p.d + Math.max(3, p.speed * 0.155));
  const target = lane + (Math.abs(lane) < 0.1 ? clamp(look.k * 54, -1, 1) : 0);
  let max = 51 * pace;
  for (let ahead = 0; ahead < 104; ahead += 7) {
    const k = Math.abs(sample(r, p.d + ahead).k);
    const limit = Math.min(Math.sqrt(27 / Math.max(0.0001, k)), 1.36 / Math.max(0.0001, k));
    max = Math.min(max, Math.sqrt((limit * pace) ** 2 + 31 * ahead));
  }
  const error = (target - p.offset) * 0.075 - p.slip;
  const steer = error * 7.7 + (0.38 * base.k + 0.62 * look.k) * p.speed;
  return (
    (p.speed > max + 1 ? 2 : p.speed < max ? 1 : 0) | (steer > 0.42 ? 8 : steer < -0.42 ? 4 : 0)
  );
}
export function replay(track: number, inputs: string) {
  if (typeof inputs !== 'string' || inputs.length > MAX_TICKS || !/^[a-f0-9]+$/.test(inputs))
    throw Error('invalid recording');
  const r = makeRoad(track),
    p = start();
  for (const key of inputs) {
    if (p.end) throw Error('trailing inputs');
    step(r, p, parseInt(key, 16));
  }
  if (p.end !== 'finish') throw Error('incomplete');
  return p;
}
export function clock(tick: number) {
  const units = Math.floor((tick * 100) / 60);
  return (
    Math.floor(units / 6000) +
    ':' +
    String(Math.floor(units / 100) % 60).padStart(2, '0') +
    '.' +
    String(units % 100).padStart(2, '0')
  );
}
