import { $, sk, t, read, store, toast, listenKeys, ready, download } from './ui.js';
import {
  makeRoad,
  start,
  step,
  pilot,
  sample,
  courses,
  DT,
  LAPS,
  replay,
  clock,
  pads,
  turboSide,
} from './race.ts';
import { circuit } from './scene.js';
import './style.css';

$('#app').innerHTML = `
<header class="row"><i aria-hidden="true"></i><h1>AMBER <b>CIRCUIT</b></h1>
 <select id="track" class="push" aria-label="${t('Trať', 'Course')}">${courses.map((c, i) => '<option value="' + i + '">0' + (i + 1) + ' · ' + t(...c.name) + '</option>').join('')}</select>
 <button id="sound" aria-pressed="false">${t('Zvuk', 'Audio')}</button>
</header>
<section class="game">
 <canvas id="view" aria-label="${t('Pohľad na pretekársku trať', 'Race track view')}"></canvas>
 <div class="chrono"><small id="lap"></small><strong id="clock"></strong><small id="delta"></small></div>
 <canvas id="map" width="360" height="320" aria-label="${t('Mapa trate', 'Track map')}"></canvas>
 <div id="signal"></div>
 <div class="dial"><em id="speed">000</em> <small>KM/H</small><span><b id="meter"></b></span></div>
 <output id="event"></output>
 <div id="finish" hidden>
 <small id="label"></small><h2 id="time"></h2><p id="stat"></p>
 <div id="splits" class="row"></div>
 <p id="verification" role="status"></p><button class="primary" id="again">${t('Ďalšia jazda', 'Drive again')} ↗</button>
 </div>
 <div class="progress"><div></div></div>
</section>
<div class="drive row"><button id="go" class="primary">▶ ${t('Štart', 'Race')}</button><button id="demo">${t('Ukážková jazda', 'Demo drive')}</button>
<button id="pause" hidden></button><button id="reset" hidden>↺ ${t('Odznova', 'Restart')}</button>
<small class="push" id="best"></small></div>
<section class="touch"><button data-key="left" aria-label="${t('Vľavo', 'Left')}">◀</button><button data-key="right" aria-label="${t('Vpravo', 'Right')}">▶</button>
<button data-key="brake">${t('Brzda', 'Brake')}</button><button data-key="gas">${t('Plyn', 'Gas')}</button></section>
<footer><span id="distance"></span>
<span class="keys">${t('Šípky alebo WASD · P pauza · R reštart', 'Arrows or WASD · P pause · R restart')}</span>
<p>${t('Drž plyn, pred zákrutou pribrzdi. Žlté šípky zrýchľujú. Súperi slúžia ako vodiace autá a môžeš nimi prejsť.', 'Hold the throttle and brake before bends. Yellow chevrons add speed. The pacer cars are non-contact.')}</p>
<div class="row"><button id="import">${t('Načítať záznam', 'Load ghost')}</button><button id="save" disabled>${t('Stiahnuť jazdu', 'Export run')}</button>
<input type="file" id="file" hidden accept=".json,application/json"><span id="personal"></span></div>
</footer>`;
const view = circuit($('#view'));
const keys = listenKeys({
  KeyW: 'gas',
  ArrowUp: 'gas',
  KeyS: 'brake',
  ArrowDown: 'brake',
  KeyD: 'right',
  ArrowRight: 'right',
  KeyA: 'left',
  ArrowLeft: 'left',
});
let r,
  player,
  others,
  record,
  ghost,
  ghostRun,
  attempt,
  mode = 'idle',
  auto = false,
  sequence = 0,
  stamp = 0,
  acc = 0,
  prev = 0,
  shown = true;
