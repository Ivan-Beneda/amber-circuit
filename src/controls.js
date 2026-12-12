import { $, t, store, read } from './ui.js';

export const defaults = Object.freeze({ gas: 'KeyW', brake: 'KeyS', left: 'KeyA', right: 'KeyD' });
const arrows = { ArrowUp: 'gas', ArrowDown: 'brake', ArrowLeft: 'left', ArrowRight: 'right' };
const validCode = (code) =>
  typeof code === 'string' &&
  /^(Key[A-Z]|Digit[0-9])$/.test(code) &&
  code !== 'KeyP' &&
  code !== 'KeyR';
export const glyph = (code) => code.replace(/^Key|^Digit/, '');
export function decodeKeys(data) {
  const table = { ...defaults };
  if (
    data &&
    Object.keys(table).every((k) => validCode(data[k])) &&
    new Set(Object.keys(table).map((k) => data[k])).size === 4
  ) {
    for (const key in table) table[key] = data[key];
  }
  return table;
}
export function controls({ onPause, onStart, onReset }) {
  const selection = decodeKeys(read('amber.keys', null)),
    pressed = new Set(),
    pointers = new Map();
  let listening = '',
    padDown = new Set(),
    controller = false;
  const showLabel = (k) =>
    t(
      ...{
        gas: ['Plyn', 'Gas'],
        brake: ['Brzda', 'Brake'],
        left: ['Vľavo', 'Left'],
        right: ['Vpravo', 'Right'],
      }[k]
    );
  const help = $('#bindingNote'),
    settings = $('#keySettings');
  function shown() {
    for (const key of Object.keys(selection)) {
      const button = $('[data-binding="' + key + '"]');
      button.textContent = listening === key ? '…' : glyph(selection[key]);
      button.setAttribute(
        'aria-label',
        (listening === key ? t('Čakám na kláves', 'Listening') : glyph(selection[key])) +
          ' · ' +
          showLabel(key)
      );
      button.setAttribute('aria-pressed', String(listening === key));
      $('#display-' + key).textContent = glyph(selection[key]);
    }
  }
  function restore() {
    listening = '';
    help.textContent = t(
      'Vyber kláves. Šípky fungujú vždy, P a R sú vyhradené.',
      'Choose a key. Arrow keys always work. P and R are reserved.'
    );
    shown();
  }
  for (const button of settings.querySelectorAll('[data-binding]')) {
    button.addEventListener('click', () => {
      release();
      onPause(true);
      listening = button.dataset.binding;
      help.textContent = t(
        'Stlač písmeno alebo číslicu. Esc zruší zmenu.',
        'Press a letter or number. Esc cancels.'
      );
      shown();
    });
    button.addEventListener('blur', () => {
      if (listening) restore();
    });
  }
  $('#preset').onclick = () => {
    Object.assign(selection, defaults);
    store('amber.keys', selection);
    release();
    restore();
  };
  settings.addEventListener('toggle', () => {
    if (settings.open) onPause(true);
    else restore();
  });
  function release() {
    pressed.clear();
    pointers.clear();
    padDown.clear();
    for (const el of document.querySelectorAll('[data-key]')) delete el.dataset.down;
  }
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (listening) {
      if (e.code === 'Tab') return;
      e.preventDefault();
      if (e.repeat) return;
      if (e.code === 'Escape') {
        restore();
        return;
      }
      if (!validCode(e.code)) {
        help.textContent = t(
          'Zvoľ písmeno okrem P a R alebo číslicu.',
          'Use a letter other than P or R, or a digit.'
        );
        return;
      }
      const other = Object.keys(selection).find((k) => selection[k] === e.code);
      if (other) selection[other] = selection[listening];
      selection[listening] = e.code;
      const saved = store('amber.keys', selection);
      restore();
      help.textContent = saved
        ? t('Ovládanie uložené.', 'Controls saved.')
        : t('Zmena platí len v tomto okne.', 'Changed for this tab only.');
      return;
    }
    if (/SELECT|INPUT|TEXTAREA/.test(e.target.tagName) || e.target.isContentEditable) return;
    if (e.code === 'KeyP' || e.code === 'Escape' || e.code === 'KeyR') {
      if (!e.repeat) e.code === 'KeyR' ? onReset() : onPause();
      return;
    }
    const action = arrows[e.code] || Object.keys(selection).find((k) => selection[k] === e.code);
    if (!action) return;
    e.preventDefault();
    pressed.add(e.code);
    if (action === 'gas' && !e.repeat) onStart();
  });
  window.addEventListener('keyup', (e) => pressed.delete(e.code));
  window.addEventListener('blur', release);
  for (const key of document.querySelectorAll('[data-key]')) {
    key.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      key.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, key.dataset.key);
      key.dataset.down = 'true';
      if (key.dataset.key === 'gas') onStart();
    });
    for (const kind of ['lostpointercapture', 'pointerup', 'pointercancel'])
      key.addEventListener(kind, (e) => {
        pointers.delete(e.pointerId);
        if (![...pointers.values()].includes(key.dataset.key)) delete key.dataset.down;
      });
    key.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  let held = false;
  function poll() {
    let pad;
    if (document.hasFocus() && !listening)
      try {
        pad = Array.from(navigator.getGamepads?.() || []).find(
          (p) => p?.connected && p.mapping === 'standard'
        );
      } catch {
        /* Keyboard and pointer remain available when permission is denied. */
      }
    padDown.clear();
    if (pad) {
      const b = (i) => pad.buttons[i]?.pressed || pad.buttons[i]?.value > 0.32;
      if (pad.axes[0] < -0.28 || b(14)) padDown.add('left');
      if (pad.axes[0] > 0.28 || b(15)) padDown.add('right');
      if (b(7) || b(0)) padDown.add('gas');
      if (b(6) || b(1)) padDown.add('brake');
      if (b(9) && !held) onPause();
      held = !!b(9);
      if (padDown.has('gas')) onStart();
    } else if (controller) onPause(true);
    controller = !!pad;
    $('#pad').hidden = !controller;
  }
  restore();
  return {
    poll,
    release,
    key: (action) =>
      padDown.has(action) ||
      [...pointers.values()].includes(action) ||
      pressed.has(selection[action]) ||
      [...pressed].some((k) => arrows[k] === action),
  };
}
