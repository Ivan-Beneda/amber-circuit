import { pads, sample, turboSide } from './race.ts';
import { garage, polygon, rect, scenery } from './overhead-art.js';

// Calculate yaw from a chord, not the car's steering or a wrapped angle.
// The road remains readable when the player skids and crosses the lap seam.
export function chase(road, player, w, h, steady, grid) {
  const centre = sample(road, player.d, player.offset * 0.73);
  const a = sample(road, player.d - 5),
    b = sample(road, player.d + 10);
  const yaw = Math.atan2(b.x - a.x, a.z - b.z);
  const tilt = grid ? 0.22 : steady ? 0 : player.impact * 0.002 * Math.sin(player.tick * 1.17);
  const depth = grid ? 39 : steady ? 51 : 44 + player.speed * 0.23 + (player.boost ? 2 : 0);
  const scale = Math.min(w / 27, h / depth);
  return {
    x: centre.x,
    z: centre.z,
    yaw: yaw + tilt,
    left: w * (grid && w > 680 ? 0.61 : 0.5),
    top: h * (grid ? 0.64 : 0.63),
    scale,
    radius: Math.hypot(w * 0.65, h * 0.68) / scale + 2,
  };
}

export function boostGates(road) {
  return pads.map((fraction, index) => ({
    d: fraction * road.length,
    offset: turboSide(road.id, index),
  }));
}

function place(c, point, draw) {
  c.save();
  c.translate(point.x, point.z);
  c.rotate(point.yaw);
  draw();
  c.restore();
}

function arrow(c, color, x, y, w, h) {
  polygon(c, color, [x - w, y + h, x, y - h, x + w, y + h, x + w, y, x, y - 2 * h, x - w, y]);
}

function startingLine(c) {
  rect(c, '#222434', -6.5, -1, 13, 2);
  for (let n = 0; n < 20; n++)
    for (let j = 0; j < 3; j++) {
      if ((n + j) % 2 === 0) rect(c, '#fff6dc', -6.5 + 0.65 * n, -0.975 + 0.65 * j, 0.65, 0.65);
    }
  for (const s of [-1, 1]) {
    rect(c, '#1c2034', s * 8.15 - 0.84, -1.03, 1.68, 2.06);
    rect(c, '#ff5532', s * 8.15 - 0.51, -0.89, 1.02, 1.78);
    for (const n of [-1, 0, 1]) rect(c, '#fff3ae', s * 8.15 - 0.35, 0.45 * n - 0.09, 0.7, 0.18);
  }
}

function timingLine(c, index) {
  for (const side of [-1, 1]) {
    rect(c, '#82e1cb', side > 0 ? 1.6 : -6.2, -0.12, 4.6, 0.24);
    rect(c, '#131929', side * 8.15 - 1, -1.09, 2, 2.18);
    for (let i = 0; i < index + 1; i++)
      rect(c, '#97ffea', side * 8.15 - 0.65, -0.87 + 0.67 * i, 1.3, 0.32);
  }
}

function turbo(c, road, gate) {
  const at = (d, x) => {
    const point = sample(road, gate.d + d, gate.offset + x);
    return [point.x, point.z];
  };
  // Pad centres and lane widths follow the trigger in race.ts, even on bends.
  for (let i = -5.5; i < 5.5; i++) {
    polygon(c, '#bd531f', [...at(i, -2.1), ...at(i, 2.1), ...at(i + 1, 2.1), ...at(i + 1, -2.1)]);
  }
  for (let i = -4; i <= 4; i += 2) {
    place(c, sample(road, gate.d + i, gate.offset), () => arrow(c, '#ffe646', 0, 0, 2, 0.77));
  }
}

function cue(c, kind) {
  if (kind === 'brake') {
    for (const z of [-0.54, 0.18]) rect(c, '#ff7445', -0.82, z, 1.64, 0.36);
  } else if (kind === 'lift') {
    polygon(c, '#ffdf8c', [-0.56, 0, 0, -0.8, 0.56, 0, 0, 0.8]);
  } else arrow(c, '#4ff2d4', 0, 0.22, 0.71, 0.56);
}