const audio = { enabled: false };
function sound(on) {
  if (on && !audio.ctx) {
    try {
      const ctx = new AudioContext(),
        o = ctx.createOscillator(),
        amp = ctx.createGain(),
        low = ctx.createBiquadFilter();
      o.type = 'sawtooth';
      low.frequency.value = 400;
      amp.gain.value = 0;
      o.connect(low).connect(amp).connect(ctx.destination);
      o.start();
      Object.assign(audio, { ctx, o, amp, low });
    } catch {
      toast(t('Zvuk sa nepodarilo spustiť', 'Audio unavailable'));
      return;
    }
  }
  audio.enabled = on;
  audio.ctx?.resume();
  $('#sound').setAttribute('aria-pressed', String(on));
  motor();
}
function motor() {
  if (!audio.ctx) return;
  const time = audio.ctx.currentTime,
    v = player.speed;
  audio.o.frequency.setTargetAtTime(38 + v * 1.35 + (v % 12) * 3.1, time, 0.07);
  audio.low.frequency.setTargetAtTime(230 + v * 6, time, 0.05);
  audio.amp.gain.setTargetAtTime(audio.enabled && mode === 'run' ? 0.035 : 0, time, 0.07);
}
$('#sound').onclick = () => sound(!audio.enabled);
const bestKey = () => 'amber.1.' + r.id;
function personal() {
  const data = read(bestKey(), null);
  if (data?.track === r.id) {
    try {
      return { inputs: data.inputs, result: replay(r.id, data.inputs) };
    } catch {}
  }
  return null;
}
function selectTrack(id, external) {
  if (!r || id !== r.id) {
    r = makeRoad(id);
    view.build(r);
    $('#track').value = id;
    mapLayout();
  }
  record = personal();
  ghostRun = external || record;
  $('#distance').textContent = Math.round(r.length) + ' m × 2';
  $('#best').textContent =
    t('Rekord', 'Personal best') + '  ' + (record ? clock(record.result.tick) : '—');
  $('#personal').textContent = ghostRun
    ? (external ? t('Načítaná stopa', 'Imported ghost') : t('Vlastná stopa', 'Best ghost')) +
      ' · ' +
      clock(ghostRun.result.tick)
    : t('Stopu získaš po prvej jazde.', 'Finish a run to set a ghost.');
  restart(false, false);
}
function restart(run = true, demo = false) {
  sequence++;
  auto = demo;
  player = start();
  others = [start(-3.4), start(3.4)];
  others[0].d = 6.2;
  others[1].d = 9;
  ghost = ghostRun && !auto ? start() : null;
  attempt = '';
  stamp = 0;
  acc = 0;
  mode = run ? 'run' : 'idle';
  $('#finish').hidden = true;
  $('#save').disabled = true;
  $('#event').textContent = '';
  $('#delta').textContent = '';
  ui();
  paint();
}
function ui() {
  const active = mode === 'run' || mode === 'pause';
  $('#go').hidden = active;
  $('#demo').hidden = active;
  $('#pause').hidden = !active;
  $('#reset').hidden = !active;
  $('#pause').textContent =
    mode === 'pause' ? '▶ ' + t('Pokračovať', 'Resume') : 'Ⅱ ' + t('Pauza', 'Pause');
  $('#signal').textContent =
    mode === 'pause'
      ? t('PAUZA', 'PAUSED')
      : mode === 'run' && auto
        ? t('UKÁŽKOVÁ JAZDA', 'DEMO DRIVE')
        : '';
  $('#import').disabled = active;
  $('#track').disabled = active && !auto && mode !== 'pause';
  if (auto && active) {
    $('#go').hidden = false;
    $('#go').textContent = '▶ ' + t('Jazdiť', 'Drive');
  } else $('#go').textContent = '▶ ' + t('Štart', 'Race');
  $('#app').dataset.state = mode;
  motor();
}
function pause() {
  if (mode === 'run' || mode === 'pause') {
    mode = mode === 'run' ? 'pause' : 'run';
    ui();
    acc = 0;
    prev = performance.now();
  }
}
$('#track').onchange = (e) => selectTrack(+e.target.value);
$('#go').onclick = $('#again').onclick = () => restart();
$('#demo').onclick = () => restart(true, true);
$('#pause').onclick = pause;
$('#reset').onclick = () => restart();
addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.altKey || e.metaKey || e.target.tagName === 'SELECT') return;
  if (e.code === 'KeyP' || e.code === 'Escape') pause();
  if (e.code === 'KeyR') restart();
  if ((e.code === 'KeyW' || e.code === 'ArrowUp') && mode === 'idle') restart();
});
addEventListener('blur', () => {
  if (mode === 'run') pause();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && mode === 'run') pause();
});
$('#import').onclick = () => $('#file').click();
$('#file').onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    if (file.size > 32768) throw Error();
    const { track, inputs } = JSON.parse(await file.text());
    const result = replay(track, inputs);
    selectTrack(track, { inputs, result });
    toast(t('Stopa je pripravená', 'Ghost loaded'));
  } catch {
    toast(t('Neplatný záznam jazdy', 'Invalid recording'));
  }
};
$('#save').onclick = () =>
  download(
    'amber-' + (r.id + 1) + '.json',
    JSON.stringify({ track: r.id, inputs: attempt }),
    'application/json'
  );
