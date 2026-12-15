/* Diagnostic local : aucun envoi de données, aucune commande à la classe. */
(() => {
  'use strict';
  if (window.ClasseCalmeDiagnostic) return;

  let api = null, dialog = null, content = null, testDialog = null;
  let fields = null, feedback = null, reportArea = null, reportLabel = null, reconnectButton = null;
  let refreshTimer = null, testTimer = null, testCountdown = null, testReadout = null;
  let opened = false, testOpened = false, copying = false, previousFocus = null;
  let localTest = 'non effectué';

  const styles = `
    .ccdiag,.cctest{box-sizing:border-box;font:14px/1.45 Arial,Helvetica,sans-serif;color:#193e35;text-align:left}
    .ccdiag *,.cctest *{box-sizing:border-box}
    .ccdiag h2{margin:0;font-size:19px;line-height:1.25;color:#193e35}
    .ccdiag .ccdiag-heading{display:flex;align-items:center;justify-content:space-between;gap:14px;margin-bottom:16px}
    .ccdiag button,.cctest button{display:inline-block;font:600 14px/1.25 Arial,Helvetica,sans-serif;min-height:40px;padding:10px 12px;border:1px solid #9db8a8;border-radius:8px;background:#fff;color:#193e35;cursor:pointer}
    .ccdiag button:focus-visible,.cctest button:focus-visible,.ccdiag textarea:focus-visible{outline:3px solid #d99016;outline-offset:3px}
    .ccdiag button:disabled{opacity:.55;cursor:default}
    .ccdiag .ccdiag-close{flex:none;padding:6px 11px;font-size:22px;line-height:1}
    .ccdiag dl{display:grid;grid-template-columns:1fr 1.15fr;gap:8px 14px;margin:0 0 16px}
    .ccdiag dt{margin:0;color:#52675c}
    .ccdiag dd{margin:0;font-weight:600;overflow-wrap:anywhere}
    .ccdiag .ccdiag-actions{display:flex;flex-wrap:wrap;gap:8px}
    .ccdiag .ccdiag-primary{background:#285c43;color:white;border-color:#285c43}
    .ccdiag .ccdiag-hint{margin:12px 0 0;font-size:12px;color:#52675c}
    .ccdiag .ccdiag-feedback{font-size:13px;margin:12px 0 0;color:#8b2907}
    .ccdiag .ccdiag-feedback:empty{display:none}
    .ccdiag label{display:block;font-size:12px;margin:12px 0 6px}
    .ccdiag textarea{display:block;width:100%;height:160px;padding:8px;border:1px solid #9db8a8;border-radius:6px;font:12px/1.4 monospace;color:#193e35;background:white;resize:vertical}
    .ccdiag [hidden]{display:none!important}
    .cctest{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;width:100%;min-height:100vh;padding:24px;color:#fff;text-align:center;background:#b81220;forced-color-adjust:none}
    .cctest h2{max-width:22ch;margin:0;font-size:36px;font-size:clamp(28px,6vw,80px);font-weight:900;line-height:1.12;color:#fff}
    .cctest .cctest-clock{font:800 54px/1 Arial,Helvetica,sans-serif;font-variant-numeric:tabular-nums;color:#fff}
    .cctest p{max-width:36ch;margin:0;font-size:16px;color:#fff}
    .cctest button{background:#fff;color:#861018;border:2px solid #fff}
  `;

  function text(value, maximum) {
    return typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, maximum) : null;
  }
  function number(value) { return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.round(value)) : null; }
  function boolean(value) { return typeof value === 'boolean' ? value : null; }
  function safeError(value) {
    const raw = text(value, 500);
    return raw && raw.replace(/\b(?:https?|wss?):\/\/[^\s]+/g, value => {
      try { const url = new URL(value); return url.origin + url.pathname; } catch (_) { return '[adresse]'; }
    }).slice(0, 180);
  }
  function pageAddress() {
    return /^https?:$/.test(location.protocol) ? (location.origin + location.pathname).slice(0, 500) : 'page locale';
  }
  function diagnostic() {
    let snapshot = {}, error = null;
    try { if (api && typeof api.snapshot === 'function') snapshot = api.snapshot() || {}; else error = 'Diagnostic de la liaison indisponible.'; }
    catch (_) { error = 'Lecture de la liaison impossible.'; }
    const display = snapshot.display || {}, timer = snapshot.timer || {};
    // Liste explicite : ni texte du professeur, ni réponse élève, ni jeton.
    return {
      version: text(snapshot.version, 80),
      activity: typeof snapshot.activity === 'string' && /^[a-zA-Z0-9/_-]{1,80}$/.test(snapshot.activity) ? snapshot.activity : null,
      page: pageAddress(),
      userAgent: text(navigator.userAgent, 500),
      connection: text(snapshot.connection, 60),
      online: boolean(snapshot.online),
      validFrames: number(snapshot.validFrames),
      invalidFrames: number(snapshot.invalidFrames),
      lastFrameAgeMs: number(snapshot.lastFrameAgeMs),
      active: boolean(snapshot.active),
      alarm: boolean(snapshot.alarm),
      timerState: text(timer.state, 20),
      timerRemainingMs: number(timer.remainingMs),
      hostVisible: boolean(display.hostVisible),
      signalVisible: boolean(display.signalVisible),
      timerVisible: boolean(display.timerVisible),
      hostAttached: boolean(display.hostAttached),
      containerTag: text(display.containerTag, 60),
      fullscreenTag: text(display.fullscreenTag, 60),
      topElementTag: text(display.topElementTag, 60),
      lastError: error || safeError(snapshot.lastError),
      closeCode: number(snapshot.closeCode),
      localDisplayTest: localTest
    };
  }
  function yes(value) { return value === true ? 'Oui' : value === false ? 'Non' : 'Inconnu'; }
  function connectionLabel(value) {
    const labels = { open: 'Connectée', connected: 'Connectée', connecting: 'Connexion…', closed: 'Coupée', disconnected: 'Coupée', retrying: 'Nouvelle tentative…', offline: 'Hors ligne', suspended: 'Page en pause', unavailable: 'Indisponible', error: 'Erreur de connexion' };
    return labels[value] || value || 'Indisponible';
  }
  function clock(ms) {
    const seconds = Math.ceil(Math.max(0, ms) / 1000);
    return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  }
  function render() {
    if (!opened) return;
    const report = diagnostic();
    fields.activity.textContent = report.activity || 'Non reconnue';
    fields.version.textContent = report.version || 'Inconnue';
    fields.connection.textContent = report.online === false ? 'Hors ligne' : connectionLabel(report.connection);
    fields.active.textContent = report.active === true ? 'Active' : report.active === false ? 'Inactive' : 'Aucun état reçu';
    fields.timer.textContent = report.timerState ? 'Oui · ' + (report.timerRemainingMs === null ? report.timerState : clock(report.timerRemainingMs)) : 'Non';
    fields.timerVisible.textContent = yes(report.timerVisible);
    fields.alarm.textContent = yes(report.alarm);
    fields.signalVisible.textContent = yes(report.signalVisible);
    fields.lastFrame.textContent = report.lastFrameAgeMs === null ? 'Aucun' : 'Il y a ' + Math.floor(report.lastFrameAgeMs / 1000) + ' s';
    fields.frames.textContent = (report.validFrames || 0) + ' valide(s), ' + (report.invalidFrames || 0) + ' refusé(s)';
    fields.error.textContent = report.lastError || 'Aucune';
    reconnectButton.disabled = !api || typeof api.reconnect !== 'function';
  }

  function surface(id, label, full) {
    const element = document.createElement('dialog');
    element.id = id;
    element.setAttribute('role', 'dialog');
    element.setAttribute('aria-label', label);
    element.setAttribute('aria-modal', 'true');
    element.setAttribute('tabindex', '-1');
    const base = 'display:none!important;position:fixed!important;z-index:2147483647!important;visibility:visible!important;opacity:1!important;box-sizing:border-box!important;pointer-events:auto!important;color-scheme:light!important;';
    element.style.cssText = base + (full
      ? 'top:0!important;right:0!important;bottom:0!important;left:0!important;margin:0!important;padding:0!important;width:100vw!important;height:100vh!important;max-width:none!important;max-height:none!important;border:0!important;border-radius:0!important;background:#b81220!important;overflow:auto!important;forced-color-adjust:none!important;'
      : 'top:50%!important;right:auto!important;bottom:auto!important;left:50%!important;transform:translate(-50%,-50%)!important;margin:0!important;padding:20px!important;width:calc(100vw - 28px)!important;max-width:470px!important;max-height:calc(100vh - 28px)!important;overflow:auto!important;border:1px solid #9db8a8!important;border-radius:14px!important;background:#fcfdf9!important;box-shadow:0 8px 55px #142b2355!important;');
    const inner = document.createElement('div');
    inner.className = 'cc-diagnostic-content';
    element.appendChild(inner);
    let root = inner;
    try { if (typeof inner.attachShadow === 'function') root = inner.attachShadow({ mode: 'open' }); } catch (_) { /* Le diagnostic doit aussi fonctionner sans Shadow DOM. */ }
    const style = document.createElement('style');
    style.textContent = styles;
    root.appendChild(style);
    (document.body || document.documentElement).appendChild(element);
    return { element, root };
  }
  function show(element) {
    element.style.setProperty('display', 'block', 'important');
    if (typeof element.showModal === 'function') {
      try { element.showModal(); return; } catch (_) { /* Repli si le dialogue natif est indisponible. */ }
    }
    element.setAttribute('open', '');
    element.focus();
  }
  function hide(element) {
    if (!element) return;
    if (typeof element.close === 'function' && element.open) element.close();
    element.removeAttribute('open');
    element.style.setProperty('display', 'none', 'important');
  }
  function finishTest(result, focus) {
    clearTimeout(testTimer); clearInterval(testCountdown);
    testTimer = testCountdown = null;
    if (testOpened) { testOpened = false; localTest = result; hide(testDialog); }
    if (opened) {
      render();
      if (focus) content.querySelector('[data-action="test"]').focus();
    }
  }
  function close() {
    opened = false;
    clearInterval(refreshTimer); refreshTimer = null;
    finishTest('arrêté', false);
    hide(dialog);
    if (previousFocus && typeof previousFocus.focus === 'function') previousFocus.focus();
  }
  function startTest() {
    if (testOpened) return;
    testOpened = true; localTest = 'en cours';
    testReadout.textContent = '00:30';
    show(testDialog);
    testDialog.querySelector('.cc-diagnostic-content').style.setProperty('min-height', '100%', 'important');
    const start = performance.now();
    testCountdown = setInterval(() => { testReadout.textContent = clock(Math.max(25000, 30000 - (performance.now() - start))); }, 250);
    testTimer = setTimeout(() => finishTest('terminé', true), 5000);
  }
  async function copy() {
    if (copying) return;
    copying = true;
    const value = JSON.stringify(diagnostic(), null, 2);
    reportLabel.hidden = reportArea.hidden = false;
    reportArea.value = value;
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') throw new Error('clipboard');
      await navigator.clipboard.writeText(value);
      feedback.textContent = 'Diagnostic copié.';
    } catch (_) {
      feedback.textContent = 'Sélectionne le texte puis fais Ctrl+C (ou ⌘C sur Mac).';
      if (opened) { reportArea.focus(); reportArea.select(); }
    } finally { copying = false; }
  }
  function mount() {
    if (dialog) return;
    let value = surface('classe-calme-diagnostic', 'Diagnostic Classe calme', false);
    dialog = value.element;
    content = document.createElement('section');
    content.className = 'ccdiag';
    content.innerHTML = '<div class="ccdiag-heading"><h2>Diagnostic Classe calme</h2><button class="ccdiag-close" type="button" aria-label="Fermer">×</button></div><dl><dt>Activité</dt><dd data-field="activity"></dd><dt>Version</dt><dd data-field="version"></dd><dt>Liaison</dt><dd data-field="connection"></dd><dt>Diffusion prof</dt><dd data-field="active"></dd><dt>Chrono reçu</dt><dd data-field="timer"></dd><dt>Chrono affiché</dt><dd data-field="timerVisible"></dd><dt>Alerte reçue</dt><dd data-field="alarm"></dd><dt>Alerte affichée</dt><dd data-field="signalVisible"></dd><dt>Dernier état</dt><dd data-field="lastFrame"></dd><dt>Messages reçus</dt><dd data-field="frames"></dd><dt>Dernière erreur</dt><dd data-field="error"></dd></dl><div class="ccdiag-actions"><button class="ccdiag-primary" type="button" data-action="test">Tester l’écran</button><button type="button" data-action="copy">Copier le diagnostic</button><button type="button" data-action="reconnect">Reconnecter</button></div><p class="ccdiag-hint">Le test rouge dure 5 secondes, seulement sur cet ordinateur.</p><p class="ccdiag-feedback" role="status" aria-live="polite"></p><label hidden>Diagnostic à copier<textarea aria-label="Diagnostic à copier" readonly hidden spellcheck="false"></textarea></label>';
    value.root.appendChild(content);
    fields = {};
    content.querySelectorAll('[data-field]').forEach(element => { fields[element.getAttribute('data-field')] = element; });
    feedback = content.querySelector('.ccdiag-feedback');
    reportArea = content.querySelector('textarea'); reportLabel = content.querySelector('label');
    reconnectButton = content.querySelector('[data-action="reconnect"]');
    content.querySelector('.ccdiag-close').addEventListener('click', close);
    content.querySelector('[data-action="test"]').addEventListener('click', startTest);
    content.querySelector('[data-action="copy"]').addEventListener('click', copy);
    reconnectButton.addEventListener('click', () => {
      try { if (api && typeof api.reconnect === 'function') { api.reconnect(); feedback.textContent = 'Reconnexion demandée.'; render(); } }
      catch (_) { feedback.textContent = 'Reconnexion impossible. Recharge la page.'; }
    });
    dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
    dialog.addEventListener('keydown', event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); } });
    dialog.addEventListener('close', () => { if (opened) close(); });

    value = surface('classe-calme-local-test', 'Test local de l’affichage', true);
    testDialog = value.element;
    const testContent = document.createElement('section');
    testContent.className = 'cctest';
    testContent.innerHTML = '<h2>TEST LOCAL — AFFICHAGE</h2><div class="cctest-clock" role="timer" aria-label="Chrono de démonstration">00:30</div><p>Seulement sur cet ordinateur.<br>Fermeture automatique dans 5 secondes.</p><button type="button">Arrêter le test</button>';
    value.root.appendChild(testContent);
    testReadout = testContent.querySelector('.cctest-clock');
    testContent.querySelector('button').addEventListener('click', () => finishTest('arrêté', true));
    testDialog.addEventListener('cancel', event => { event.preventDefault(); finishTest('arrêté', true); });
    testDialog.addEventListener('keydown', event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); finishTest('arrêté', true); } });
    testDialog.addEventListener('close', () => { if (testOpened) finishTest('arrêté', true); });
    window.addEventListener('pagehide', close);
  }
  function open(value) {
    api = value;
    mount();
    if (opened) { render(); return; }
    previousFocus = document.activeElement;
    opened = true;
    feedback.textContent = '';
    reportLabel.hidden = reportArea.hidden = true;
    render();
    show(dialog);
    content.querySelector('[data-action="test"]').focus();
    refreshTimer = setInterval(render, 1000);
  }
  window.ClasseCalmeDiagnostic = Object.freeze({ open });
})();
