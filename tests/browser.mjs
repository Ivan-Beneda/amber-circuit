import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';

const remote = process.env.QA_BASE?.replace(/\/$/, '');
async function withPage(run, { fast = false, width = 1100, height = 800, touch = false } = {}) {
  const server = remote ? null : await (await import('../scripts/serve.mjs')).listen();
  const base = remote
    ? remote + '/play/amber-circuit/'
    : 'http://127.0.0.1:' + server.address().port + '/';
  const browser = await chromium.launch({
    channel: process.env.CHANNEL || undefined,
    args: ['--enable-unsafe-swiftshader'],
  });
  try {
    const page = await browser.newPage({
        viewport: { width, height },
        reducedMotion: 'reduce',
        hasTouch: touch,
      }),
      errors = [];
    page.setDefaultTimeout(45000);
    page.on('pageerror', (e) => errors.push(e.message));
    if (fast)
      await page.addInitScript(() => {
        // Advance the RAF clock and thin expensive WebGL draws only in this test.
        // Browser input and game physics/replay logic are unchanged.
        let frame = 0,
          t = performance.now();
        const raf = window.requestAnimationFrame.bind(window);
        window.requestAnimationFrame = (cb) =>
          cb.name.includes('Injected')
            ? raf(cb)
            : setTimeout(() => {
                frame++;
                t += 200;
                cb(t);
              }, 4);
        for (const name of [
          'drawArrays',
          'drawElements',
          'drawArraysInstanced',
          'drawElementsInstanced',
        ]) {
          const fn = WebGL2RenderingContext.prototype[name];
          WebGL2RenderingContext.prototype[name] = function (...args) {
            if (frame < 4 || frame % 24 === 0) return fn.apply(this, args);
          };
        }
      });
    const el = (s) => page.locator(s),
      click = (s) => el(s).click(),
      text = (s) => el(s).innerText();
    const go = async (lang = 'en', view = '') => {
      await page.goto(base + '?lang=' + lang + (view === '2d' ? '&view=2d' : ''), {
        waitUntil: 'domcontentloaded',
      });
      await el('body[data-ready=true]').waitFor();
      await page.evaluate(() => document.fonts.ready);
    };
    const file = async (selector) => {
      const [download] = await Promise.all([page.waitForEvent('download'), click(selector)]);
      return { name: download.suggestedFilename(), buffer: await readFile(await download.path()) };
    };
    const check = async () => {
      const result = await page.evaluate(() => {
        const ids = [...document.querySelectorAll('[id]')].map((e) => e.id);
        return [
          document.documentElement.scrollWidth <= innerWidth + 1,
          ids.filter((s, i) => ids.indexOf(s) !== i),
        ];
      });
      assert.deepEqual(result, [true, []]);
    };
    await run({ p: page, el, go, click, text, file, check });
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    server?.closeAllConnections();
    server?.close();
  }
}
test('All three demo runs, times, ghost import and server-verified manual race', () =>
  withPage(
    async ({ p, el, go, click, text, file }) => {
      await go();
      for (let i = 0; i < 3; i++) {
        await el('#track').selectOption(String(i));
        await click('#demo');
        await el('#finish').waitFor();
        assert.match(await text('#stat'), /Impacts 0/);
        assert.match(await el('#best').textContent(), /—/);
        const data = await file('#save');
        const replay = JSON.parse(data.buffer);
        assert.equal(replay.track, i);
        assert.match(replay.inputs, /^[a-f0-9]+$/);
        if (i === 2) {
          await el('#file').setInputFiles({ ...data, mimeType: 'application/json' });
          await p.waitForFunction(() =>
            document.querySelector('#personal').textContent.includes('Imported ghost')
          );
        }
      }
      await el('#track').selectOption('0');
      await click('#go');
      assert.equal(await el('#app').getAttribute('data-state'), 'armed');
      await p.keyboard.down('w');
      await p.waitForFunction(() => +document.getElementById('speed').innerText > 30);
      await click('#pause');
      assert.equal(await text('#signal'), 'PAUSED');
      await click('#pause');
      await el('#finish').waitFor();
      await p.keyboard.up('w');
      await p.waitForFunction(() =>
        document.getElementById('verification').innerText.includes('Server matched')
      );
      const recorded = await text('#time');
      assert.match(recorded, /^1:5\d\.\d{2}/);
      await go();
      assert.ok((await text('#best')).includes(recorded));
      await el('#file').setInputFiles({
        name: 'invalid.json',
        mimeType: 'application/json',
        buffer: Buffer.from('{}'),
      });
      assert.match(await text('.notice-toast'), /Invalid/);
    },
    { fast: true }
  ));