async function finish() {
  mode = 'finish';
  ui();
  const done = player.end === 'finish',
    s = sequence;
  $('#finish').hidden = false;
  $('#save').disabled = !done;
  $('#label').textContent = !done
    ? t('Čas vypršal', 'Time up')
    : auto
      ? t('Ukážková jazda', 'Demo drive')
      : t('Cieľ', 'Finish');
  $('#time').textContent = clock(player.tick);
  $('#stat').textContent =
    t('Nárazy', 'Impacts') +
    ' ' +
    player.bumps +
    '   ·   ' +
    t('Priemer', 'Average') +
    ' ' +
    Math.round((player.d / (player.tick * DT)) * 3.6) +
    ' km/h';
  $('#splits').innerHTML = player.splits
    .map((v, i) => '<span>S' + (i + 1) + ' ' + clock(v - (player.splits[i - 1] || 0)) + '</span>')
    .join('');
  const result = $('#verification');
  result.textContent = '';
  if (!done || auto) return;
  if (!record || player.tick < record.result.tick) {
    const saved = store(bestKey(), { track: r.id, inputs: attempt });
    record = ghostRun = { inputs: attempt, result: player };
    $('#best').textContent = t('Rekord', 'Personal best') + '  ' + clock(player.tick);
    $('#personal').textContent = t('Vlastná stopa', 'Best ghost') + ' · ' + clock(player.tick);
    $('#label').textContent = t('Nový rekord', 'Personal best');
    if (!saved) toast(t('Rekord platí len v tomto okne', 'Best run kept for this tab only'));
  }
  result.textContent = t('Kontrolujem záznam…', 'Checking replay…');
  try {
    const res = await fetch(location.pathname.startsWith('/play/') ? '/api/amber' : '/api/lab', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ track: r.id, inputs: attempt }),
      signal: AbortSignal.timeout(6000),
    });
    const data = await res.json();
    if (s !== sequence) return;
    if (
      !res.ok ||
      data.tick !== player.tick ||
      data.bumps !== player.bumps ||
      JSON.stringify(data.splits) !== JSON.stringify(player.splits)
    )
      throw Error();
    result.textContent = t('Server potvrdil čas aj prejazdy', 'Server matched time and sectors');
  } catch {
    if (s === sequence) result.textContent = t('Iba lokálny záznam', 'Local recording only');
  }
}
function tick() {
  const input = auto
    ? pilot(r, player)
    : +keys('gas') + 2 * keys('brake') + 4 * keys('left') + 8 * keys('right');
  attempt += input.toString(16);
  const count = player.splits.length;
  step(r, player, input);
  step(r, others[0], pilot(r, others[0], -3.4, 0.85));
  step(r, others[1], pilot(r, others[1], 3.4, 0.91));
  if (ghost && !ghost.end) step(r, ghost, parseInt(ghostRun.inputs[ghost.tick], 16));
  if (player.splits.length > count) {
    const delta = player.tick - (ghostRun?.result.splits[count] ?? player.tick);
    $('#delta').textContent =
      'S' +
      (count + 1) +
      ' ' +
      (ghostRun && !auto
        ? (delta >= 0 ? '+' : '−') + (Math.abs(delta) / 60).toFixed(2)
        : clock(player.tick));
    stamp = player.tick;
  }
  if (player.end) finish();
}
const mini = $('#map').getContext('2d');
let path, coord;
function mapLayout() {
  const xs = r.points.map((p) => p.x),
    zs = r.points.map((p) => p.z),
    l = Math.min(...xs),
    u = Math.min(...zs),
    w = Math.max(...xs) - l,
    h = Math.max(...zs) - u,
    k = Math.min(300 / w, 264 / h);
  coord = (p) => [180 + (p.x - l - w * 0.5) * k, 160 + (p.z - u - h * 0.5) * k];
  path = new Path2D();
  r.points.forEach((v, i) => {
    if (!i) path.moveTo(...coord(v));
    else if (i % 4 === 0) path.lineTo(...coord(v));
  });
  path.closePath();
}
function map() {
  mini.clearRect(0, 0, 360, 320);
  mini.lineJoin = 'round';
  for (const [color, width] of [
    ['#172337b8', 22],
    ['#fffcec', 8],
  ]) {
    mini.strokeStyle = color;
    mini.lineWidth = width;
    mini.stroke(path);
  }
  function marker(x, y, radius, hue) {
    mini.beginPath();
    mini.arc(x, y, radius, 0, 2 * Math.PI);
    mini.fillStyle = hue;
    mini.fill();
    mini.lineWidth = 4;
    mini.strokeStyle = '#192532';
    mini.stroke();
  }
  pads.forEach((at) => marker(...coord(sample(r, at * r.length)), 8, '#ffe139'));
  [...others, player].forEach((p, i) =>
    marker(...coord(sample(r, p.d)), i === 2 ? 14 : 9, ['#ffb448', '#42adff', '#ff4327'][i])
  );
}
function paint() {
  view.render([player, ...others, ghost]);
  map();
  motor();
  $('#clock').textContent = clock(player.tick);
  $('#lap').textContent =
    t('Kolo', 'Lap') + ' ' + Math.min(2, Math.floor(player.d / r.length) + 1) + ' / ' + LAPS;
  $('#speed').textContent = String(Math.round(player.speed * 3.6)).padStart(3, '0');
  $('#meter').style.width = (player.speed / 62) * 100 + '%';
  $('.progress div').style.width = (player.d / (r.length * LAPS)) * 100 + '%';
  if (stamp && player.tick - stamp > 180) $('#delta').textContent = '';
  const ahead = pads
    .map((v, i) => [
      (v * r.length - (player.d % r.length) + r.length) % r.length,
      turboSide(r.id, i),
    ])
    .find(([d]) => d < 64);
  $('#event').textContent =
    mode !== 'run'
      ? ''
      : player.impact
        ? t('BARIÉRA', 'BARRIER')
        : player.boost
          ? 'TURBO'
          : ahead
            ? ahead[1] < 0
              ? '◀ TURBO'
              : 'TURBO ▶'
            : '';
}
function loop(time) {
  const elapsed = Math.max(0, Math.min(0.2, (time - prev) / 1000));
  prev = time;
  if (shown && mode !== 'run' && mode === 'idle' && keys('gas')) restart();
  if (shown && mode === 'run') {
    acc += elapsed;
    while (acc >= DT && mode === 'run') {
      tick();
      acc -= DT;
    }
    paint();
  }
  requestAnimationFrame(loop);
}
selectTrack(0);
new ResizeObserver(() => {
  view.resize();
  paint();
}).observe($('#view'));
new IntersectionObserver(([entry]) => {
  shown = entry.isIntersecting;
  if (!shown && mode === 'run') pause();
}).observe($('#view'));
ready();
requestAnimationFrame(loop);
