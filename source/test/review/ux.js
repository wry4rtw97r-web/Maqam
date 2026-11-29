// Reviewer UX pass on 390×844: screenshots of every tab and the v6 screens, horizontal overflow,
// overlapping text boxes, and page errors. node test/review/ux.js
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const fs = require('fs'), path = require('path');
const DIR = __dirname, W = f => path.join(DIR, 'wav', f), URL0 = 'http://localhost:8123/';
const BASE = { healthAck: true, micCheck: { reliable: true, drop: 0, at: 1 }, qarar: 147, tol: 'beg', follow: false, speed: 1, rangeHz: [120, 190, 330], rangeMax: [105, 360] };
const report = [];

async function launch(wav, seed) {
  const args = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'];
  if (wav) args.push('--use-file-for-fake-audio-capture=' + wav + '%noloop');
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, permissions: ['microphone'], hasTouch: true });
  if (seed) await ctx.addInitScript(s => { if (!sessionStorage.getItem('rv')) { localStorage.setItem('maqam-trainer-v1', s); sessionStorage.setItem('rv', '1'); } }, JSON.stringify(seed));
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/net::|Failed to load resource|fonts/.test(m.text())) errs.push('console: ' + m.text()); });
  await p.route('https://everyayah.com/**', r => r.fulfill({ status: 200, body: fs.readFileSync(W('q_phrase.wav')), headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'audio/wav' } }));
  await p.route('https://cdn.islamic.network/**', r => r.abort());
  await p.route('https://api.alquran.cloud/**', r => r.fulfill({ status: 200, body: JSON.stringify({ data: { text: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ' } }), headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' } }));
  return { b, p, errs };
}
const layout = () => {
  const vw = innerWidth, desc = e => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).join('.') : '') + ' «' + (e.textContent || '').trim().slice(0, 28) + '»';
  const vis = e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity !== 0; };
  const inSheetClosed = e => !!e.closest('#sheet') && !document.querySelector('#sheet').classList.contains('on');
  const els = [...document.querySelectorAll('body *')].filter(e => vis(e) && !inSheetClosed(e));
  const clippedBy = e => { let a = e.parentElement; while (a && a !== document.body) { const o = getComputedStyle(a).overflowX; if (o !== 'visible') return a; a = a.parentElement; } return null; };
  const hov = els.filter(e => { const r = e.getBoundingClientRect(); return (r.right > vw + 1 || r.left < -1) && !clippedBy(e); }).map(e => desc(e) + ` [${Math.round(e.getBoundingClientRect().left)}..${Math.round(e.getBoundingClientRect().right)}]`);
  // text that does not fit its own box (clipped or ellipsised)
  const tov = els.filter(e => e.childElementCount === 0 && e.textContent.trim() && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX !== 'visible').map(desc);
  // overlapping text boxes: leaf elements with text, not nested, both on screen
  const leaves = els.filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && !['SCRIPT', 'STYLE', 'OPTION'].includes(e.tagName)).map(e => ({ e, r: e.getBoundingClientRect() })).filter(x => x.r.bottom > 0 && x.r.top < innerHeight);
  const ov = [];
  for (let i = 0; i < leaves.length; i++) for (let j = i + 1; j < leaves.length; j++) {
    const a = leaves[i], b = leaves[j]; if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
    const layer = e => { let x = e; while (x && x !== document.body) { const ps = getComputedStyle(x).position; if (ps === 'fixed' || ps === 'sticky' || ps === 'absolute') return x; x = x.parentElement; } return document.body; };
    if (layer(a.e) !== layer(b.e)) continue;
    const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
    if (w > 4 && h > 4 && w * h > 0.25 * Math.min(a.r.width * a.r.height, b.r.width * b.r.height)) {
      // ignore if one is covered by a fixed/opaque layer (sheet over page)
      const top = document.elementFromPoint(Math.max(a.r.left, b.r.left) + w / 2, Math.max(a.r.top, b.r.top) + h / 2);
      if (top && (a.e.contains(top) || b.e.contains(top) || top.contains(a.e) || top.contains(b.e))) ov.push(desc(a.e) + ' ⟷ ' + desc(b.e));
    }
  }
  const pane = document.querySelector('#pane');
  return { sw: document.documentElement.scrollWidth, vw, paneX: pane ? pane.scrollWidth - pane.clientWidth : 0, hov: hov.slice(0, 8), tov: tov.slice(0, 8), ov: ov.slice(0, 8) };
};
async function shot(L, name, full) {
  await L.p.waitForTimeout(350);
  await L.p.screenshot({ path: path.join(DIR, name + '.png'), fullPage: !!full });
  const lay = await L.p.evaluate(layout);
  const pane = await L.p.evaluate(() => document.querySelector('#sheet').classList.contains('on'));
  if (pane) { // the sheet scrolls internally: also capture its full height
    const h = await L.p.evaluate(() => document.querySelector('#pane').scrollHeight);
    if (h > 700) { await L.p.evaluate(() => { const p = document.querySelector('#pane'); p.scrollTop = p.scrollHeight; }); await L.p.waitForTimeout(200); await L.p.screenshot({ path: path.join(DIR, name + '_end.png') }); const l2 = await L.p.evaluate(layout); lay.ov = [...new Set([...lay.ov, ...l2.ov])]; lay.hov = [...new Set([...lay.hov, ...l2.hov])]; lay.tov = [...new Set([...lay.tov, ...l2.tov])]; await L.p.evaluate(() => { document.querySelector('#pane').scrollTop = 0; }); }
  }
  report.push({ name, ...lay, errs: L.errs.slice() });
  console.log(`${name}: scrollWidth ${lay.sw}/${lay.vw} paneX ${lay.paneX} hOverflow ${lay.hov.length} textClip ${lay.tov.length} overlap ${lay.ov.length} errs ${L.errs.length}` + (lay.hov.length ? '\n   H: ' + lay.hov.join(' | ') : '') + (lay.tov.length ? '\n   T: ' + lay.tov.join(' | ') : '') + (lay.ov.length ? '\n   O: ' + lay.ov.join(' | ') : ''));
}
const resultReady = p => p.waitForSelector('#result [data-unmeasured]', { timeout: 60000 });