function route(road) {
  const night = road.id === 2,
    port = road.id === 1;
  const path = new Path2D(),
    markers = [],
    posts = [],
    slots = [];
  road.points.forEach((point, i) => {
    if (!i) path.moveTo(point.x, point.z);
    else path.lineTo(point.x, point.z);
  });
  path.closePath();
  const gate = sample(road, 20),
    cuts = [1, 2].map((n) => sample(road, (road.length * n) / 3));
  const boosts = boostGates(road);
  for (let d = 0; d < road.length; d += 6) {
    const p = sample(road, d);
    if (Math.abs(p.k) > 0.014) {
      const direction = Math.sign(p.k);
      markers.push({ ...sample(road, d, -9.6 * direction), direction });
    }
  }
  for (let i = 0; i * 15 < road.length; i++)
    for (const side of [-1, 1]) {
      posts.push({ ...sample(road, i * 15, side * 9.39), side });
    }
  for (let i = 0; i < 6; i++) slots.push(sample(road, 9 - 3 * i, i % 2 ? -3.4 : 3.4));
  return function drawRoad(c, cam) {
    const visible = (o) => (o.x - cam.x) ** 2 + (o.z - cam.z) ** 2 < (cam.radius + 12) ** 2;
    c.lineJoin = 'round';
    function stroke(width, color, dash = []) {
      c.setLineDash(dash);
      c.lineWidth = width;
      c.strokeStyle = color;
      c.stroke(path);
    }
    stroke(20.3, port ? '#184360' : '#1c1b2c80');
    stroke(19.72, night ? '#825775' : '#253450');
    stroke(19.6, night ? '#ffa952' : '#ffedd2', [9.5, 9.5]);
    stroke(18.64, night ? '#46405b' : port ? '#92a2a3' : '#ab9283');
    stroke(18.03, night ? '#3b3951' : port ? '#83939a' : '#958277');
    stroke(14.86, '#292b3d');
    stroke(14.53, night ? '#ef4e70' : '#f1442e');
    stroke(14.48, '#fff3d4', [2.97, 2.97]);
    stroke(13.04, '#272537');
    stroke(12.74, '#fff5dc');
    stroke(12.35, night ? '#292b42' : port ? '#495968' : '#504f58');
    stroke(10.08, '#1114240f');
    stroke(8.76, '#ffffff08');
    stroke(6.83, '#11152f0b');
    stroke(5.42, '#ffffff07');
    stroke(0.15, night ? '#dbac6a' : '#f4d28e', [4.48, 4.48]);
    c.setLineDash([]);
    for (const s of slots)
      if (visible(s))
        place(c, s, () => {
          rect(c, '#fff2d7a1', -1.42, -2.53, 2.84, 0.12);
          for (const x of [-1.42, 1.3]) rect(c, '#fff2d7a1', x, -2.53, 0.12, 0.87);
        });
    if (visible(gate)) place(c, gate, () => startingLine(c));
    cuts.forEach((cut, i) => {
      if (visible(cut)) place(c, cut, () => timingLine(c, i + 1));
    });
    for (const boost of boosts) if (visible(sample(road, boost.d))) turbo(c, road, boost);
    for (const obj of posts)
      if (visible(obj))
        place(c, obj, () => {
          rect(c, '#191b30', -0.38, -0.38, 0.76, 0.76);
          if (night) {
            const g = c.createRadialGradient(0, 0, 0.04, 0, 0, 3.8);
            const hue = obj.side < 0 ? '#ffbf57' : '#ff6377';
            g.addColorStop(0, hue + '9b');
            g.addColorStop(1, hue + '00');
            rect(c, g, -3.8, -3.8, 7.6, 7.6);
          }
          rect(c, obj.side < 0 ? '#ffc837' : '#ff623f', -0.24, -0.24, 0.48, 0.48);
        });
    for (const obj of markers)
      if (visible(obj))
        place(c, obj, () => {
          rect(c, '#141829', -0.83, -1.21, 1.66, 2.42);
          c.rotate((obj.direction * Math.PI) / 2);
          arrow(c, '#ffbe3c', 0, 0.22, 0.84, 0.38);
        });
  };
}

export function overhead(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const drawVehicle = garage();
  let road,
    drawTerrain,
    drawRoad,
    w,
    h,
    ratio,
    line = [];
  function resize() {
    w = Math.max(2, canvas.clientWidth);
    h = Math.max(2, canvas.clientHeight);
    ratio = Math.min(1.65, devicePixelRatio || 1, Math.sqrt(1760000 / (w * h)));
    const width = Math.round(w * ratio),
      height = Math.round(h * ratio);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
  }
  function build(next) {
    road = next;
    drawTerrain = scenery(ctx, road);
    drawRoad = route(road);
  }
  function showLine(points) {
    line = points.map(({ d, offset, cue }) => ({ ...sample(road, d, offset), cue }));
  }
  function render(racers, steady, braking, mode) {
    const p = racers[0];
    const cam = chase(road, p, w, h, steady, mode === 'idle');
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.translate(cam.left, cam.top);
    ctx.scale(cam.scale, cam.scale);
    ctx.rotate(-cam.yaw);
    ctx.translate(-cam.x, -cam.z);
    drawTerrain(ctx, cam);
    drawRoad(ctx, cam);
    const nearby = (o) => (o.x - cam.x) ** 2 + (o.z - cam.z) ** 2 < (cam.radius + 6) ** 2;
    for (const marker of line) if (nearby(marker)) place(ctx, marker, () => cue(ctx, marker.cue));
    for (const index of [1, 2, 3, 0]) {
      const racer = racers[index];
      if (!racer) continue;
      if (index === 3 && Math.abs(p.d - racer.d) < 1.9 && Math.abs(p.offset - racer.offset) < 1.26)
        continue;
      const pos = sample(road, racer.d, racer.offset);
      if (!nearby(pos)) continue;
      pos.yaw += racer.slip;
      place(ctx, pos, () => drawVehicle(ctx, index, racer, braking, road.id === 2, steady));
    }
  }
  resize();
  return {
    build,
    showLine,
    render,
    resize,
    dispose() {
      canvas.width = 1;
      canvas.height = 1;
    },
  };
}
