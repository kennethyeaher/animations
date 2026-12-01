const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const { after, before, test } = require('node:test');
const { chromium } = require('playwright');

const url = pathToFileURL(resolve(__dirname, '../index.html')).href;
let browser;

before(async () => {
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || undefined });
});

after(async () => {
  await browser?.close();
});

async function openDemo(t, viewport = { width: 1440, height: 900 }, deviceScaleFactor = 1) {
  const page = await browser.newPage({ viewport, deviceScaleFactor, reducedMotion: 'reduce' });
  t.after(() => page.close());
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  t.after(() => assert.deepEqual(errors, []));
  await page.route('https://fonts.googleapis.com/**', (route) => route.abort());
  await page.addInitScript(() => {
    let timestamp = 0;
    let nextId = 0;
    const pending = new Map();

    window.requestAnimationFrame = (callback) => {
      const id = ++nextId;
      pending.set(id, callback);
      return id;
    };
    window.cancelAnimationFrame = (id) => pending.delete(id);
    window.tick = (frames = 1, frameMilliseconds = 20) => {
      for (let i = 0; i < frames; i += 1) {
        timestamp += frameMilliseconds;
        const callbacks = [...pending.values()];
        pending.clear();
        callbacks.forEach((callback) => callback(timestamp));
      }
    };
    window.pendingFrames = () => pending.size;
  });
  await page.goto(url);
  return page;
}

const position = (page) => page.locator('#animate').evaluate((ball) => {
  const transform = new DOMMatrix(getComputedStyle(ball).transform);
  return { x: transform.m41, y: transform.m42 };
});

test('Start, Pause, resume and Reset control a single frame loop', async (t) => {
  const page = await openDemo(t);
  assert.equal(await page.title(), 'Ricochet | Homework 12');
  const initial = await position(page);
  const start = page.getByRole('button', { name: 'Start' });
  const pause = page.getByRole('button', { name: 'Pause' });

  await start.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => window.pendingFrames()), 1);
  assert.equal(await page.locator('#status').innerText(), 'PLAYING');
  await page.evaluate(() => window.tick(10));
  const running = await position(page);
  assert.ok(running.x > initial.x && running.y > initial.y);

  await pause.click();
  await page.evaluate(() => window.tick(20));
  assert.equal(await page.evaluate(() => window.pendingFrames()), 0);
  assert.deepEqual(await position(page), running);
  assert.equal(await page.locator('#status').innerText(), 'PAUSED');

  await start.click();
  await page.evaluate(() => window.tick());
  assert.deepEqual(await position(page), running);
  await page.evaluate(() => window.tick());
  assert.ok((await position(page)).x > running.x);

  await page.locator('#speed').focus();
  await page.keyboard.press('End');
  await page.getByRole('button', { name: 'Reset' }).click();
  assert.deepEqual(await position(page), initial);
  assert.equal(await page.locator('#speed-value').innerText(), '1.00×');
  assert.equal(await page.locator('#wall-hits').innerText(), '00');
  assert.equal(await page.evaluate(() => window.pendingFrames()), 0);
});

test('each axis reflects and every sampled ball stays inside the field', async (t) => {
  const page = await openDemo(t, { width: 375, height: 920 });
  await page.getByRole('button', { name: 'Start' }).click();
  const evidence = await page.evaluate(() => {
    const ball = document.querySelector('#animate');
    const field = document.querySelector('#container').getBoundingClientRect();
    let prior = ball.getBoundingClientRect();
    let reversedX = false;
    let reversedY = false;
    let inside = true;

    for (let frame = 0; frame < 190; frame += 1) {
      window.tick();
      const next = ball.getBoundingClientRect();
      reversedX ||= next.left < prior.left;
      reversedY ||= next.top < prior.top;
      inside &&= next.left >= field.left && next.right <= field.right
        && next.top >= field.top && next.bottom <= field.bottom;
      prior = next;
    }

    return { reversedX, reversedY, inside };
  });
  assert.deepEqual(evidence, { reversedX: true, reversedY: true, inside: true });
  assert.ok(Number(await page.locator('#wall-hits').innerText()) >= 3);
});

test('the keyboard speed control doubles the distance at 2×', async (t) => {
  const page = await openDemo(t);
  const initial = await position(page);
  await page.getByRole('button', { name: 'Start' }).click();
  await page.evaluate(() => window.tick(6));
  const normal = (await position(page)).x - initial.x;

  await page.getByRole('button', { name: 'Reset' }).click();
  await page.getByRole('slider', { name: 'Speed' }).focus();
  await page.keyboard.press('End');
  assert.equal(await page.locator('#speed-value').innerText(), '2.00×');
  await page.getByRole('button', { name: 'Start' }).click();
  await page.evaluate(() => window.tick(6));
  assert.ok(Math.abs((await position(page)).x - initial.x - 2 * normal) < 0.01);
});

