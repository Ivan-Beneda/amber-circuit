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
import { raceView } from './display.js';
import { controls } from './controls.js';
import { trace, crossing, delta, gap, traceMarkers, sector } from './timing.ts';
import { studio, splitLabel, color, sectorList, raceSheet } from './training.js';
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
 <div class="chrono"><small id="lap"></small><strong id="clock"></strong><div class="compare"><small id="reference"></small><b id="gap"></b></div><small id="delta"></small></div>
 <div id="coach"><span id="cue"></span><b id="target"></b></div>
 ${studio}
 <canvas id="map" width="360" height="320" aria-label="${t('Mapa trate', 'Track map')}"></canvas>
 <div id="signal" role="status"></div>
 <div class="dial"><em id="speed">0</em> <small>km/h</small><span><b id="meter"></b></span><div class="pedals"><i id="braking"></i><b id="steering"></b><i id="power"></i></div></div>
 <output id="event"></output>
 <div id="grid">
  <div class="raceIntro"><div class="stripe"></div><small>${t('Časovka', 'Time trial')} <span> / </span> <b id="number"></b></small><h2 id="courseName"></h2>
  <p><b id="distance"></b> <span>·</span> <span id="best"></span></p></div>
  <div class="raceActions"><button id="go" class="primary"><span class="flag"></span>${t('Štart', 'Race')}</button><button id="practice">${t('Tréning', 'Practice')}</button><button id="demo" aria-label="${t('Ukážková jazda', 'Demo drive')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4L20 12 7 20Z"/></svg>${t('Ukážka', 'Demo')}</button></div>
 </div>
 <div class="drive row"><button id="pause" hidden></button><button id="reset" hidden>↺ ${t('Odznova', 'Restart')}</button><button id="leave" hidden>${t('Do menu', 'Exit run')}</button></div>
 <div id="finish" hidden>
 <small id="label"></small><h2 id="time"></h2><p id="stat"></p>
 <small id="versus"></small><div id="splits"></div>
 <p id="verification" role="status"></p><div class="row podActions"><button class="primary" id="again">${t('Ďalšia jazda', 'Drive again')} ↗</button>
 <button id="retrain">${t('Tréning', 'Practice')}</button><button id="garage">${t('Trate', 'Tracks')}</button></div>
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
   <div class="renderChoice">
    <button id="overhead" aria-pressed="false" aria-describedby="viewNote">${t('Pohľad zhora · 2D', 'Top-down view · 2D')}</button>
    <p id="viewNote" role="status"></p>
   </div>
   <p>${t('Šípky hore a dole ovládajú plyn a brzdu, do strán zatáčaš. P zastaví čas, R reštartuje. Vodiace autá nemajú kolízie. Tlačidlom s fotoaparátom vypneš náklon a zmenu zorného poľa pri zrýchlení.', 'Use up and down to accelerate and brake, left and right to steer. P pauses and R restarts. Pacer cars are non-contact. The camera button suppresses roll, shake and speed-related changes in field of view.')}</p>
   <p>${t('Tréning obnoví jazdu trénera pri prejazde medzičasom. Šípky na trati znamenajú plyn, kosoštvorce voľnobeh, dve priečky brzdenie. Úsek spustíš plynom. Záporný rozdiel znamená náskok.', 'Practice restores the coach’s exact car state at a timing gate. Arrows mark throttle, diamonds mark lift and double bars mark braking. Start with the gas pedal. A negative gap means you are ahead.')}</p>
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
const view = raceView(
  $('#view'),
  new URLSearchParams(location.search).get('view') === '2d',
  (flat, reason, canvas) => {
    $('#app').dataset.renderer = flat ? '2d' : '3d';
    $('#overhead').setAttribute('aria-pressed', String(flat));
    canvas.setAttribute(
      'aria-label',
      flat
        ? t('Trať zhora · tvoje auto je oranžové', 'Top-down circuit · your car is orange')
        : t('Pohľad na pretekársku trať', 'Race track view')
    );
    const how = t(
      'V 2D vidíš trať zhora. Oranžové auto riadiš ty, tyrkysové ukazuje porovnávaciu jazdu. Ovládanie aj meranie času zostávajú rovnaké.',
      'In 2D you look down on the track. Drive the orange car. A cyan ghost shows the reference run. Timing and controls stay the same.'
    );
    const why =
      reason === 'lost'
        ? t(
            '3D zobrazenie sa prerušilo. Hra pokračuje v 2D.',
            'The 3D view was lost. The game switched to 2D.'
          )
        : reason === 'unavailable'
          ? t('WebGL 2 je nedostupné.', 'WebGL 2 is unavailable.')
          : '';
    $('#viewNote').textContent = [why, how].filter(Boolean).join(' ');
    if (reason === 'lost') toast(why);
    else if ($('#app').dataset.state) {
      toast(
        why ||
          (flat
            ? t('Pohľad zhora · 2D', 'Top-down view · 2D')
            : t('Kamera za autom · 3D', 'Chase camera · 3D'))
      );
    }
    if ($('#app').dataset.state === 'idle') $('#tip').textContent = introTip();
  }
);
$('#overhead').onclick = () => view.toggle();
const input = controls({
  onPause: (only) => {
    if (!only || mode === 'run') pause();
  },
  onStart: () => {
    if (mode === 'armed' && exercise) {
      mode = 'run';
      prev = performance.now();
      ui();
    } else if (mode === 'idle' || mode === 'armed') restart();
  },
  onReset: reset,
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
const certificates = courses.map(() => []);
let trainer,
  reference,
  exercise = null,
  heldInput = 0,
  provenance = '';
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
    trainer = trace(r);
    $('#track').value = id;
    mapLayout();
  }
  record = personal();
  ghostRun = external || record;
  reference = ghostRun ? trace(r, ghostRun.inputs) : trainer;
  provenance = external ? t('Stopa', 'Ghost') : record ? t('Rekord', 'Best') : t('Tréner', 'Coach');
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
function restart(run = true, demo = false, practiceIndex = null) {
  sequence++;
  auto = demo;
  heldInput = 0;
  exercise =
    practiceIndex === null ? null : { ...sector(trainer, practiceIndex), index: practiceIndex };
  view.showLine(exercise ? traceMarkers(trainer, practiceIndex) : []);
  player = exercise ? structuredClone(exercise.entry) : start();
  others = [start(-3.4), start(3.4)];
  others[0].d = 6.2;
  others[1].d = 9;
  ghost = exercise ? structuredClone(exercise.entry) : ghostRun && !auto ? start() : null;
  attempt = '';
  stamp = 0;
  acc = 0;
  mode = exercise ? 'armed' : run ? 'run' : 'idle';
  prev = performance.now();
  if (run) {
    $('#keySettings').open = false;
    $('#replayFiles').open = false;
  }
  $('#finish').hidden = $('#academy').hidden = $('#report').hidden = true;
  $('#reference').textContent = exercise ? t('Tréner', 'Coach') : provenance;
  $('#app').dataset.practice = String(!!exercise);
  $('#app').dataset.section = exercise ? String(exercise.index) : '';
  $('#save').disabled = true;
  $('#event').textContent = '';
  $('#delta').textContent = '';
  ui();
  paint();
}
function introTip() {
  return $('#app').dataset.renderer === '2d'
    ? t(
        'Pohľad zhora. Riadiš oranžové auto. Žlté šípky ti dajú turbo.',
        'Top-down view. Drive the orange car. Yellow chevrons trigger turbo.'
      )
    : t(
        'V zákrute uber plyn. Žlté šípky ti dajú turbo.',
        'Lift off for corners. Yellow chevrons trigger turbo.'
      );
}
function ui() {
  const active = mode === 'run' || mode === 'pause';
  const idle = mode === 'idle',
    armed = mode === 'armed';
  $('#grid').hidden = !idle && !(auto && mode === 'run');
  $('#app').dataset.demo = String(auto);
  $('#leave').hidden = !(mode === 'pause' || armed);
  $('#demo').disabled = !idle;
  $('#practice').hidden = !idle;
  $('#coach').hidden = !exercise || mode !== 'run';
  $('.compare').hidden = auto;
  $('#tip').textContent = exercise
    ? t(
        'Šípky znamenajú plyn, kosoštvorec voľnobeh a dve priečky brzdenie.',
        'Arrows mean gas, diamonds mean lift, double bars mean brake.'
      )
    : mode === 'academy'
      ? t(
          'Čas úseku sa spustí až po stlačení plynu.',
          'The sector clock starts when you press the throttle.'
        )
      : idle
        ? introTip()
        : t('Záporný rozdiel znamená náskok.', 'A negative gap means you’re ahead.');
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
  for (const key of ['gas', 'brake', 'left', 'right']) {
    const button = $('[data-key="' + key + '"]');
    button.disabled = !(active || armed);
  }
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
$('#reset').onclick = reset;
function reset() {
  if (exercise) return launchSection(exercise.index);
  if (mode === 'academy') return;
  if (keys('gas')) restart();
  else arm();
}
function chooseSection() {
  input.release();
  restart(false, false);
  mode = 'academy';
  $('#sectors').innerHTML = sectorList(trainer, certificates[r.id]);
  $('#academy').hidden = false;
  ui();
  $('#sectors button').focus({ preventScroll: true });
}
function launchSection(index) {
  input.release();
  restart(true, false, index);
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}
$('#practice').onclick = $('#change').onclick = $('#retrain').onclick = chooseSection;
$('#sectors').onclick = (e) => {
  const button = e.target.closest('button[data-section]');
  if (button) launchSection(+button.dataset.section);
};
$('#back').onclick = $('#out').onclick = () => {
  restart(false, false);
  $('#practice').focus({ preventScroll: true });
};
$('#redo').onclick = () => launchSection(exercise.index);
$('#nextSector').onclick = () => launchSection((exercise.index + 1) % trainer.entries.length);
function endSection() {
  mode = 'report';
  const { entry, index, ticks } = exercise;
  const duration = player.tick - entry.tick,
    amount = duration - ticks;
  const complete = player.splits.length === index + 1;
  const previous = certificates[r.id][index];
  if (complete && (!previous || duration < previous)) certificates[r.id][index] = duration;
  ui();
  $('#runLabel').textContent = t('Tréning', 'Practice') + ' / ' + splitLabel(index);
  $('#runTime').textContent = complete ? clock(duration) : t('Čas vypršal', 'Time up');
  $('#sectorStat').textContent =
    t('Nárazy ', 'Impacts ') +
    (player.bumps - entry.bumps) +
    ' · ' +
    t('Výjazd ', 'Exit ') +
    Math.round(player.speed * 3.6) +
    ' km/h';
  $('#splitSheet').innerHTML =
    `<div>${t('Tréner', 'Coach')}<b>${clock(ticks)}</b></div><div>${t('Rozdiel', 'Gap')}<b class="${color(amount)}">${complete ? gap(amount) : '—'}</b></div><div>${t('Najlepší čas', 'Session best')}<b>${certificates[r.id][index] ? clock(certificates[r.id][index]) : '—'}</b></div>`;
  $('#report').hidden = false;
  $('#redo').focus({ preventScroll: true });
}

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
  $('#splits').innerHTML = raceSheet(player, auto ? null : reference);
  $('#versus').textContent = auto ? '' : t('Rozdiel', 'Gap') + ' / ' + provenance;
  const result = $('#verification');
  result.textContent = '';
  if (!done || auto) return;
  if (!record || player.tick < record.result.tick) {
    const saved = store(bestKey(), { track: r.id, inputs: attempt });
    record = ghostRun = { inputs: attempt, result: player };
    reference = trace(r, attempt);
    provenance = t('Rekord', 'Best');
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
  heldInput = input;
  if (!exercise) attempt += input.toString(16);
  const count = player.splits.length;
  step(r, player, input);
  if (exercise) {
    if (!ghost.end) step(r, ghost, trainer.keys[ghost.tick]);
    if (player.splits.length > exercise.index || player.end) endSection();
    return;
  }
  step(r, others[0], pilot(r, others[0], -3.4, 0.85));
  step(r, others[1], pilot(r, others[1], 3.4, 0.91));
  if (ghost && !ghost.end) step(r, ghost, parseInt(ghostRun.inputs[ghost.tick], 16));
  if (player.splits.length > count) {
    const difference = player.tick - reference.finish.splits[count];
    $('#delta').textContent =
      splitLabel(count) + ' · ' + (auto ? clock(player.tick) : gap(difference));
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
  const segment = exercise ? exercise.index % 3 : player.splits.length % 3;
  mini.beginPath();
  const begin = (segment * r.length) / 3,
    end = begin + r.length / 3;
  for (let d = begin; d <= end; d += 2.5) mini.lineTo(...coord(sample(r, d)));
  mini.lineWidth = 10;
  mini.strokeStyle = '#ffae3f';
  mini.stroke();
  for (let i = 0; i < 3; i++) {
    const [x, y] = coord(sample(r, (i * r.length) / 3));
    mini.fillStyle = '#192532';
    mini.fillRect(x - 11, y - 11, 22, 22);
    mini.fillStyle = i ? '#baf3e9' : '#ffffff';
    mini.fillRect(x - 7, y - 7, 14, 14);
  }
  pads.forEach((at) => marker(...coord(sample(r, at * r.length)), 8, '#ffe139'));
  if (!exercise)
    others.forEach((p, i) => marker(...coord(sample(r, p.d)), 9, i ? '#42adff' : '#ffb448'));
  if (ghost) marker(...coord(sample(r, ghost.d)), 11, '#8de1e0');
  const current = sample(r, player.d);
  const [x, y] = coord(current);
  mini.save();
  mini.translate(x, y);
  mini.rotate(current.yaw + player.slip);
  mini.beginPath();
  mini.moveTo(0, -21);
  mini.lineTo(15, 15);
  mini.lineTo(0, 10);
  mini.lineTo(-15, 15);
  mini.closePath();
  mini.fillStyle = '#ff5a37';
  mini.fill();
  mini.lineWidth = 4;
  mini.strokeStyle = '#211b2c';
  mini.stroke();
  mini.restore();
}
function paint() {
  view.render(
    [player, ...(exercise ? [null, null] : others), ghost],
    steady,
    !!(heldInput & 2),
    mode
  );
  map();
  motor();
  const completed = exercise ? player.tick - exercise.entry.tick : player.tick;
  $('#clock').textContent = clock(completed);
  $('#lap').textContent = exercise
    ? splitLabel(exercise.index)
    : t('Kolo', 'Lap') +
      ' ' +
      Math.min(2, Math.floor(player.d / r.length) + 1) +
      ' / ' +
      LAPS +
      ' · S' +
      ((Math.min(5, player.splits.length) % 3) + 1);
  const deviation = delta(exercise ? trainer : reference, player);
  $('#gap').className = color(deviation);
  $('#gap').textContent = gap(deviation);
  if (exercise) {
    const idx = crossing(
      trainer,
      Math.min(exercise.end, player.d + Math.max(4, player.speed * 0.25))
    );
    const key = trainer.keys[idx];
    $('#target').textContent = Math.round(trainer.speed[idx] * 3.6) + ' km/h';
    $('#cue').textContent =
      key & 2 ? t('Brzda', 'Brake') : key & 1 ? t('Plyn', 'Gas') : t('Ubrať', 'Lift');
    $('#coach').dataset.pedal = key & 2 ? 'brake' : key & 1 ? 'gas' : 'lift';
  }
  $('#power').classList.toggle('on', !!(heldInput & 1) && !(heldInput & 2));
  $('#braking').classList.toggle('on', !!(heldInput & 2));
  $('#steering').style.setProperty('--pos', 50 + 44 * player.steer + '%');
  $('#speed').textContent = String(Math.round(player.speed * 3.6)).padStart(3, '0');
  $('#meter').style.width = (player.speed / 62) * 100 + '%';
  $('.progress div').style.width =
    Math.min(
      1,
      exercise
        ? (player.d - exercise.entry.d) / (exercise.end - exercise.entry.d)
        : player.d / (r.length * LAPS)
    ) *
      100 +
    '%';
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
}).observe($('.game'));
new IntersectionObserver(([entry]) => {
  shown = entry.isIntersecting;
  if (!shown && mode === 'run') pause();
}).observe($('.game'));
ready();
requestAnimationFrame(loop);