test('Responsive controls, no timer before gas, keyboard reassignment and exit', () =>
  withPage(async ({ p, el, go, click, text, check }) => {
    await go('sk');
    await check();
    assert.equal(await el('#camera').getAttribute('aria-pressed'), 'true');
    await click('#camera');
    await click('#sound');
    assert.equal(await el('#sound').getAttribute('aria-pressed'), 'true');
    await click('#sound');
    await click('#keySettings summary');
    await click('[data-binding=gas]');
    await p.keyboard.press('p');
    assert.match(await text('#bindingNote'), /okrem P/);
    await p.keyboard.press('a');
    assert.equal(await text('#display-gas'), 'A');
    assert.equal(await text('#display-left'), 'W');
    await go('sk');
    assert.equal(await text('#display-gas'), 'A');
    assert.equal(await el('#camera').getAttribute('aria-pressed'), 'false');
    for (const w of [1200, 880, 770, 681, 615, 490, 390, 360, 320]) {
      await p.setViewportSize({ width: w, height: 810 });
      await check();
      const button = await el('#go').boundingBox(),
        canvas = await el('#view').boundingBox();
      assert.ok(button.y >= canvas.y && button.y + button.height <= canvas.y + canvas.height + 1);
    }
    await click('#go');
    await p.waitForTimeout(360);
    assert.equal(await el('#app').getAttribute('data-state'), 'armed');
    assert.match(await text('#clock'), /^0:00\.00/);
    await p.keyboard.down('a');
    await p.waitForFunction(() => +document.querySelector('#speed').innerText > 8);
    await p.keyboard.up('a');
    await p.keyboard.press('p');
    await check();
    await click('#leave');
    assert.equal(await el('#app').getAttribute('data-state'), 'idle');
    await click('#keySettings summary');
    await click('#preset');
    assert.equal(await el('#display-gas').textContent(), 'W');
  }));
test('Touch throttle, simultaneous steering and loss of focus', () =>
  withPage(
    async ({ p, go, el, check }) => {
      await go('sk');
      await el('#go').tap();
      await check();
      const session = await p.context().newCDPSession(p);
      const point = async (key) => {
        const box = await el('[data-key="' + key + '"]').boundingBox();
        return { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) };
      };
      const a = { ...(await point('gas')), id: 1 },
        b = { ...(await point('left')), id: 2 };
      await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [a, b] });
      await p.waitForFunction(() => +document.querySelector('#speed').innerText > 10);
      assert.equal(await el('[data-down=true]').count(), 2);
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await p.evaluate(() => window.dispatchEvent(new Event('blur')));
      assert.equal(await el('[data-down=true]').count(), 0);
      assert.equal(await el('#app').getAttribute('data-state'), 'pause');
    },
    { width: 385, height: 790, touch: true }
  ));
test('Standard gamepad input and disconnect are handled in a browser simulation', () =>
  withPage(async ({ p, go, el }) => {
    await p.addInitScript(() => {
      window.testPad = null;
      Object.defineProperty(navigator, 'getGamepads', { value: () => [window.testPad] });
    });
    await go();
    await p.bringToFront();
    await p.evaluate(() => {
      window.testPad = {
        mapping: 'standard',
        connected: true,
        axes: [0.43],
        buttons: Array.from({ length: 16 }, (_, i) => ({
          pressed: i === 7,
          value: i === 7 ? 1 : 0,
        })),
      };
    });
    await p.waitForFunction(() => +document.querySelector('#speed').innerText > 10);
    await p.evaluate(() => {
      window.testPad = null;
    });
    await el('[data-state=pause]').waitFor();
  }));