const SCENES = [
  async () => { // tabs
    const L = await launch(null, BASE); const p = L.p;
    await p.goto(URL0 + '#lessons'); await p.waitForTimeout(500);
    for (const v of ['lessons', 'lib', 'train', 'ear']) { await p.click(`#tabs button[data-v=${v}]`); await p.waitForTimeout(400); await shot(L, 'u_tab_' + v); await p.screenshot({ path: path.join(DIR, 'u_tab_' + v + '_full.png'), fullPage: true }); }
    await p.click('[data-q=new]'); await p.waitForTimeout(400); await shot(L, 'u_ear_quiz'); await p.click('.opt >> nth=0'); await shot(L, 'u_ear_answer');
    await p.click('#tabs button[data-v=train]'); await p.click('#qChip'); await shot(L, 'u_settings'); await p.click('#pane details summary'); await p.evaluate(() => { const p = document.querySelector('#pane'); p.scrollTop = p.scrollHeight; }); await shot(L, 'u_settings_about');
    await p.click('[data-close]'); await L.b.close();
  },
  async () => {
    const L = await launch(null, BASE); const p = L.p; await p.goto(URL0 + '#lessons'); await p.waitForTimeout(500);
    // lessons sheets
    await p.click('#tabs button[data-v=lessons]'); const titles = await p.$$eval('[data-lesson] b', e => e.map(x => x.textContent));
    for (const want of ['صوتك وقرارك', 'الإحماء والتبريد', 'النَّفَس', 'المدود والزمن', 'مقام بياتي', 'الافتتاح والختام', 'الطبقات: القرار والجواب']) {
      const i = titles.findIndex(t => t.includes(want)); if (i < 0) { report.push({ name: 'lesson missing ' + want }); continue; }
      await p.click(`[data-lesson="${i}"]`); await p.waitForTimeout(200);
      const open = await p.evaluate(() => document.querySelector('#sheet').classList.contains('on'));
      if (open) { await shot(L, 'u_lesson_' + i); await p.click('[data-close]'); } else console.log('lesson locked:', want, await p.textContent('#toast'));
    }
    await L.b.close();
  },
  async () => {
    const L = await launch(null, BASE); const p = L.p; await p.goto(URL0 + '#lessons'); await p.waitForTimeout(500); const titles = await p.$$eval('[data-lesson] b', e => e.map(x => x.textContent));
    await p.click('#tabs button[data-v=lib]'); for (const id of ['shahnaz', 'rast', 'sikah', 'bayati']) { await p.click(`#libList [data-open="${id}"]`); await shot(L, 'u_card_' + id); await p.click('[data-close]'); }
    // train screens for the new exercises
    await p.click('#tabs button[data-v=train]');
    for (const ex of ['madd246', 'tabaqat', 'tabaqatMY', 'qafla', 'breath', 'free']) { await p.selectOption('#tMaqam', 'bayati'); await p.selectOption('#tEx', ex); await shot(L, 'u_train_' + ex, true); }
    // warm-up / cool-down sheets
    await p.click('#v-train [data-warm="short"]'); await shot(L, 'u_warm_short'); await p.click('[data-wu="go"]'); await p.waitForTimeout(1200); await shot(L, 'u_warm_running'); await p.click('[data-wu="skip"]');
    await p.click('#tabs button[data-v=lessons]'); const wi = titles.findIndex(t => t.includes('الإحماء')); await p.click(`[data-lesson="${wi}"]`); await p.click('#pane [data-warm="full"]'); await shot(L, 'u_warm_full'); await p.click('[data-wu="skip"]');
    await p.click(`[data-lesson="${wi}"]`); await p.click('#pane [data-warm="cool"]'); await shot(L, 'u_cool'); await p.click('[data-wu="skip"]');
    await L.b.close();
  },
  async () => { // first run: health card, then mic check
    const L = await launch(W('b5_0.wav'), { qarar: 147 }); const p = L.p;
    await p.goto(URL0 + '#train'); await p.waitForTimeout(500); await p.click('#bLive'); await shot(L, 'u_health_card');
    await p.click('[data-hack]'); await p.waitForTimeout(300); await shot(L, 'u_mic_check'); await p.click('[data-mcheck]'); await p.waitForTimeout(3000); await shot(L, 'u_mic_check_running');
    await L.b.close();
  },
  async () => { // unreliable badge + disabled 2:4:6
    const L = await launch(W('b5_0.wav'), { ...BASE, micCheck: { reliable: false, drop: 5.8, at: 1 } }); const p = L.p;
    await p.goto(URL0 + '#train'); await p.waitForTimeout(500); await p.selectOption('#tEx', 'madd246'); await shot(L, 'u_madd_disabled', true); await p.click('#bLive'); await p.waitForTimeout(500); await shot(L, 'u_madd_disabled_toast');
    await L.b.close();
  },
  async () => { // results: 2:4:6
    const L = await launch(W('n_madd_60.wav'), BASE); const p = L.p; await p.goto(URL0 + '#train'); await p.waitForTimeout(500); await p.selectOption('#tEx', 'madd246'); await p.click('#bLive'); await p.waitForTimeout(3500); await shot(L, 'u_madd_live'); await resultReady(p); await shot(L, 'u_result_madd246', true); await L.b.close();
  },
  async () => { // results: tabaqat
    const L = await launch(W('b2_3.wav'), BASE); const p = L.p; await p.goto(URL0 + '#train'); await p.waitForTimeout(500); await p.selectOption('#tEx', 'tabaqat'); await p.click('#bLive'); await p.waitForTimeout(6000); await shot(L, 'u_tabaqat_live'); await resultReady(p); await shot(L, 'u_result_tabaqat', true); await L.b.close();
  },
  async () => { // results: Malaysian ladder
    const L = await launch(W('b2_my.wav'), { ...BASE, qarar: 110, rangeMax: [100, 460] }); const p = L.p; await p.goto(URL0 + '#train'); await p.waitForTimeout(500); await p.selectOption('#tEx', 'tabaqatMY'); await p.click('#bLive'); await resultReady(p); await shot(L, 'u_result_tabaqatMY', true); await L.b.close();
  },
  async () => { // results: free recitation
    const L = await launch(W('a4_ok.wav'), BASE); const p = L.p; await p.goto(URL0 + '#train'); await p.waitForTimeout(500); await p.selectOption('#tEx', 'free'); await p.click('#bLive'); await p.waitForTimeout(5000); await shot(L, 'u_free_live'); await p.waitForTimeout(5600); await p.click('#bLive'); await resultReady(p); await shot(L, 'u_result_free', true); await L.b.close();
  },
  async () => { // results: breath + pain
    const L = await launch(W('k9_short.wav'), BASE); const p = L.p; await p.goto(URL0 + '#train'); await p.waitForTimeout(500); await p.selectOption('#tEx', 'breath'); await p.click('#bLive'); await p.waitForTimeout(4000); await shot(L, 'u_breath_live'); await resultReady(p); await shot(L, 'u_result_breath', true);
    await p.click('#bPain'); await shot(L, 'u_pain'); await L.b.close();
  },
  async () => { // results: holds
    const L = await launch(W('a3_b120.wav'), BASE); const p = L.p; await p.goto(URL0 + '#train'); await p.waitForTimeout(500); await p.selectOption('#tEx', 'holds'); await p.click('#bLive'); await p.waitForTimeout(8000); await shot(L, 'u_holds_live'); await resultReady(p); await shot(L, 'u_result_holds', true); await L.b.close();
  },
  async () => { // range result
    const L = await launch(W('b1_15.wav'), BASE); const p = L.p; await p.goto(URL0 + '#lessons'); await p.waitForTimeout(400); await p.click('[data-lesson="0"]'); await p.click('[data-rangelive]'); await p.waitForSelector('#rangeOut [data-range]', { timeout: 30000 }); await shot(L, 'u_result_range'); await L.b.close();
  },
  async () => { // imitate the qari
    const L = await launch(W('q_phrase.wav'), BASE); const p = L.p; await p.goto(URL0 + '#train'); await p.waitForTimeout(500); await p.click('[data-src=qari]');
    await p.waitForFunction(() => document.querySelector('#result').textContent.includes('تلاوة جاهزة'), null, { timeout: 20000 }); await shot(L, 'u_qari_ready', true);
    await p.click('#bLive'); await p.waitForTimeout(6000); await shot(L, 'u_qari_live'); await p.waitForTimeout(11000); if (await p.$eval('#bLive', e => e.textContent.includes('إيقاف'))) await p.click('#bLive'); await resultReady(p); await shot(L, 'u_result_qari', true); await L.b.close();
  },
];
(async () => {
  let i = 0; const POOL = 4; const SC = (process.env.SC || '').split(',').filter(Boolean).map(Number); if (SC.length) { const keep = SC.map(k => SCENES[k]); SCENES.length = 0; SCENES.push(...keep); }
  await Promise.all(Array.from({ length: POOL }, async () => { while (i < SCENES.length) { const k = i++; try { await SCENES[k](); } catch (e) { report.push({ name: 'scene ' + k + ' ERROR', err: e.message.split('\n')[0] }); console.log('scene', k, 'ERROR', e.message.split('\n')[0]); } } }));
  fs.writeFileSync(path.join(DIR, 'ux_results.json'), JSON.stringify(report, null, 1));
})();
