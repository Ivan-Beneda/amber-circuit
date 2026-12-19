import { circuit } from './scene.js';
import { overhead } from './overhead.js';

// The renderer owns the surface, never the race. A canvas cannot switch context
// types after the first successful getContext, so swap only the canvas and replay
// the most recent draw. Physics, input, timers and observer targets stay alive.
export function raceView(initial, preferOverhead, notify) {
  let canvas = initial,
    current,
    road,
    frame,
    line = [],
    flat = false;

  function lost(event) {
    if (event.target !== canvas || flat) return;
    event.preventDefault();
    switchTo(true, 'lost');
  }

  function replaceCanvas() {
    canvas.removeEventListener('webglcontextlost', lost);
    // A lost driver may also reject cleanup calls. Keep the replacement
    // path independent from the old context's ability to release resources.
    try {
      current?.dispose();
    } catch (error) {
      if (flat) throw error;
    }
    current = null;
    const fresh = canvas.cloneNode(false);
    canvas.replaceWith(fresh);
    canvas = fresh;
  }

  function switchTo(use2d, reason = 'selected') {
    if (current) replaceCanvas();
    flat = use2d;
    if (!flat) {
      try {
        current = circuit(canvas);
        if (!current) throw new Error('WebGL 2 unavailable');
        canvas.addEventListener('webglcontextlost', lost);
        if (road) current.build(road);
        if (line.length) current.showLine(line);
        if (frame) current.render(...frame);
      } catch {
        // A GPU driver can also refuse the renderer after allocating a context.
        replaceCanvas();
        flat = true;
        reason = 'unavailable';
      }
    }
    if (flat) {
      current = overhead(canvas);
      if (road) current.build(road);
      if (line.length) current.showLine(line);
      if (frame) current.render(...frame);
    }
    notify(flat, reason, canvas);
  }

  function draw(method, ...args) {
    try {
      current[method](...args);
    } catch (error) {
      if (flat) throw error;
      // Some drivers throw before dispatching webglcontextlost.
      switchTo(true, 'lost');
    }
  }

  switchTo(preferOverhead);
  return {
    toggle() {
      switchTo(!flat);
    },
    resize() {
      draw('resize');
    },
    build(next) {
      road = next;
      frame = null;
      line = [];
      draw('build', road);
    },
    showLine(next) {
      line = next;
      draw('showLine', line);
    },
    render(...args) {
      frame = args;
      draw('render', ...args);
    },
  };
}