test('sector practice restores entry state, reports a gap and never posts a score', () =>
  withPage(
    async ({ p, el, go, click, text, check }) => {
      const posts = [];
      p.on('request', (req) => {
        if (req.method() === 'POST' && /\/api\/(amber|lab)$/.test(req.url())) posts.push(req.url());
      });
      await go();
      await click('#practice');
      assert.equal(await el('button[data-section]').count(), 6);
      await click('button[data-section="4"]');
      assert.equal(await el('#app').getAttribute('data-state'), 'armed');
      assert.match(await text('#lap'), /LAP 2 \/ S2/i);
      assert.equal(await text('#clock'), '0:00.00');
      const initial = await text('#speed');
      assert.ok(+initial > 50);
      await p.keyboard.down('w');
      await el('[data-state=run]').waitFor();
      await p.keyboard.press('p');
      await click('#reset');
      await p.keyboard.up('w');
      assert.equal(await text('#speed'), initial);
      assert.equal(await text('#clock'), '0:00.00');
      await p.keyboard.down('w');
      await el('#report').waitFor();
      await p.keyboard.up('w');
      assert.match(await text('#runTime'), /^0:\d\d\.\d\d$/);
      assert.match(await text('#splitSheet'), /[+−±]\d+\.\d{2}/);
      assert.equal(await el('#save').isDisabled(), true);
      assert.match(await el('#best').textContent(), /—/);
      await click('#nextSector');
      assert.match(await text('#lap'), /LAP 2 \/ S3/i);
      await click('#leave');
      assert.equal(await el('#app').getAttribute('data-state'), 'idle');
      assert.equal(posts.length, 0);
      await check();
    },
    { fast: true }
  ));

test('practice is reachable at small touch sizes and remains unranked', () =>
  withPage(
    async ({ p, el, go, text, check }) => {
      await go('sk');
      for (const [width, height] of [
        [320, 640],
        [390, 825],
        [825, 390],
      ]) {
        await p.setViewportSize({ width, height });
        await el('#practice').tap();
        await check();
        await el('button[data-section="2"]').tap();
        assert.equal(await text('#clock'), '0:00.00');
        await el('[data-key=gas]').tap();
        await el('[data-state=run]').waitFor();
        await el('#pause').tap();
        await el('#leave').tap();
        await check();
        assert.equal(await el('#save').isDisabled(), true);
      }
    },
    { width: 390, height: 825, touch: true }
  ));

function preventWebGL() {
  const request = HTMLCanvasElement.prototype.getContext;
  window.probes = 0;
  HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
    if (kind === 'webgl2') {
      window.probes++;
      return null;
    }
    return request.call(this, kind, ...args);
  };
  // Check that an imported ghost is drawn on the main surface, beyond
  // merely adding a dot to the course map.
  window.sawGhost = false;
  const draw = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function (...args) {
    if (this.canvas.id === 'view' && this.globalAlpha < 1) window.sawGhost = true;
    return draw.apply(this, args);
  };
}

test('absent WebGL uses Canvas for three complete demo runs, replay ghost and a timed race', () =>
  withPage(
    async ({ p, el, go, click, text, file, check }) => {
      const { makeRoad, replay, clock } = await import('../src/race.ts');
      const { trace } = await import('../src/timing.ts');
      await p.addInitScript(preventWebGL);
      await go();
      assert.equal(await el('#app').getAttribute('data-renderer'), '2d');
      assert.ok(await p.evaluate(() => window.probes > 0));
      assert.match(await el('#viewNote').textContent(), /unavailable/);
      const posts = [];
      p.on('request', (req) => {
        if (req.method() === 'POST') posts.push(req.url());
      });
      for (let i = 0; i < 3; i++) {
        await el('#track').selectOption(String(i));
        await check();
        const artwork = await p.evaluate(() => {
          const canvas = document.querySelector('#view');
          const ctx = canvas.getContext('2d');
          const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
          let orange = 0,
            road = 0;
          for (let j = 0; j < pixels.length; j += 4) {
            if (pixels[j] > 240 && pixels[j + 1] > 60 && pixels[j + 1] < 90 && pixels[j + 2] < 47)
              orange++;
            if (pixels[j + 2] < 110 && pixels[j + 2] > 48 && pixels[j + 1] < 110) road++;
          }
          return orange > 25 && road > pixels.length * 0.008;
        });
        assert.ok(artwork);
        await click('#demo');
        await el('#finish').waitFor();
        const saved = await file('#save');
        const data = JSON.parse(saved.buffer);
        assert.equal(data.track, i);
        const drive = trace(makeRoad(i));
        assert.equal(
          data.inputs,
          Array.from(drive.keys.subarray(0, drive.finish.tick), (n) => n.toString(16)).join('')
        );
        assert.equal(await text('#time'), clock(replay(i, data.inputs).tick));
        assert.match(await el('#best').textContent(), /—/);
        if (i === 2) {
          await el('#file').setInputFiles({ ...saved, mimeType: 'application/json' });
          await p.waitForFunction(() =>
            document.querySelector('#personal').textContent.includes('Imported ghost')
          );
        }
      }
      assert.equal(posts.length, 0);
      await click('#go');
      await p.keyboard.down('w');
      await p.keyboard.down('d');
      await p.waitForFunction(() => window.sawGhost);
      await p.keyboard.up('d');
      await el('#finish').waitFor();
      await p.keyboard.up('w');
      await p.waitForFunction(() =>
        document.getElementById('verification').innerText.includes('Server matched')
      );
      assert.equal(posts.length, 1);
    },
    { fast: true }
  ));

