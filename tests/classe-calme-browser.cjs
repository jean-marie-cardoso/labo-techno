// Real Firefox/Chromium regression checks. No request reaches the relay.
// Install Playwright + its browsers, or set PLAYWRIGHT_MODULE,
// PLAYWRIGHT_BROWSERS_PATH and optionally CHROMIUM_EXECUTABLE.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const playwright = require(process.env.PLAYWRIGHT_MODULE || process.env.PLAYWRIGHT_PACKAGE || 'playwright');
const bridge = path.resolve(__dirname, '../public/classe-calme.js');
const origin = 'https://jean-marie-cardoso.github.io';
const activity = origin + '/labo-techno/5/07/';
const baseState = { type: 'state', v: 1, active: true, alarm: true, mode: 'cover', pulse: false,
  message: 'MOINS DE BRUIT, MERCI.', remainingMs: 35000, notice: null, timer: null, correction: false };
const browsers = (process.env.BROWSERS || 'firefox,chromium').split(',').map(value => value.trim()).filter(Boolean);

async function fixture(browser, run) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const errors = [], requests = [];
  page.on('pageerror', error => errors.push(error.message));
  await context.addInitScript(() => {
    window.__sockets = [];
    window.__testOnline = true;
    Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => window.__testOnline });
    Math.random = () => .5;
    window.WebSocket = class TestWebSocket extends EventTarget {
      static CONNECTING = 0; static OPEN = 1; static CLOSING = 2; static CLOSED = 3;
      constructor(url) { super(); this.url = url; this.readyState = 0; this.closed = false; window.__sockets.push(this); }
      emit(type, value) { const event = type === 'message' ? new MessageEvent(type, { data: JSON.stringify(value) }) : new Event(type); this['on' + type]?.call(this, event); this.dispatchEvent(event); }
      open() { this.readyState = 1; this.emit('open'); }
      close() { this.closed = true; this.readyState = 3; this.emit('close'); }
    };
  });
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.href === activity) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: '<!doctype html><meta charset="utf-8"><title>Classe calme browser fixture</title><script defer src="../../classe-calme.js"></script><main id="activity"><h1>Activité 5/07</h1><button id="fullscreen" onclick="document.getElementById(\'activity\').requestFullscreen()">Plein écran</button></main>' });
    if (url.origin === origin && url.pathname === '/labo-techno/classe-calme.js') return route.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(bridge, 'utf8') });
    requests.push(url.href);
    return route.abort();
  });
  await page.clock.install({ time: new Date('2026-12-15T10:00:00Z') });
  try {
    await page.goto(activity);
    await page.waitForFunction(() => window.__sockets.length === 1);
    const api = {
      page,
      count: () => page.evaluate(() => window.__sockets.length),
      last: () => page.evaluate(() => { const socket = window.__sockets.at(-1); return { url: socket.url, closed: socket.closed, state: socket.readyState }; }),
      open: () => page.evaluate(() => window.__sockets.at(-1).open()),
      send: value => page.evaluate(value => window.__sockets.at(-1).emit('message', value), value),
      advance: ms => page.clock.fastForward(ms),
      offline: () => page.evaluate(() => { window.__testOnline = false; window.dispatchEvent(new Event('offline')); }),
      online: () => page.evaluate(() => { window.__testOnline = true; window.dispatchEvent(new Event('online')); }),
      hide: () => page.evaluate(() => window.dispatchEvent(new Event('pagehide'))),
      show: () => page.evaluate(() => window.dispatchEvent(new Event('pageshow'))),
      signal: () => page.evaluate(() => {
        const host = document.getElementById('labo-classe-calme');
        const signal = host?.shadowRoot?.querySelector('.signal');
        const timer = host?.shadowRoot?.querySelector('.timer');
        return { visible: Boolean(host && getComputedStyle(host).display !== 'none' && signal && !signal.hidden),
          color: signal ? getComputedStyle(signal).backgroundColor : null,
          timerVisible: Boolean(host && getComputedStyle(host).display !== 'none' && timer && !timer.hidden),
          timerText: timer?.textContent,
          bounds: signal?.getBoundingClientRect().toJSON(), fullscreen: Boolean(document.fullscreenElement) };
      })
    };
    await run(api);
    assert.deepEqual(errors, [], 'no browser JavaScript error');
    assert.deepEqual(requests, [], 'no relay, correction, or other network request');
  } finally { await context.close(); }
}

