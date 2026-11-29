// Dead-button detector: on each screen, click every visible enabled button (fresh page each time)
// and record whether anything happened (DOM mutation, audio node, toast, navigation, popup, file chooser).
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const fs = require('fs'), path = require('path');
const W = f => path.join(__dirname, 'wav', f), URL0 = 'http://localhost:8123/';
const SEED = { healthAck: true, micCheck: { reliable: true, drop: 0, at: 1 }, qarar: 147, tol: 'beg', follow: false, speed: 1, rangeHz: [120, 190, 330], rangeMax: [105, 360] };
const SCREENS = {
  lessons: async p => { await p.goto(URL0 + '#lessons'); },
  lib: async p => { await p.goto(URL0 + '#lib'); },
  train: async p => { await p.goto(URL0 + '#train'); },
  train_qari: async p => { await p.goto(URL0 + '#train'); await p.click('[data-src=qari]'); await p.waitForFunction(() => document.querySelector('#result').textContent.includes('تلاوة جاهزة'), null, { timeout: 20000 }); },
  ear_quiz: async p => { await p.goto(URL0 + '#ear'); await p.click('[data-q=new]'); await p.waitForTimeout(200); },
  settings: async p => { await p.goto(URL0 + '#train'); await p.click('#qChip'); await p.click('#pane details summary'); },
  lesson_voice: async p => { await p.goto(URL0 + '#lessons'); await p.click('[data-lesson="0"]'); },
  lesson_warm: async p => { await p.goto(URL0 + '#lessons'); await p.click('[data-lesson="1"]'); },
  lesson_nafas: async p => { await p.goto(URL0 + '#lessons'); await p.click('[data-lesson="2"]'); },
  lesson_basics: async p => { await p.goto(URL0 + '#lessons'); await p.click('[data-lesson="3"]'); },
  lesson_madd: async p => { await p.goto(URL0 + '#lessons'); await p.click('[data-lesson="4"]'); },
  lesson_bayati: async p => { await p.goto(URL0 + '#lessons'); await p.click('[data-lesson="5"]'); },
  card_bayati: async p => { await p.goto(URL0 + '#lib'); await p.click('#libList [data-open="bayati"]'); },
  warm: async p => { await p.goto(URL0 + '#train'); await p.click('#v-train [data-warm="short"]'); },
  result_free_upload: async p => { await p.goto(URL0 + '#train'); await p.selectOption('#tEx', 'free'); await p.setInputFiles('#fUp', W('a4_ok.wav')); await p.waitForSelector('#result [data-unmeasured]', { timeout: 20000 }); },
  result_holds_upload: async p => { await p.goto(URL0 + '#train'); await p.selectOption('#tEx', 'holds'); await p.setInputFiles('#fUp', W('a3_b140.wav')); await p.waitForSelector('#result [data-unmeasured]', { timeout: 30000 }); },
};
const listBtns = () => [...document.querySelectorAll('button, label.btn, a[href]')].filter(e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); const on = document.querySelector('#sheet').classList.contains('on'); const sheetClosed = (e.closest('#sheet') && !on) || (on && !e.closest('#pane')); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && !e.disabled && !sheetClosed && !e.closest('[hidden]'); }).map((e, i) => ({ i, t: (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30), sel: e.id ? '#' + e.id : Object.keys(e.dataset).map(k => `data-${k.replace(/[A-Z]/g, c => '-' + c.toLowerCase())}`).join(',') }));
async function newPage(b) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ['microphone'] });
  await ctx.addInitScript(s => { localStorage.setItem('maqam-trainer-v1', s); window.__osc = 0; const O = OscillatorNode.prototype.start; OscillatorNode.prototype.start = function () { window.__osc++; return O.apply(this, arguments); }; const B = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function () { window.__osc++; return B.apply(this, arguments); }; const A = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { if (!/^blob:/.test(this.src)) window.__osc++; return A.apply(this, arguments); }; }, JSON.stringify(SEED));
  const p = await ctx.newPage();
  await p.route('https://everyayah.com/**', r => r.fulfill({ status: 200, body: fs.readFileSync(W('q_phrase.wav')), headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'audio/wav' } }));
  await p.route('https://cdn.islamic.network/**', r => r.abort());
  await p.route('https://api.alquran.cloud/**', r => r.fulfill({ status: 200, body: JSON.stringify({ data: { text: 'نص' } }), headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' } }));
  await p.route('https://www.youtube.com/**', r => r.fulfill({ status: 200, body: 'yt' }));
  return { ctx, p };
}
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required', '--use-file-for-fake-audio-capture=' + W('q_phrase.wav')] });
  const only = (process.argv[2] || '').split(',').filter(Boolean); const res = {};
  const names = Object.keys(SCREENS).filter(k => !only.length || only.includes(k));
  let qi = 0; const errs = [];
  await Promise.all([0, 1, 2].map(async () => {
    while (qi < names.length) {
      const name = names[qi++]; const dead = [], n0 = { n: 0 };
      try {
        let { ctx, p } = await newPage(b); p.on('pageerror', e => errs.push(name + ': ' + e.message)); await SCREENS[name](p); await p.waitForTimeout(400); const list = await p.evaluate(listBtns); await ctx.close(); n0.n = list.length;
        for (const bt of list) {
          ({ ctx, p } = await newPage(b)); p.on('pageerror', e => errs.push(name + '/' + bt.t + ': ' + e.message));
          await SCREENS[name](p); await p.waitForTimeout(400);
          let popup = false, chooser = false; ctx.on('page', () => { popup = true; }); p.on('filechooser', () => { chooser = true; });
          const before = await p.evaluate(() => { window.__mut = 0; new MutationObserver(m => { window.__mut += m.length; }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true }); return { osc: window.__osc, hash: location.hash, toast: document.querySelector('#toast').textContent }; });
          const h = (await p.$$('button, label.btn, a[href]').then(async hs => { const keep = []; for (const x of hs) { if (await x.evaluate(e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); const on = document.querySelector('#sheet').classList.contains('on'); const sc = (e.closest('#sheet') && !on) || (on && !e.closest('#pane')); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && !e.disabled && !sc && !e.closest('[hidden]'); })) keep.push(x); } return keep; }))[bt.i];
          if (!h) { dead.push({ ...bt, why: 'not found on re-render' }); await ctx.close(); continue; }
          await h.click({ timeout: 3000 }).catch(e => dead.push({ ...bt, why: 'click failed: ' + e.message.split('\n')[0] }));
          await p.waitForTimeout(700);
          const after = await p.evaluate(() => ({ mut: window.__mut, osc: window.__osc, hash: location.hash, toast: document.querySelector('#toast').textContent }));
          if (!after.mut && after.osc === before.osc && after.hash === before.hash && after.toast === before.toast && !popup && !chooser) dead.push({ ...bt, why: 'no effect' });
          await ctx.close();
        }
      } catch (e) { dead.push({ why: 'screen error ' + e.message.split('\n')[0] }); }
      res[name] = { buttons: n0.n, dead }; console.log(`${name}: ${n0.n} buttons, ${dead.length} without effect ${dead.length ? JSON.stringify(dead) : ''}`);
    }
  }));
  console.log('page errors:', errs.length ? errs : 'none');
  fs.writeFileSync(path.join(__dirname, 'deadbtn_results.json'), JSON.stringify({ res, errs }, null, 1)); await b.close();
})();
