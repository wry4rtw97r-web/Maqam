// Reviewer's independent checks: own WAVs (gen_indep.py, 48 kHz, formant voice + jitter + noise),
// always through the LIVE fake-mic path (plan_tests.js runs many of these through the upload path).
// node test/review/indep.js [ids,comma-separated]
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const fs = require('fs'), path = require('path');
const W = f => path.join(__dirname, 'wav', f), URL0 = 'http://localhost:8123/';
const only = (process.argv[2] || '').split(',').filter(Boolean);
const out = []; const rec = (id, ok, info) => { out.push({ id, ok, info }); console.log(`${ok === null ? 'INFO' : ok ? 'PASS' : 'FAIL'} ${id}: ${info}`); };
const BASE = { healthAck: true, micCheck: { reliable: true, drop: 0, at: 1 }, qarar: 147, tol: 'beg', follow: false, speed: 1 };

async function launch(wav, seed, init) {
  const args = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'];
  if (wav) args.push('--use-file-for-fake-audio-capture=' + wav + '%noloop');
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ['microphone'] });
  if (seed) await ctx.addInitScript(s => { if (!sessionStorage.getItem('rv')) { localStorage.setItem('maqam-trainer-v1', s); sessionStorage.setItem('rv', '1'); } }, JSON.stringify(seed));
  // audio instrumentation: every oscillator / buffer source start, with ctx time and frequency
  await ctx.addInitScript(() => {
    window.__osc = [];
    const O = OscillatorNode.prototype.start; OscillatorNode.prototype.start = function (when) { try { window.__osc.push({ kind: 'osc', when: when || this.context.currentTime, now: this.context.currentTime, f: this.frequency.value }); } catch (e) { } return O.apply(this, arguments); };
    const B = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (when) { try { window.__osc.push({ kind: 'buf', when: when || this.context.currentTime, now: this.context.currentTime }); } catch (e) { } return B.apply(this, arguments); };
    window.__gum = 0; const md = navigator.mediaDevices; if (md) { const g = md.getUserMedia.bind(md); md.getUserMedia = async c => { window.__gum++; return g(c); }; }
  });
  if (init) await ctx.addInitScript(init);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  return { b, p, errs };
}
const resultReady = p => p.waitForSelector('#result [data-unmeasured]', { timeout: 60000 });
async function liveEx(wav, seed, maqam, ex, opts = {}) {
  const L = await launch(W(wav), { ...BASE, ...seed }, opts.init); const p = L.p;
  await p.goto(URL0 + '#train'); await p.waitForTimeout(500);
  if (maqam) await p.selectOption('#tMaqam', maqam);
  if (ex) await p.selectOption('#tEx', ex);
  await p.click('#bLive');
  if (opts.stopAfter) { await p.waitForTimeout(opts.stopAfter); if (await p.$eval('#bLive', e => e.textContent.includes('إيقاف'))) await p.click('#bLive'); }
  await resultReady(p); await p.waitForTimeout(400);
  const r = await p.evaluate(() => JSON.parse(JSON.stringify({ sc: __T.lastScore, off: __T.lastOff, fin: __T.lastFinale, lay: __T.lastLayers, st: __T.lastStages, vib: __T.lastVib, madd: __T.lastMadd, br: __T.lastBreath, longs: window.__last && window.__last.longs, txt: document.querySelector('#result').innerText, finTag: (document.querySelector('[data-fin]') || {}).dataset })));
  r.errs = L.errs; if (opts.shot) await p.screenshot({ path: path.join(__dirname, opts.shot), fullPage: true });
  await L.b.close(); return r;
}
const okOf = (r, c) => r.sc.per.filter(n => n.c === c).map(n => n.ok);
const near = (a, b, e) => a != null && Math.abs(a - b) <= e;
const f2 = x => x == null ? '—' : (+x).toFixed(2);