test('the 2D URL avoids a GPU probe and touch steering can launch a practice sector', () =>
  withPage(
    async ({ p, el, go, text, click, check }) => {
      await p.addInitScript(preventWebGL);
      await go('sk', '2d');
      assert.equal(await p.evaluate(() => window.probes), 0);
      assert.equal(await el('#app').getAttribute('data-renderer'), '2d');
      assert.match(await text('#tip'), /zhora/);
      await click('#keySettings summary');
      await el('#overhead').press('Enter');
      assert.equal(await el('#overhead').getAttribute('aria-pressed'), 'true');
      assert.match(await text('#viewNote'), /nedostupné/);
      await click('#keySettings summary');
      for (const [width, height] of [
        [320, 640],
        [390, 824],
        [825, 390],
      ]) {
        await p.setViewportSize({ width, height });
        await check();
        await el('#track').selectOption('2');
        await el('#practice').tap();
        await el('button[data-section="1"]').tap();
        assert.equal(await text('#clock'), '0:00.00');
        const pad = await p.context().newCDPSession(p);
        const fingers = await Promise.all(
          ['gas', 'left'].map(async (key, id) => {
            const rect = await el('[data-key=' + key + ']').boundingBox();
            return { id, x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
          })
        );
        await pad.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: fingers });
        await el('#app[data-state=run]').waitFor();
        await p.waitForFunction(() => document.querySelector('#clock').textContent !== '0:00.00');
        assert.equal(await el('[data-down=true]').count(), 2);
        await pad.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await pad.detach();
        await el('#pause').tap();
        await el('#leave').tap();
        await check();
      }
    },
    { touch: true, width: 390, height: 824 }
  ));

test('losing a live WebGL context retains the practice sector, clock and keyboard input', (t) =>
  withPage(async ({ p, el, go, click, text, check }) => {
    await go('sk');
    const supported = await p.evaluate(
      () =>
        !!document.querySelector('#view').getContext('webgl2')?.getExtension('WEBGL_lose_context')
    );
    if (!supported) return t.skip('WEBGL_lose_context is unavailable on this test driver');
    assert.equal(await el('#app').getAttribute('data-renderer'), '3d');
    await click('#practice');
    await click('button[data-section="1"]');
    await p.keyboard.down('ArrowUp');
    await p.waitForFunction(() => document.querySelector('#clock').textContent > '0:00.20');
    const before = await text('#clock');
    await p.evaluate(() =>
      document
        .querySelector('#view')
        .getContext('webgl2')
        .getExtension('WEBGL_lose_context')
        .loseContext()
    );
    await el('#app[data-renderer="2d"]').waitFor();
    await p.waitForFunction((prev) => document.querySelector('#clock').textContent > prev, before);
    assert.ok(await el('#power').evaluate((el) => el.classList.contains('on')));
    await p.keyboard.up('ArrowUp');
    await p.keyboard.press('p');
    const paused = await text('#clock');
    assert.equal(await el('#app').getAttribute('data-section'), '1');
    assert.equal(await el('#app').getAttribute('data-state'), 'pause');
    assert.match(await el('#viewNote').textContent(), /pokračuje v 2D/);
    assert.ok(await p.evaluate(() => !!document.querySelector('#view').getContext('2d')));
    await click('#keySettings summary');
    for (const kind of ['3d', '2d', '3d']) {
      await el('#overhead').press('Enter');
      assert.equal(await el('#app').getAttribute('data-renderer'), kind);
      assert.equal(await text('#clock'), paused);
      assert.equal(await el('#view').count(), 1);
    }
    await check();
    await click('#keySettings summary');
    await p.keyboard.press('r');
    assert.equal(await text('#clock'), '0:00.00');
    assert.equal(await el('#app').getAttribute('data-state'), 'armed');
  }));
