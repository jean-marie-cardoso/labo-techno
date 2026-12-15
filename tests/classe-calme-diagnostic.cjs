// Firefox/Chromium diagnostics checks. All classroom traffic is mocked locally.
// Set PLAYWRIGHT_MODULE, PLAYWRIGHT_BROWSERS_PATH, CHROMIUM_EXECUTABLE as needed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const playwright = require(process.env.PLAYWRIGHT_MODULE || process.env.PLAYWRIGHT_PACKAGE || 'playwright');
const publicRoot = path.resolve(__dirname, '../public');
const origin = 'https://jean-marie-cardoso.github.io';
const activityPath = '/labo-techno/5/08/';
const browsers = (process.env.BROWSERS || 'firefox,chromium').split(',').map(value => value.trim()).filter(Boolean);
const secretQuery = 'DO_NOT_COPY_THIS_QUERY';
const secretHash = 'DO_NOT_COPY_THIS_FRAGMENT';
const pupilAnswer = 'DO_NOT_COPY_THIS_PUPIL_ANSWER';
const state = { type: 'state', v: 1, active: true, alarm: true, mode: 'cover', pulse: false,
  message: 'MESSAGE_NOT_NEEDED_IN_DIAGNOSTIC', remainingMs: 35000,
  notice: { text: 'PRIVATE_CLASSROOM_NOTICE', remainingMs: 15000 },
  timer: { state: 'paused', remainingMs: 90000 }, correction: false };

async function fixture(browser, options, run) {
  if (typeof options === 'function') { run = options; options = {}; }
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const errors = [], external = [], scripts = [];
  page.on('pageerror', error => errors.push(error.message));
  await context.addInitScript(options => {
    window.__sockets = []; window.__sent = []; window.__copies = [];
    window.__clipboardFails = options.clipboardFails;
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      writeText: async text => { if (window.__clipboardFails) throw new Error('clipboard denied'); window.__copies.push(text); }
    } });
    if (options.noShadow) Element.prototype.attachShadow = () => { throw new Error('shadow disabled for local test'); };
    Math.random = () => .5;
    window.WebSocket = class TestWebSocket extends EventTarget {
      static CONNECTING = 0; static OPEN = 1; static CLOSING = 2; static CLOSED = 3;
      constructor(url) { super(); this.url = url; this.readyState = 0; window.__sockets.push(this); }
      emit(type, value) {
        const event = type === 'message' ? new MessageEvent(type, { data: typeof value === 'string' ? value : JSON.stringify(value) }) : new Event(type);
        this['on' + type]?.call(this, event); this.dispatchEvent(event);
      }
      open() { this.readyState = 1; this.emit('open'); }
      send(value) { window.__sent.push(value); }
      close() { this.readyState = 3; this.emit('close'); }
    };
  }, options);
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin === origin && url.pathname === activityPath) return route.fulfill({ contentType: 'text/html; charset=utf-8', body:
      '<!doctype html><meta charset="utf-8"><title>Local pupil diagnostic check</title><script defer src="../../classe-calme.js?v=20261215-2"></script><main><h1>Activité 5/08</h1><input value="' + pupilAnswer + '"></main><footer>Activité locale</footer>' });
    for (const name of ['classe-calme.js', 'classe-calme-diagnostic.js']) {
      if (url.origin === origin && url.pathname === '/labo-techno/' + name) {
        scripts.push(name);
        return route.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(publicRoot, name), 'utf8') });
      }
    }
    external.push(url.origin + url.pathname);
    return route.abort();
  });
  await page.clock.install({ time: new Date('2026-12-15T12:00:00Z') });
  try {
    const query = options.auto ? '?diagnostic=1&token=' + secretQuery + '#' + secretHash : '?token=' + secretQuery + '#' + secretHash;
    await page.goto(origin + activityPath + query);
    await page.waitForFunction(() => window.__sockets.length === 1);
    const api = {
      page, scripts, errors,
      open: () => page.evaluate(() => window.__sockets.at(-1).open()),
      send: value => page.evaluate(value => window.__sockets.at(-1).emit('message', value), value),
      advance: ms => page.clock.fastForward(ms),
      count: () => page.evaluate(() => window.__sockets.length),
      sent: () => page.evaluate(() => window.__sent),
      entry: () => page.getByRole('button', { name: 'Liaison Classe calme', exact: true }),
      dialog: () => page.locator('#classe-calme-diagnostic'),
      report: () => page.getByRole('textbox', { name: 'Diagnostic à copier', exact: true }),
      signal: () => page.evaluate(() => {
        const host = document.getElementById('labo-classe-calme');
        const root = host?.shadowRoot || host;
        const signal = root?.querySelector('.signal'), timer = root?.querySelector('.timer');
        return { visible: Boolean(host && getComputedStyle(host).display !== 'none'), signal: signal && !signal.hidden,
          timer: timer && !timer.hidden, timerText: timer?.textContent };
      })
    };
    await run(api);
    assert.deepEqual(external, [], 'no external or relay HTTP request');
    assert.deepEqual(await api.sent(), [], 'no WebSocket command sent by diagnostic');
    if (!options.expectedRenderError) assert.deepEqual(errors, [], 'no browser JavaScript error');
  } finally { await context.close(); }
}

