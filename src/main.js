import { $, sk, t, read, store, toast, ready, download } from './ui.js';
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
import { controls } from './controls.js';
import './style.css';

$('#app').innerHTML = `
<header class="row mast">
 <h1><svg viewBox="0 0 38 26" aria-hidden="true"><path fill="#f95328" d="M0 26 12 0h8L8 26zm13 0L25 0h8L21 26z"/><path fill="#ffc141" d="m26 26 6-14h6l-6 14z"/></svg>AMBER <b>CIRCUIT</b></h1>
 <div class="trackSwitch">
  <button id="prev" aria-label="${t('Predošlá trať', 'Previous track')}">‹</button>
  <select id="track" aria-label="${t('Trať', 'Course')}">${courses.map((c, i) => '<option value="' + i + '">0' + (i + 1) + ' · ' + t(...c.name) + '</option>').join('')}</select>
  <button id="next" aria-label="${t('Ďalšia trať', 'Next track')}">›</button>
 </div>
 <div class="trackTools">
  <button id="camera" aria-pressed="false" aria-label="${t('Stabilná kamera', 'Steady camera')}" title="${t('Stabilná kamera · bez otrasov a náklonu', 'Steady camera · no shake or roll')}">
   <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 7h4l2-3h8l2 3h4v13H2zm14 6a4 4 0 1 1-8 0 4 4 0 1 1 8 0"/></svg><span>${t('Stabilná kamera', 'Steady camera')}</span>
  </button>
  <button id="sound" aria-pressed="false" aria-label="${t('Zvuk motora', 'Engine audio')}" title="${t('Zvuk motora', 'Engine audio')}">
   <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3z"/><path class="off" d="m16 9 6 6m-6 0 6-6"/><path class="on" d="M16 8q4 4 0 8m3-11q7 7 0 14"/></svg>
  </button>
 </div>
</header>
<section class="game">
 <canvas id="view" aria-label="${t('Pohľad na pretekársku trať', 'Race track view')}"></canvas>
 <div class="chrono"><small id="lap"></small><strong id="clock"></strong><small id="delta"></small></div>
 <canvas id="map" width="360" height="320" aria-label="${t('Mapa trate', 'Track map')}"></canvas>
 <div id="signal" role="status"></div>
 <div class="dial"><em id="speed">000</em> <small>KM/H</small><span><b id="meter"></b></span></div>
 <output id="event"></output>
 <div id="grid">
  <div class="raceIntro"><div class="stripe"></div><small>${t('Časovka', 'Time trial')} <span> / </span> <b id="number"></b></small><h2 id="courseName"></h2>
  <p><b id="distance"></b> <span>·</span> <span id="best"></span></p></div>
  <div class="raceActions"><button id="go" class="primary"><span class="flag"></span>${t('Štart', 'Race')}</button><button id="demo">${t('Ukážková jazda', 'Demo drive')}</button></div>
 </div>
 <div class="drive row"><button id="pause" hidden></button><button id="reset" hidden>↺ ${t('Odznova', 'Restart')}</button><button id="leave" hidden>${t('Do menu', 'Exit run')}</button></div>
 <div id="finish" hidden>
 <small id="label"></small><h2 id="time"></h2><p id="stat"></p>
 <div id="splits" class="row"></div>
 <p id="verification" role="status"></p><div class="row podActions"><button class="primary" id="again">${t('Ďalšia jazda', 'Drive again')} ↗</button>
 <button id="garage">${t('Trate', 'Tracks')}</button></div>
 </div>
 <div class="progress"><div></div></div>
</section>
<section class="touch"><button data-key="left" aria-label="${t('Vľavo', 'Left')}">◀</button><button data-key="right" aria-label="${t('Vpravo', 'Right')}">▶</button>
<button data-key="brake">${t('Brzda', 'Brake')}</button><button data-key="gas">${t('Plyn', 'Gas')}</button></section>
<div class="pit">
 <div class="actions">
  <div class="keys">
   <div><kbd id="display-gas">W</kbd>${t('Plyn', 'Gas')}</div><div><kbd id="display-brake">S</kbd>${t('Brzda', 'Brake')}</div>
   <div><kbd id="display-left">A</kbd><kbd id="display-right">D</kbd>${t('Riadenie', 'Steer')}</div>
   <div><kbd>P</kbd>${t('Pauza', 'Pause')}</div>
  </div>
  <span id="pad" hidden>${t('Ovládač pripojený', 'Gamepad connected')}</span>
  <p id="tip">${t('V zákrute uber plyn. Žlté šípky ti dajú turbo.', 'Lift off for corners. Yellow chevrons trigger turbo.')}</p>
 </div>
</div>
<footer>
 <details id="keySettings"><summary>${t('Ovládanie a nastavenia', 'Controls and settings')}</summary>
  <div class="rules">
   <p>${t('Šípky hore a dole ovládajú plyn a brzdu, do strán zatáčaš. P zastaví čas, R reštartuje. Vodiace autá nemajú kolízie. Tlačidlom s fotoaparátom vypneš náklon a zmenu zorného poľa pri zrýchlení.', 'Use up and down to accelerate and brake, left and right to steer. P pauses and R restarts. Pacer cars are non-contact. The camera button suppresses roll, shake and speed-related changes in field of view.')}</p>
   <div class="bindings">${[
     ['gas', 'Plyn', 'Gas'],
     ['brake', 'Brzda', 'Brake'],
     ['left', 'Vľavo', 'Left'],
     ['right', 'Vpravo', 'Right'],
   ]
     .map(
       ([key, a, b]) => '<label>' + t(a, b) + '<button data-binding="' + key + '"></button></label>'
     )
     .join('')}<button id="preset">${t('Obnoviť WASD', 'Reset WASD')}</button></div>
   <p role="status" id="bindingNote"></p>
   <p>${t('Štandardný gamepad používa ľavú páčku, RT alebo A pre plyn, LT alebo B pre brzdu a tlačidlo Menu pre pauzu.', 'On a standard gamepad use the left stick, RT or A to accelerate, LT or B to brake, and Menu to pause.')}</p>
  </div>
 </details>
 <details id="replayFiles"><summary>${t('Záznam jazdy', 'Replay files')}</summary>
  <div class="row"><button id="import">${t('Načítať záznam', 'Load ghost')}</button><button id="save" disabled>${t('Stiahnuť jazdu', 'Export run')}</button>
  <input type="file" id="file" hidden accept=".json,application/json"><span id="personal"></span></div>
 </details>
</footer>`;
document.body.classList.toggle('embed', window.parent !== window);
const view = circuit($('#view'));
const input = controls({
  onPause: (only) => {
    if (!only || mode === 'run') pause();
  },
  onStart: () => {
    if (mode === 'idle' || mode === 'armed') restart();
  },
  onReset: () => restart(),
});
const keys = input.key;
let steady = read('amber.steady', matchMedia('(prefers-reduced-motion: reduce)').matches) === true;
$('#camera').setAttribute('aria-pressed', String(steady));
$('#camera').onclick = () => {
  steady = !steady;
  store('amber.steady', steady);
  $('#camera').setAttribute('aria-pressed', String(steady));
  paint();
  toast(steady ? t('Stabilná kamera', 'Steady camera') : t('Dynamická kamera', 'Dynamic camera'));
};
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
  $('#distance').textContent = '2 × ' + Math.round(r.length) + ' m';
  $('#number').textContent = '0' + (r.id + 1);
  $('#courseName').textContent = t(...courses[r.id].name);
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
  prev = performance.now();
  if (run) {
    $('#keySettings').open = false;
    $('#replayFiles').open = false;
  }
  $('#finish').hidden = true;
  $('#save').disabled = true;
  $('#event').textContent = '';
  $('#delta').textContent = '';
  ui();
  paint();
}
function ui() {
  const active = mode === 'run' || mode === 'pause';
  const idle = mode === 'idle',
    armed = mode === 'armed';
  $('#grid').hidden = !idle && !(auto && mode === 'run');
  $('#app').dataset.demo = String(auto);
  $('#leave').hidden = !(mode === 'pause' || armed);
  $('#demo').disabled = !idle;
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
  $('#prev').disabled = $('#next').disabled = $('#track').disabled;
  if (armed) $('#signal').textContent = t('Drž plyn a vyštartuj', 'Hold gas to start');
  if (auto && active) {
    $('#go').hidden = false;
    $('#go').textContent = '▶ ' + t('Jazdiť', 'Drive');
  } else $('#go').innerHTML = '<span class="flag"></span>' + t('Štart', 'Race');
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
function arm() {
  restart(false, false);
  mode = 'armed';
  ui();
  paint();
  $('#keySettings').open = false;
  $('#replayFiles').open = false;
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}
$('#go').onclick = $('#again').onclick = arm;
$('#garage').onclick = $('#leave').onclick = () => restart(false, false);
$('#prev').onclick = () => selectTrack((r.id + courses.length - 1) % courses.length);
$('#next').onclick = () => selectTrack((r.id + 1) % courses.length);
$('#demo').onclick = () => restart(true, true);
$('#pause').onclick = pause;
$('#reset').onclick = () => restart();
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
  $('#replayFiles').open = done;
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
  view.render([player, ...others, ghost], steady);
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
  if (shown) input.poll();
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