const TESTS = {
  // ---- أ٣ السماحية بحسب الدرجة (المعايير ١١–١٣) ----
  a3: async () => {
    const a = await liveEx('a3_b120.wav', {}, 'bayati', 'holds'), b = await liveEx('a3_b140.wav', {}, 'bayati', 'holds');
    const others = a.sc.per.filter(n => n.c !== 150).every(n => n.ok);
    rec('11 (أ٣ live)', okOf(a, 150).every(x => !x) && okOf(b, 150).every(x => x) && others, `bayati 150 sung 120 → ok=${okOf(a, 150)} hit=${f2(a.sc.per.find(n => n.c === 150).hit)}; sung 140 → ok=${okOf(b, 150)} hit=${f2(b.sc.per.find(n => n.c === 150).hit)}; other degrees in the 120 run all ok=${others}`);
    const c = await liveEx('a3_q30.wav', {}, 'bayati', 'holds'), d = await liveEx('a3_s180.wav', {}, 'sikah', 'holds');
    rec('12 (أ٣ live)', okOf(c, 0).every(x => x) && okOf(d, 150).every(x => !x), `bayati qarar +30 → ok=${okOf(c, 0)} (dev ${c.sc.per.filter(n => n.c === 0).map(n => Math.round(n.dev))}) · sikah 150 sung 180 → ok=${okOf(d, 150)} (dev ${Math.round(d.sc.per.find(n => n.c === 150).dev)})`);
    const e = await liveEx('a3_vib6.wav', { tol: 'adv' }, 'bayati', 'holds');
    rec('13 (أ٣ live)', e.sc.per.every(n => n.ok), `adv, 6 Hz ±40 vibrato: ${e.sc.per.map(n => n.c + (n.ok ? '✓' : '✗') + f2(n.hit)).join(' ')}`);
  },
  // ---- أ٤ الختام (المعيار ١٤) ----
  a4: async () => {
    const a = await liveEx('a4_ok.wav', {}, 'bayati', 'free', { stopAfter: 10600 }), b = await liveEx('a4_oct.wav', {}, 'bayati', 'free', { stopAfter: 10000 }), c = await liveEx('a4_p40.wav', {}, 'bayati', 'free', { stopAfter: 10500 });
    rec('14 (أ٤ live)', a.finTag && a.finTag.fin === 'ok' && b.finTag && b.finTag.fin === 'jawab' && c.finTag && c.finTag.fin === 'off', `qarar ending with 120 ms falling tail → ${a.finTag && a.finTag.fin} (${Math.round(a.fin)}¢) · octave → ${b.finTag && b.finTag.fin} (${Math.round(b.fin)}¢) · +40 → ${c.finTag && c.finTag.fin} (${Math.round(c.fin)}¢)`);
  },
  // ---- أ٧ النشاز (المعيار ١٨) ----
  a7: async () => {
    const a = await liveEx('a7_60.wav', {}, 'bayati', 'free', { stopAfter: 10800 }), b = await liveEx('a7_20.wav', {}, 'bayati', 'free', { stopAfter: 10800 });
    rec('18 (أ٧ live)', a.off.length === 1 && near(a.off[0].dev, 60, 12) && b.off.length === 0, `+60/0.5 s → ${a.off.length} event(s) ${a.off.map(e => '+' + Math.round(e.dev) + '¢ @' + e.t.toFixed(2) + 's dur ' + e.dur.toFixed(2)).join('; ')} · +20 → ${b.off.length} ${b.off.map(e => Math.round(e.dev) + '@' + e.t.toFixed(2)).join(';')}`);
  },
  // ---- ب١ المساحة (المعيار ٢٠) ----
  b1: async () => {
    const run = async wav => { const L = await launch(W(wav), { ...BASE }); const p = L.p; await p.goto(URL0 + '#lessons'); await p.waitForTimeout(400); await p.click('[data-lesson="0"]'); await p.click('[data-rangelive]'); await p.waitForSelector('#rangeOut [data-range]', { timeout: 30000 }); const r = await p.evaluate(() => ({ ...__T.range, t: document.querySelector('[data-range]').textContent, rh: __S.rangeHz, rm: __S.rangeMax })); await L.b.close(); return r; };
    const c = (a, b) => a == null ? NaN : 1200 * Math.log2(a / b);
    const a = await run('b1_8.wav'), b = await run('b1_15.wav'), d = await run('b1_12.wav');
    const e = [c(a.loHz, 110), c(a.hiHz, 220), c(b.loHz, 110), c(b.hiHz, 440)];
    rec('20 (ب١ live)', near(a.deg, 8, 1) && a.t.includes('١/٤') && near(b.deg, 15, 1) && b.t.includes('٤/٤') && e.every(x => Math.abs(x) <= 20), `110–220 → ${a.deg} deg, ${a.grade}/4 · 110–440 → ${b.deg}, ${b.grade}/4 · edge errors (¢) ${e.map(x => x.toFixed(1)).join(' ')} (glide had a 25 ms octave blip and a 0.3 s +200¢ overshoot)`);
    rec('20+ (ب١ 12 deg)', d.deg === 12 && d.grade === 2.5, `110–330 → ${d.deg} deg, ${d.grade}/4 (expected 12 → 2.5) · text «${d.t.slice(0, 90)}»`);
  },
  // ---- ب٢ الطبقات (المعياران ٢١–٢٢) ----
  b2: async () => {
    const a = await liveEx('b2_3.wav', {}, 'bayati', 'tabaqat'), b = await liveEx('b2_2.wav', {}, 'bayati', 'tabaqat');
    rec('21 (ب٢ live)', a.lay.n === 3 && a.txt.includes('٣ ✓') && b.lay.n === 2 && b.txt.includes('٢ ✗'), `with 1200 → ${a.lay.n} «٣ ✓» ${a.txt.includes('٣ ✓')} · without → ${b.lay.n} «٢ ✗» ${b.txt.includes('٢ ✗')}`);
    const c = await liveEx('b2_saba.wav', {}, 'saba', 'tabaqat'), d = await liveEx('b2_saba1200.wav', {}, 'saba', 'tabaqat');
    rec('4+21 (خ٧ saba live)', c.lay.n === 3 && d.lay.n === 2 && !d.lay.L[2].ok, `saba sung 0/300/1100 → ${c.lay.n} (${c.lay.L.map(x => x.c + (x.ok ? '✓' : '✗')).join(' ')}) · sung 1200 as jawab → ${d.lay.n} (${d.lay.L.map(x => x.c + (x.ok ? '✓' : '✗')).join(' ')})`);
    const e = await liveEx('b2_my.wav', { qarar: 110, rangeMax: [100, 460] }, 'bayati', 'tabaqatMY');
    rec('22 (ب٢ MY live)', e.st && e.st.rising && e.st.falling && e.st.lastOK && e.st.peak === 3, `stage medians ${e.st && e.st.meds.map(x => x == null ? '—' : Math.round(x)).join(',')} peak=${e.st && e.st.peak + 1} rising=${e.st && e.st.rising} falling=${e.st && e.st.falling} last±25=${e.st && e.st.lastOK}`);
  },
  // ---- ب٤ ٢:٤:٦ والتمطيط (المعايير ٢٤–٢٦) ----
  b4: async () => {
    const a = await liveEx('n_madd_60.wav', {}, 'bayati', 'madd246');
    rec('24 (ب٤ live)', a.madd && near(a.madd.r4, 2, 0.05) && near(a.madd.r6, 3, 0.05) && a.madd.ok && a.txt.includes('تمرين زمن'), `0.4/0.8/1.2 s → d2=${f2(a.madd && a.madd.d2)} r4=${a.madd && a.madd.r4.toFixed(3)} r6=${a.madd && a.madd.r6.toFixed(3)} ok=${a.madd && a.madd.ok}`);
    const b = await liveEx('b4_246dip_q.wav', {}, 'bayati', 'madd246');
    rec('24+ (robust)', b.madd ? (near(b.madd.r4, 2, 0.1) && near(b.madd.r6, 3, 0.15)) : false, `0.45/0.9/1.35 s, 50 ms ramps, 40 ms energy dip in #2 → ${b.madd ? 'r4=' + b.madd.r4.toFixed(3) + ' r6=' + b.madd.r6.toFixed(3) : 'no result: ' + b.txt.slice(0, 80)}`);
    const c = await liveEx('b4_long_q.wav', { maddCal: { '1': { d2: 0.333, d4: 0.667, d6: 1.0, r4: 2, r6: 3, ok: true } } }, 'bayati', 'free', { stopAfter: 10400 });
    // v6.1 (review m2): the lengthening warning is restricted to verse endings of al-Fatiha/al-Nas in «قلّد القارئ»; free mode must give none (positive case: plan_tests 25)
    rec('25 (ب٤ live, m2)', c.longs && c.longs.length === 0, `free mode, d6=1.0; runs 1.5/1.0/1.25 s → warnings ${c.longs && c.longs.length} (expected 0 after m2)`);
  },
  // ---- ب٥ الاهتزاز (المعياران ٢٧–٢٨) ----
  b5: async () => {
    const R = {}; for (const k of ['55', '35', '0', '50', 'irr']) R[k] = await liveEx('b5_' + k + '.wav', {}, 'bayati', 'free', { stopAfter: 8800 });
    const v = R['55'].vib;
    rec('27 (ب٥ live)', v && near(v.rate, 5.5, 0.2) && near(v.ext, 50, 5), `5.5 Hz ±50 → ${v && f2(v.rate)} Hz, ±${v && f2(v.ext)} «${v && v.label}»`);
    rec('28 (ب٥ live)', R['35'].vib && R['35'].vib.label === 'بطيء' && R['0'].vib && R['0'].vib.label === 'لا اهتزاز', `3.5 Hz → «${R['35'].vib && R['35'].vib.label}» (${f2(R['35'].vib && R['35'].vib.rate)}) · steady (±3¢ drift) → «${R['0'].vib && R['0'].vib.label}»`);
    rec('م٧/م٩ (info)', null, `5 Hz ±50 → ${f2(R['50'].vib && R['50'].vib.rate)} Hz ±${f2(R['50'].vib && R['50'].vib.ext)} (tajweed م٧ wants 5±0.5, 50±10) · alternating 4.2/7.8 Hz → «${R.irr.vib && R.irr.vib.label}» cv=${f2(R.irr.vib && R.irr.vib.cv)} (voice م٩ wants «غير منتظم»)`);
  },
  // ---- خ٩ طول النفس (المعيار ٧) ----
  k9: async () => {
    const a = await liveEx('k9_gap.wav', {}, 'bayati', 'breath');
    rec('7 (خ٩ live)', near(a.br.sec, 10, 0.3), `20 s with a 0.5 s gap at 10 s → ${a.br.sec.toFixed(2)} s`);
    const b = await liveEx('k9_fade.wav', {}, 'bayati', 'breath'), c = await liveEx('k9_short.wav', {}, 'bayati', 'breath');
    rec('م٥ (info)', null, `20 s fading −18 dB over last 4 s → ${b.br.sec.toFixed(2)} s (voice م٥ wants 20±0.3) · 6+6 s with 0.2 s gap → ${c.br.sec.toFixed(2)} s (gap < 0.3 should not end the attempt)`);
    // three attempts one minute apart: a 2nd attempt 10 s after the first is refused before the mic opens
    const L = await launch(W('k9_short.wav'), { ...BASE, breathSet: { list: [8], last: Date.now() - 10000 } }); const p = L.p;
    await p.goto(URL0 + '#train'); await p.waitForTimeout(400); await p.selectOption('#tEx', 'breath'); await p.click('#bLive'); await p.waitForTimeout(600);
    const g = await p.evaluate(() => ({ toast: document.querySelector('#toast').textContent, gum: window.__gum, sess: !!__T.sess })); await L.b.close();
    rec('7+ (rest minute)', g.gum === 0 && !g.sess && /استرح دقيقة/.test(g.toast), `attempt 10 s after the previous: mic opened ${g.gum}×, session ${g.sess}, toast «${g.toast}»`);
  },
  // ---- الضابط: لا نغمة أثناء تلاوة القرآن ----
  tone: async () => {
    const check = async (label, setup) => {
      const L = await launch(W('q_phrase.wav'), { ...BASE, follow: true }); const p = L.p;
      await p.route('https://everyayah.com/**', r => r.fulfill({ status: 200, body: fs.readFileSync(W('q_phrase.wav')), headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'audio/wav' } }));
      await p.route('https://cdn.islamic.network/**', r => r.abort());
      await p.route('https://api.alquran.cloud/**', r => r.fulfill({ status: 200, body: JSON.stringify({ data: { text: 'نص' } }), headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' } }));
      await p.goto(URL0 + '#train'); await p.waitForTimeout(500);
      await setup(p);
      const st = await p.evaluate(() => ({ drone: document.querySelector('#oDrone').checked, guide: document.querySelector('#oGuide').checked }));
      await p.click('#bLive'); await p.waitForTimeout(300); const t0 = await p.evaluate(() => __T.sess && __T.sess.t0);
      await p.waitForTimeout(9000); const t1 = await p.evaluate(() => __AE.ctx.currentTime); await p.click('#bLive').catch(() => { }); await p.waitForTimeout(500);
      const osc = await p.evaluate(() => window.__osc); await L.b.close();
      const during = osc.filter(o => o.kind === 'osc' && o.when >= t0 - 0.3 && o.when <= t1), before = osc.filter(o => o.kind === 'osc' && o.when < t0 - 0.3);
      rec('tone: ' + label, during.length === 0, `drone box ${st.drone}, guide box ${st.guide}; oscillators started during recitation window [t0−0.3, stop]: ${during.length} ${during.slice(0, 4).map(o => Math.round(o.f) + 'Hz@' + (o.when - t0).toFixed(2)).join(' ')} · before t0: ${before.length} (${[...new Set(before.map(o => Math.round(o.f)))].slice(0, 5).join('/')} Hz; ping ends ${before.length ? (Math.max(...before.map(o => o.when)) - t0).toFixed(2) : '—'} s rel. t0)`);
    };
    await check('free recitation', async p => { await p.selectOption('#tMaqam', 'bayati'); await p.selectOption('#tEx', 'free'); });
    await check('imitate qari', async p => { await p.click('[data-src=qari]'); await p.waitForFunction(() => document.querySelector('#result').textContent.includes('تلاوة جاهزة'), null, { timeout: 20000 }); });
    // warm-up timer left running after the sheet is closed with ×, then a free recitation
    const L = await launch(W('q_phrase.wav'), { ...BASE }); const p = L.p; await p.goto(URL0 + '#train'); await p.waitForTimeout(500);
    await p.click('#v-train [data-warm="short"]'); await p.click('[data-wu="go"]'); await p.waitForTimeout(300); await p.click('#pane [data-close]'); await p.waitForTimeout(300);
    const closed = await p.evaluate(() => !document.querySelector('#sheet').classList.contains('on'));
    await p.selectOption('#tEx', 'free'); await p.waitForTimeout(18000); // first short step is 30 s; start reciting ~12 s before it expires
    await p.click('#bLive'); await p.waitForTimeout(300); const t0 = await p.evaluate(() => __T.sess && __T.sess.t0);
    await p.waitForTimeout(14500);
    const r = await p.evaluate(t0 => ({ osc: window.__osc.filter(o => o.kind === 'osc' && o.when >= t0 - 0.3).map(o => ({ f: Math.round(o.f), dt: +(o.when - t0).toFixed(2) })), sheet: document.querySelector('#sheet').classList.contains('on'), pane: (document.querySelector('#pane h2') || {}).textContent, live: !!(__T.sess && __T.sess.mode === 'live') }), t0);
    await p.screenshot({ path: path.join(__dirname, 'r_warm_timer_popup.png') }); await L.b.close();
    rec('tone: warm-up timer after ×', r.osc.length === 0 && !r.sheet, `sheet closed=${closed}; during the later free recitation: oscillators ${JSON.stringify(r.osc)}, sheet re-opened=${r.sheet} («${r.pane}»), session still live=${r.live}`);
  },
};

(async () => {
  const list = Object.entries(TESTS).filter(([k]) => !only.length || only.includes(k));
  const POOL = +(process.env.POOL || 3); let i = 0;
  await Promise.all(Array.from({ length: POOL }, async () => { while (i < list.length) { const [k, fn] = list[i++]; try { await fn(); } catch (e) { rec(k, false, 'ERROR ' + e.message.split('\n')[0]); } } }));
  fs.writeFileSync(path.join(__dirname, 'indep_results.json'), JSON.stringify(out, null, 1));
})();
