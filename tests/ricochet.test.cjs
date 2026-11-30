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

async function openDemo(t, viewport = { width: 1440, height: 900 }) {
  const page = await browser.newPage({ viewport, reducedMotion: 'reduce' });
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
    window.tick = (frames = 1) => {
      for (let i = 0; i < frames; i += 1) {
        timestamp += 20;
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
