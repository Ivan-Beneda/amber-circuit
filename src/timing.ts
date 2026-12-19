import { start, step, pilot, MAX_TICKS, type Racer, type Road } from './race.ts';
export type Reference = {
  distance: Float64Array;
  lateral: Float32Array;
  speed: Float32Array;
  keys: Uint8Array;
  entries: Racer[];
  finish: Racer;
};

/** A trace is local timing data. It never forms part of the proof of a race.
 * A practice entry is the *entire* state just after a real split crossing. */
export function trace(road: Road, inputs?: string): Reference {
  if (inputs !== undefined && (!/^[0-9a-f]+$/.test(inputs) || inputs.length > MAX_TICKS))
    throw Error('inputs');
  const count = inputs?.length ?? MAX_TICKS;
  const distance = new Float64Array(count + 1),
    lateral = new Float32Array(count + 1),
    speed = new Float32Array(count + 1),
    keys = new Uint8Array(count);
  const p = start(),
    entries = [structuredClone(p)];
  while (!p.end && p.tick < count) {
    const mask = inputs === undefined ? pilot(road, p) : parseInt(inputs[p.tick], 16);
    keys[p.tick] = mask;
    step(road, p, mask);
    distance[p.tick] = p.d;
    lateral[p.tick] = p.offset;
    speed[p.tick] = p.speed;
    if (!p.end && p.splits.length === entries.length) entries.push(structuredClone(p));
  }
  if (p.end !== 'finish' || (inputs !== undefined && p.tick !== inputs.length))
    throw Error('unfinished trace');
  return { distance, lateral, speed, keys, entries, finish: p };
}

/** First reference tick at the same distance. The binary search handles
 * stopped cars and several consecutive ticks at an identical position. */
export function crossing(ref: Reference, d: number) {
  let lo = 0,
    hi = ref.finish.tick;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (ref.distance[mid] < d) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export function sector(ref: Reference, index: number) {
  const entry = ref.entries[index];
  if (!Number.isInteger(index) || !entry) throw Error('sector');
  const exit = ref.finish.splits[index];
  return { entry: structuredClone(entry), ticks: exit - entry.tick, end: ref.distance[exit] };
}

export function delta(ref: Reference, p: Racer) {
  return p.tick - crossing(ref, p.d);
}

export function gap(ticks: number) {
  return (ticks < 0 ? '−' : ticks > 0 ? '+' : '±') + (Math.abs(ticks) / 60).toFixed(2);
}

export function splitTime(p: Racer, index: number) {
  return p.splits[index] - (p.splits[index - 1] ?? 0);
}

export type Cue = 'brake' | 'lift' | 'gas';
/** Sample at equal distance, grouping 2 m of inputs into a single symbol
 * so rapid digital throttle changes do not become flickering road marks. */
export function traceMarkers(ref: Reference, index: number) {
  const { entry, end } = sector(ref, index);
  const points: { d: number; offset: number; cue: Cue }[] = [];
  for (let d = entry.d + 1.5; d < end - 1.5; d += 3.5) {
    const tick = crossing(ref, d),
      last = crossing(ref, d + 2);
    let gas = 0,
      brake = 0;
    for (let i = tick; i < last; i++) {
      if (ref.keys[i] & 2) brake++;
      else if (ref.keys[i] & 1) gas++;
    }
    const cue = brake ? 'brake' : gas > (last - tick) / 2 ? 'gas' : 'lift';
    points.push({ d, offset: ref.lateral[tick], cue });
  }
  return points;
}
