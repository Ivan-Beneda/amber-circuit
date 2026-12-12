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
    const go = async (lang = 'en') => {
      await page.goto(base + '?lang=' + lang, { waitUntil: 'domcontentloaded' });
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