async function copyReport(f) {
  await f.dialog().getByRole('button', { name: 'Copier le diagnostic', exact: true }).click();
  const report = await f.report().inputValue();
  const parsed = JSON.parse(report);
  for (const secret of [secretQuery, secretHash, pupilAnswer, state.message, state.notice.text]) {
    assert.ok(!report.includes(secret), 'private classroom or pupil content omitted: ' + secret);
  }
  return parsed;
}

for (const name of browsers) {
  test('Classe calme diagnostic in real ' + name, { timeout: 90000 }, async t => {
    const launch = { headless: true };
    if (name === 'chromium' && process.env.CHROMIUM_EXECUTABLE) launch.executablePath = process.env.CHROMIUM_EXECUTABLE;
    const browser = await playwright[name].launch(launch);
    try {
      await t.test('footer lazily opens a single diagnostic module', () => fixture(browser, async f => {
        assert.deepEqual(f.scripts, ['classe-calme.js']);
        await f.entry().click();
        await f.dialog().waitFor({ state: 'visible' });
        assert.deepEqual(f.scripts, ['classe-calme.js', 'classe-calme-diagnostic.js']);
        await f.dialog().getByRole('button', { name: 'Fermer', exact: true }).click();
        await f.entry().click();
        await f.dialog().waitFor({ state: 'visible' });
        assert.equal(f.scripts.filter(value => value === 'classe-calme-diagnostic.js').length, 1);
        assert.equal(await f.count(), 1);
      }));
      await t.test('keyboard shortcut opens the diagnostic', () => fixture(browser, async f => {
        await f.page.keyboard.press('Control+Alt+c');
        await f.dialog().waitFor({ state: 'visible' });
        assert.equal(await f.count(), 1);
      }));
      await t.test('query opens diagnosis and copied report excludes private fields', () => fixture(browser, { auto: true }, async f => {
        await f.dialog().waitFor({ state: 'visible' });
        await f.open(); await f.send(state); await f.advance(1000);
        const report = await copyReport(f);
        assert.match(JSON.stringify(report), /5\/08/);
        assert.match(JSON.stringify(report), /20261215-2/);
        assert.equal(await f.dialog().getByText('Chrono reçu', { exact: true }).isVisible(), true);
        assert.equal(report.active, true);
        assert.equal(report.timerState, 'paused');
        assert.equal(report.timerVisible, true);
        assert.equal(await f.count(), 1);
        if (process.env.SCREENSHOT_DIR) {
          fs.mkdirSync(process.env.SCREENSHOT_DIR, { recursive: true });
          await f.page.screenshot({ path: path.join(process.env.SCREENSHOT_DIR, name + '-diagnostic.png') });
        }
      }));
      await t.test('local red test ends without touching the received timer', () => fixture(browser, async f => {
        await f.open(); await f.send(state); const before = await f.signal();
        await f.entry().click(); await f.dialog().waitFor({ state: 'visible' });
        await f.dialog().getByRole('button', { name: 'Tester l’écran', exact: true }).click();
        await f.page.locator('#classe-calme-local-test').waitFor({ state: 'visible' });
        assert.equal(await f.page.locator('#classe-calme-local-test').getByRole('heading', { name: 'TEST LOCAL — AFFICHAGE', exact: true }).isVisible(), true);
        await f.advance(5100);
        await f.page.locator('#classe-calme-local-test').waitFor({ state: 'hidden' });
        const after = await f.signal();
        assert.deepEqual(after, before, 'local test preserves the actual classroom timer and alarm');
        assert.equal(await f.count(), 1);
      }));
      await t.test('clipboard denial leaves a manually copyable report', () => fixture(browser, { auto: true, clipboardFails: true }, async f => {
        await f.dialog().waitFor({ state: 'visible' });
        await f.open(); await f.send({ ...state, active: false, alarm: false });
        await copyReport(f);
        assert.equal(await f.report().isVisible(), true);
      }));
      await t.test('manual reconnect is the only explicit connection action', () => fixture(browser, { auto: true }, async f => {
        await f.dialog().waitFor({ state: 'visible' });
        await f.open(); await f.send({ ...state, active: false, alarm: false });
        await f.dialog().getByRole('button', { name: 'Reconnecter', exact: true }).click();
        assert.equal(await f.count(), 2);
      }));
      await t.test('a refused frame appears in the report without breaking the connection', () => fixture(browser, { auto: true }, async f => {
        await f.dialog().waitFor({ state: 'visible' });
        await f.open(); await f.send({ ...state, active: false, alarm: false });
        await f.send('{invalid'); await f.advance(1000);
        const report = await copyReport(f);
        assert.equal(report.invalidFrames, 1);
        assert.equal(report.validFrames, 1);
        assert.match(report.lastError, /illisible/);
        assert.equal(await f.dialog().getByText('Message reçu illisible.', { exact: true }).isVisible(), true);
        assert.equal(await f.count(), 1);
      }));
      await t.test('diagnosis remains usable when the browser blocks Shadow DOM', () => fixture(browser, { auto: true, noShadow: true }, async f => {
        await f.dialog().waitFor({ state: 'visible' });
        await f.open(); await f.send(state); await f.advance(1000);
        const report = await copyReport(f);
        assert.equal(report.validFrames, 1);
        assert.equal(report.active, true);
        assert.equal(report.timerState, 'paused');
        assert.equal(report.timerVisible, false);
        assert.match(report.lastError, /Affichage impossible/);
        assert.equal(await f.count(), 1);
      }));
      console.log(JSON.stringify({ browser: name, version: browser.version(), scenarios: 8, externalRequests: 0 }));
    } finally { await browser.close(); }
  });
}