for (const name of browsers) {
  test('Classe calme in real ' + name, { timeout: 90000 }, async t => {
    assert.ok(playwright[name], 'supported browser: ' + name);
    const launch = { headless: true };
    if (name === 'chromium' && process.env.CHROMIUM_EXECUTABLE) launch.executablePath = process.env.CHROMIUM_EXECUTABLE;
    const browser = await playwright[name].launch(launch);
    try {
      await t.test('CONNECTING without any server state is retried', () => fixture(browser, async f => {
        await f.advance(14900); assert.equal(await f.count(), 1);
        await f.advance(200); assert.equal((await f.last()).closed, true);
        await f.advance(1100); assert.equal(await f.count(), 2);
      }));
      await t.test('OPEN without any server state is retried', () => fixture(browser, async f => {
        await f.open();
        await f.advance(14900); assert.equal(await f.count(), 1);
        await f.advance(200); assert.equal((await f.last()).closed, true);
        await f.advance(1100); assert.equal(await f.count(), 2);
      }));
      await t.test('malformed states do not disable the first-state deadline', () => fixture(browser, async f => {
        await f.open(); await f.advance(5000); await f.send({ ...baseState, remainingMs: 'invalid' });
        await f.advance(10100); assert.equal((await f.last()).closed, true);
        await f.advance(1100); assert.equal(await f.count(), 2);
      }));
      await t.test('an expired but valid state completes the handshake without polling', () => fixture(browser, async f => {
        await f.open(); await f.send({ ...baseState, remainingMs: 0 });
        await f.advance(3600000); assert.equal(await f.count(), 1);
      }));
      await t.test('an inactive classroom causes no polling for one hour', () => fixture(browser, async f => {
        await f.open(); await f.send({ ...baseState, active: false, alarm: false });
        await f.advance(3600000); assert.equal(await f.count(), 1);
      }));
      await t.test('a classroom without visible information causes no polling', () => fixture(browser, async f => {
        await f.open(); await f.send({ ...baseState, alarm: false, remainingMs: 100 });
        await f.advance(3600000); assert.equal(await f.count(), 1);
      }));
      await t.test('a stalled alert expires and reconnects for a fresh state', () => fixture(browser, async f => {
        await f.open(); await f.send({ ...baseState, remainingMs: 100 });
        assert.equal((await f.signal()).visible, true);
        await f.advance(101); assert.equal((await f.signal()).visible, false);
        await f.advance(1100); assert.equal(await f.count(), 2);
        await f.open(); await f.send(baseState); assert.equal((await f.signal()).visible, true);
      }));
      await t.test('regular server states keep a single connection', () => fixture(browser, async f => {
        await f.open(); await f.send(baseState);
        for (let i = 0; i < 12; i++) { await f.advance(15000); await f.send(baseState); }
        assert.equal(await f.count(), 1); assert.equal((await f.signal()).visible, true);
      }));
      await t.test('offline cancels connection deadlines until online', () => fixture(browser, async f => {
        await f.offline(); await f.advance(120000);
        assert.equal(await f.count(), 1); assert.equal((await f.last()).closed, true);
        await f.online(); assert.equal(await f.count(), 2);
      }));
      await t.test('pagehide cancels deadlines until pageshow', () => fixture(browser, async f => {
        await f.hide(); await f.advance(120000);
        assert.equal(await f.count(), 1); assert.equal((await f.last()).closed, true);
        await f.show(); assert.equal(await f.count(), 2);
      }));
      await t.test('suspending an active alert cancels recovery work', () => fixture(browser, async f => {
        await f.open(); await f.send({ ...baseState, remainingMs: 100 });
        await f.hide(); await f.advance(120000);
        assert.equal(await f.count(), 1); assert.equal((await f.signal()).visible, false);
      }));
      await t.test('red cover, notice, timer and fullscreen remain visible', () => fixture(browser, async f => {
        await f.open(); await f.send(baseState);
        let s = await f.signal(); assert.equal(s.visible, true); assert.equal(s.color, 'rgb(184, 18, 32)');
        assert.equal(s.bounds.width, 1280); assert.equal(s.bounds.height, 800);
        assert.match((await f.last()).url, /activity=5%2F07/);
        if (process.env.SCREENSHOT_DIR) { fs.mkdirSync(process.env.SCREENSHOT_DIR, { recursive: true }); await f.page.screenshot({ path: path.join(process.env.SCREENSHOT_DIR, name + '-red.png') }); }
        await f.send({ ...baseState, alarm: false, notice: { text: 'Écoutez la consigne.', remainingMs: 5000 }, timer: { state: 'running', remainingMs: 5000 } });
        s = await f.signal(); assert.equal(s.visible, true); assert.equal(s.color, 'rgb(8, 102, 75)'); assert.equal(s.timerVisible, true); assert.match(s.timerText, /Temps restant/);
        await f.send(baseState); await f.page.locator('#fullscreen').click();
        await f.page.waitForFunction(() => Boolean(document.fullscreenElement));
        s = await f.signal(); assert.equal(s.visible, true); assert.equal(s.fullscreen, true);
        assert.ok(s.bounds.width >= 1280); assert.ok(s.bounds.height > 0);
      }));
      console.log(JSON.stringify({ browser: name, version: browser.version(), scenarios: 12, liveRequests: 0 }));
    } finally { await browser.close(); }
  });
}