test('resizing a paused demo preserves its position inside the mobile field', async (t) => {
  const page = await openDemo(t);
  await page.getByRole('button', { name: 'Start' }).click();
  await page.evaluate(() => window.tick(60));
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.setViewportSize({ width: 320, height: 900 });
  await page.waitForFunction(() => {
    const ball = document.querySelector('#animate').getBoundingClientRect();
    const field = document.querySelector('#container').getBoundingClientRect();
    return ball.right <= field.right && document.documentElement.scrollWidth === 320;
  }, null, { polling: 20 });
  assert.equal(await page.locator('#status').innerText(), 'PAUSED');
});

test('Step advances exactly one 60 Hz frame without starting playback', async (t) => {
  const page = await openDemo(t);
  const initial = await position(page);
  const step = page.getByRole('button', { name: 'Step 1 frame' });
  await step.focus();
  await page.keyboard.press('Space');

  assert.ok(Math.abs((await position(page)).x - initial.x - 245 / 60) < 0.01);
  assert.equal(await page.locator('#status').innerText(), 'PAUSED');
  assert.equal(await page.evaluate(() => window.pendingFrames()), 0);

  const start = page.getByRole('button', { name: 'Start' });
  await start.click();
  assert.equal(await step.getAttribute('aria-disabled'), 'true');
  const playing = await position(page);
  await step.focus();
  await page.keyboard.press('Enter');
  assert.deepEqual(await position(page), playing);
  assert.equal(await page.evaluate(() => window.pendingFrames()), 1);
});

test('the same elapsed time produces the same wall contacts across frame rates', async (t) => {
  const page = await openDemo(t);
  const playFor = async (frames, frameMilliseconds) => {
    await page.getByRole('button', { name: 'Start' }).click();
    await page.evaluate(([frames, ms]) => window.tick(frames + 1, ms), [frames, frameMilliseconds]);
    await page.getByRole('button', { name: 'Pause' }).click();
    return page.evaluate(() => ({ hits: motion.hits, x: motion.x, y: motion.y, path: [...pathPoints] }));
  };

  const fast = await playFor(700, 10);
  await page.getByRole('button', { name: 'Reset' }).click();
  const slow = await playFor(175, 40);

  assert.ok(slow.hits >= 4);
  assert.equal(fast.hits, slow.hits);
  assert.ok(Math.abs(fast.x - slow.x) < 1e-8 && Math.abs(fast.y - slow.y) < 1e-8);
  for (const [index, point] of fast.path.entries()) {
    const other = slow.path[index];
    assert.equal(point.contact, other.contact);
    assert.ok(Math.abs(point.x - other.x) < 1e-8 && Math.abs(point.y - other.y) < 1e-8);
    if (point.contact) assert.ok([point.x, point.y].some((axis) => axis === 0 || axis === 1));
  }
  assert.equal(fast.path.length, slow.path.length);
});

test('a corner counts both walls while recording a single contact point', async (t) => {
  const page = await openDemo(t);
  const result = await page.evaluate(() => {
    motion.x = bounds.x - motion.vx / 120;
    motion.y = bounds.y - motion.vy / 120;
    document.querySelector('#step').click();
    return { hits: motion.hits, path: [...pathPoints], vx: motion.vx, vy: motion.vy };
  });
  assert.equal(result.hits, 2);
  assert.equal(result.path.length, 2);
  assert.deepEqual(result.path[1], { x: 1, y: 1, contact: true });
  assert.ok(result.vx < 0 && result.vy < 0);
});

test('the path survives pause and resize, can be hidden, and clears on Reset', async (t) => {
  const page = await openDemo(t, { width: 1440, height: 900 }, 2);
  const toggle = page.getByRole('checkbox', { name: 'Show path' });
  const canvas = page.locator('#path');
  const drawn = () => canvas.evaluate((node) => {
    const pixels = node.getContext('2d').getImageData(0, 0, node.width, node.height).data;
    return pixels.some((value, index) => index % 4 === 3 && value > 0);
  });

  assert.equal(await canvas.isHidden(), true);
  await page.getByRole('button', { name: 'Start' }).click();
  await page.evaluate(() => window.tick(2000));
  await page.getByRole('button', { name: 'Pause' }).click();
  assert.equal(await page.evaluate(() => pathPoints.length), 16);

  await toggle.check();
  assert.equal(await canvas.isVisible(), true);
  assert.equal(await drawn(), true);
  await page.setViewportSize({ width: 375, height: 980 });
  await page.waitForFunction(() => document.querySelector('#path').width === 686, null, { polling: 20 });
  assert.equal(await drawn(), true);

  await toggle.uncheck();
  assert.equal(await canvas.isHidden(), true);
  await toggle.check();
  assert.equal(await drawn(), true);
  await page.getByRole('button', { name: 'Reset' }).click();
  assert.equal(await toggle.isChecked(), true);
  assert.equal(await drawn(), false);
});
