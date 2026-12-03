const { chromium } = require('/opt/npm-tools/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=/home/claude/maqam/test/tone147.wav', '--autoplay-policy=no-user-gesture-required'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ['microphone'] })).newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8123/#lessons'); await p.waitForTimeout(600);
  // count audio nodes created
  await p.evaluate(() => { window.__nodes = 0; const P = (window.AudioContext).prototype; ['createOscillator', 'createBufferSource'].forEach(k => { const o = P[k]; P[k] = function () { window.__nodes++; return o.apply(this, arguments); }; }); });
  const nlessons = await p.$$eval('[data-lesson]', e => e.length); let silent = [];
  for (let i = 0; i < nlessons; i++) {
    await p.click('#tabs button[data-v=lessons]'); await p.click(`[data-lesson="${i}"]`); await p.waitForTimeout(150);
    if (!(await p.$eval('#sheet', e => e.classList.contains('on')))) continue; // locked
    const btns = await p.$$('#pane [data-playx], #pane [data-ping], #pane [data-open]');
    for (const bt of btns.slice(0, 6)) { const before = await p.evaluate(() => window.__nodes); const t = await bt.textContent(); const isOpen = await bt.getAttribute('data-open'); await bt.click().catch(() => { }); await p.waitForTimeout(700); const after = await p.evaluate(() => window.__nodes); if (!isOpen && after === before) silent.push('lesson' + i + ':' + t.trim().slice(0, 20)); if (isOpen) { await p.click('[data-close]'); await p.click(`[data-lesson="${i}"]`).catch(() => { }); await p.waitForTimeout(150); } }
    await p.click('[data-close]').catch(() => { });
  }
  // library: open all maqamat, press play buttons, check highlight
  await p.click('#tabs button[data-v=lib]'); const ids = await p.$$eval('#libList [data-open]', e => e.map(x => x.dataset.open)); let hl = 0;
  for (const id of ids) { await p.click(`#libList [data-open="${id}"]`); await p.waitForTimeout(100); await p.click('#pane [data-playx$=":scale"]'); await p.waitForTimeout(1500); hl += await p.$$eval('#pane .deg.play', e => e.length); await p.click('[data-close]'); }
  // settings chips
  await p.click('#qChip'); for (const sel of ['[data-inst=pure]', '[data-inst=singer]', '[data-inst=voice]', '[data-dvol=low]', '[data-tol=mid]', '[data-preset="220"]']) { await p.click(sel); await p.waitForTimeout(250); } await p.click('[data-close]');
  // ear: every quiz type
  await p.click('#tabs button[data-v=ear]'); for (const qt of ['maqam', 'jins', 'pitch', 'branch']) { await p.click(`[data-qt=${qt}]`); await p.click('[data-q=new]'); await p.waitForTimeout(300); await p.click('.opt >> nth=0'); await p.waitForTimeout(200); }
  // train: new exercises
  await p.click('#tabs button[data-v=train]'); for (const ex of ['holds', 'modul']) { await p.selectOption('#tEx', ex); await p.click('#bListen'); await p.waitForTimeout(1500); await p.click('#bListen'); }
  await p.selectOption('#tMaqam', 'shuri'); await p.selectOption('#tEx', 'modul'); const note = await p.textContent('#trainNote');
  console.log('lessons:', nlessons, '| buttons without sound:', silent.length ? silent : 'none', '| maqamat opened:', ids.length, '| degree highlights seen:', hl, '\nmodul note:', note.slice(0, 90), '\nERRORS:', errs.length ? errs : 'none');
  await b.close();
})();
