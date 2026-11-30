// اختبارات ٦٫٧: قيود الميكروفون والبديل، «ميكروفون ضعيف»، خانات فحص جهازي الجديدة، قرار القارئ على خط القرار (±١٥ سنتاً)،
// تنبيه ثقة الرسم المنخفضة، اقتراح المقام، وبلا فيض عند ٣٧٥/٣٩٠ وبلا أخطاء. التشغيل: node test/v67_tests.js (والخادم على 8123 يخدم dist)
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const fs = require('fs'), path = require('path');
const URL0 = 'http://localhost:8123/', WD = path.join(__dirname, 'plan_wav'), SHOT = n => path.join(__dirname, `v67_${n}.png`);
const BASE = { healthAck: true, micCheck: { reliable: true, drop: 0, at: 1 }, qarar: 147, tol: 'beg', follow: true, earHinted: true };
let fails = 0; const rec = (n, ok, info) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}: ${info}`); };
const SR = 44100;
function wav(name, x) {
  const n = x.length, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i])) * 32000), 44 + i * 2);
  const f = path.join(WD, name); fs.mkdirSync(WD, { recursive: true }); fs.writeFileSync(f, b); return f;
}
// [مدة، سنت البداية، سنت النهاية، سعة] — null سكون. صوت بتوافقيات واهتزاز ٥ هرتز
function synth(segs, tonic, noise = 0.003) {
  const out = []; let ph = 0, seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
  for (const [d, c0, c1, amp = 0.5] of segs) {
    const n = Math.round(d * SR);
    for (let i = 0; i < n; i++) {
      if (c0 == null) { out.push(rnd() * noise); continue; }
      const u = i / n, c = c0 + ((c1 ?? c0) - c0) * (0.5 - 0.5 * Math.cos(Math.PI * u)) + 5 * Math.sin(2 * Math.PI * 5 * i / SR);
      ph += 2 * Math.PI * tonic * Math.pow(2, c / 1200) / SR; const env = Math.min(1, i / (0.02 * SR), (n - i) / (0.02 * SR));
      out.push(env * amp * (0.45 * Math.sin(ph) + 0.25 * Math.sin(2 * ph) + 0.15 * Math.sin(3 * ph) + 0.08 * Math.sin(4 * ph)) + rnd() * noise);
    }
  }
  return Float32Array.from(out);
}
const TONIC = 150;
// الفاتحة ١ مصطنعة على درجات البياتي، تنتهي بقفلة ثابتة على القرار، ثم ذيل صدى خافت ينزلق ١٥٠ سنتاً (يجب ألا يُعدّ قفلة)
const BAY = [[0.5, null], [0.6, 0], [0.12, 0, 150], [0.6, 150], [0.12, 150, 300], [0.7, 300], [0.12, 300, 500], [0.8, 500], [0.12, 500, 300], [0.6, 300], [0.12, 300, 150], [0.5, 150], [0.12, 150, 0], [1.0, 0], [0.4, 0, -150, 0.06], [0.5, null]];
const BAY_WAV = wav('v67_bayati_qafla.wav', synth(BAY, TONIC));
const FAT_TEXT = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';
const FAT_SEG = { '001001': [[1, 500, 1700], [2, 1700, 3000], [3, 3000, 4700], [4, 4700, 6300]] };
// الغاشية ١٧ مصطنعة: نغمات قصيرة متباعدة (نسبة الإجهار ≈ ٢٠٪) ⇒ ثقة رسم منخفضة
const SPARSE = [[0.4, null]]; for (let k = 0; k < 6; k++) SPARSE.push([0.34, [0, 200, 300, 200, 100, 0][k]], [1.0, null]);
const SPARSE_WAV = wav('v67_sparse.wav', synth(SPARSE, TONIC));
const GH_TEXT = 'أَفَلَا يَنظُرُونَ إِلَى ٱلْإِبِلِ كَيْفَ خُلِقَتْ';
// ميكروفون ضعيف: صوت رجل منخفض (١١٠ هرتز) بمستوى نحو −٤٥ ديسيبل، مع ضجيج خافت
const QUIET = []; for (let k = 0; k < 8; k++) QUIET.push([1.4, [0, 150, 300, 150][k % 4], null, 0.0085], [0.35, null]);
const QUIET_WAV = wav('v67_quiet110.wav', synth(QUIET, 110, 0.0006));
const TONE = path.join(__dirname, 'tone147.wav');

async function launch(opts = {}) {
  const args = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required', '--use-file-for-fake-audio-capture=' + (opts.mic || TONE)];
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args });
  const ctx = await b.newContext({ viewport: { width: opts.w || 375, height: opts.h || 812 }, deviceScaleFactor: 2, permissions: ['microphone'], colorScheme: opts.dark ? 'dark' : 'light' });
  await ctx.addInitScript(s => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('maqam-trainer-v1', s); sessionStorage.setItem('seeded', '1'); } }, JSON.stringify(opts.seed || BASE));
  // يسجّل قيود getUserMedia؛ ومع failFirst يرفض الطلب الأول كما يفعل جهاز لا يدعم بعض القيود
  await ctx.addInitScript(ff => { const md = navigator.mediaDevices, orig = md.getUserMedia.bind(md); window.__gum = [];
    md.getUserMedia = c => { window.__gum.push(JSON.parse(JSON.stringify(c))); if (ff && window.__gum.length === 1) { const e = new Error('constraint not satisfied'); e.name = 'OverconstrainedError'; return Promise.reject(e); } return orig(c); }; }, !!opts.failFirst);
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push('page: ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR_/.test(m.text())) errs.push('console: ' + m.text()); });
  await p.route(/everyayah\.com|islamic\.network|fonts\.(googleapis|gstatic)\.com|elevenlabs\.io/, r => r.abort());
  const texts = { 1: FAT_TEXT, 5984: GH_TEXT }, J = { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' };
  await p.route(/alquran\.cloud\/v1\/ayah\/(\d+)/, r => { const n = +r.request().url().match(/ayah\/(\d+)/)[1]; r.fulfill({ status: 200, body: JSON.stringify({ data: { text: texts[n] || FAT_TEXT } }), headers: J }); });
  await p.route('**/audio/basit/001001.mp3', r => r.fulfill({ status: 200, body: fs.readFileSync(BAY_WAV), headers: { 'Content-Type': 'audio/wav' } }));
  await p.route('**/audio/basit/088017.mp3', r => r.fulfill({ status: 200, body: fs.readFileSync(SPARSE_WAV), headers: { 'Content-Type': 'audio/wav' } }));
  await p.route('**/audio/*/segments_*.json', r => /basit\/segments_001/.test(r.request().url()) ? r.fulfill({ status: 200, body: JSON.stringify(FAT_SEG), headers: J }) : r.fulfill({ status: 404, body: 'no' }));
  return { b, p, errs };
}
const layout = p => p.evaluate(() => ({ vw: innerWidth, doc: document.documentElement.scrollWidth,
  over: [...document.querySelectorAll('.view.on *, #sheet.on *')].filter(e => { const r = e.getBoundingClientRect(); return e.checkVisibility() && r.width > 0 && (r.right > innerWidth + 0.5 || r.left < -0.5); }).map(e => e.id || e.className || e.tagName).slice(0, 5) }));
const ready = p => p.waitForFunction(() => document.querySelector('#result').textContent.includes('تلاوة جاهزة') && __T.qari && __T.qari.ct && __C.ct === __T.qari.ct, null, { timeout: 25000 });
const live = async (p, ms) => { await p.click('#bLive'); await p.waitForTimeout(ms); const r = await p.evaluate(() => { const s = __T.sess; return s && s.ls ? { nv: s.ls.nv, n: s.ls.n, gain: s.ls.gain, low: s.ls.low, learned: s.ls.learned, nf: s.ls.nf, snr: s.ls.snr } : null; }); await p.click('#bLive'); await p.waitForTimeout(300); return r; };

(async () => {
  // ١) القيود المطلوبة، والبديل حين يرفض الجهاز الطلب الأول
  let L = await launch(); let p = L.p;
  await p.goto(URL0 + '#train'); await p.waitForTimeout(500);
  let r1 = await live(p, 3500); let g = await p.evaluate(() => ({ gum: window.__gum, req: __T.micReq, set: __T.micSettings }));
  const a0 = g.gum[0] && g.gum[0].audio;
  rec('قيود الميكروفون', a0 && a0.echoCancellation === false && a0.noiseSuppression === false && a0.autoGainControl === false && a0.channelCount && a0.channelCount.ideal === 1 && g.gum.length === 1 && g.req.level === 0 && r1 && r1.nv > 20,
    `الطلب ${JSON.stringify(a0)} · محاولات ${g.gum.length} · المستوى ${g.req && g.req.level} · المطبَّق ${g.req && g.req.applied} · الممنوح ec=${g.set.echoCancellation} · إطارات مصوّتة ${r1 && r1.nv} (ضجيج متعلَّم ${r1 && r1.learned})`);
  rec('أخطاء ١', !L.errs.length, L.errs.join(' | ') || 'لا'); await L.b.close();
  L = await launch({ failFirst: true }); p = L.p;
  await p.goto(URL0 + '#train'); await p.waitForTimeout(500);
  r1 = await live(p, 3000); g = await p.evaluate(() => ({ gum: window.__gum, req: __T.micReq }));
  rec('البديل عند رفض القيود', g.gum.length === 2 && !('channelCount' in g.gum[1].audio) && g.gum[1].audio.echoCancellation === false && g.req.level === 1 && r1 && r1.nv > 20,
    `المحاولات ${g.gum.length}: ${g.gum.map(x => JSON.stringify(x.audio)).join(' ثم ')} · المستوى ${g.req.level} · إطارات مصوّتة ${r1 && r1.nv}`);
  rec('أخطاء ٢', !L.errs.length, L.errs.join(' | ') || 'لا'); await L.b.close();

  // ٢) «ميكروفون ضعيف»: صوت منخفض خافت؛ عادياً ثم مع الخيار
  L = await launch({ mic: QUIET_WAV }); p = L.p;
  await p.goto(URL0 + '#train'); await p.waitForTimeout(500);
  const off = await live(p, 7000);
  await p.click('#trainOpts summary'); await p.waitForTimeout(150);
  const tipBefore = await p.isVisible('#lowMicTip');
  await p.check('#oLowMic'); await p.waitForTimeout(200);
  const tip = await p.evaluate(() => ({ vis: !document.querySelector('#lowMicTip').hidden, txt: document.querySelector('#lowMicTip').textContent, S: __S.lowMic }));
  await p.screenshot({ path: SHOT('options_lowmic') });
  const lay1 = await layout(p);
  const on = await live(p, 7000);
  rec('ميكروفون ضعيف', tip.S === true && on.low === true && off.low === false && on.gain > 3 && on.nv > off.nv * 1.5 && on.nv > 100,
    `عادي: مصوَّت ${off.nv}/${off.n} · ضعيف: مصوَّت ${on.nv}/${on.n}، كسب ×${on.gain.toFixed(1)}، SNR ≈ ${on.snr && Math.round(on.snr)} ديسيبل`);
  rec('سطر النصيحة', !tipBefore && tip.vis && /١٥–٢٠ سم/.test(tip.txt) && /AirPods/.test(tip.txt) && /هادئة/.test(tip.txt), `قبل الخيار ظاهر ${tipBefore} · بعده ${tip.vis}: «${tip.txt}»`);
  rec('لا فيض في الخيارات ٣٧٥', lay1.doc <= 375 && !lay1.over.length, `عرض ${lay1.doc} · خارج ${lay1.over.join(',') || 'لا'}`);
  rec('أخطاء ٣', !L.errs.length, L.errs.join(' | ') || 'لا'); await L.b.close();

  // ٣) فحص جهازي بالميكروفون الضعيف: الخانات الجديدة، وتفعيل «ميكروفون ضعيف» تلقائياً
  L = await launch({ mic: QUIET_WAV, seed: { ...BASE, lowMic: false } }); p = L.p;
  await p.goto(URL0 + '#lessons'); await p.waitForTimeout(500);
  await p.click('#v-lessons .diagLink'); await p.waitForSelector('#dg [data-dg=tone]');
  await p.click('[data-dg=tone]'); await p.waitForTimeout(1800); await p.click('[data-dg=heard]');
  await p.click('[data-dg=mic]'); await p.waitForFunction(() => __T.api.DG.cur === 'voice', null, { timeout: 10000 });
  await p.click('[data-dg=voice]'); await p.waitForTimeout(500); const silTxt = await p.textContent('#dgLive');
  await p.waitForFunction(() => __T.api.DG.cur === 'duplex', null, { timeout: 15000 });
  await p.click('[data-dg=duplex]'); await p.waitForTimeout(1800); await p.click('[data-dg=notheard]');
  await p.waitForFunction(() => __T.api.DG.cur === 'done', null, { timeout: 15000 });
  const txt = await p.$eval('#dgReport', e => e.value), verdict = await p.textContent('[data-dgdone]'), auto = await p.evaluate(() => ({ low: __S.lowMic, auto: __S.lowMicAuto, v: __T.api.DG.r.voice }));
  const pm = txt.match(/voiced raw (\d+)% → processed (\d+)%; effectiveGain ×([\d.]+)/), snr = txt.match(/SNR ≈ (-?\d+) dB/);
  const F = ['mic.constraints: requested=', 'channelCount', 'applied=', 'granted ec=', 'mic.chain: highpass 65 Hz + lowpass 1400 Hz', 'lowMic=on (auto)', 'mic.processing: voiced raw', 'effectiveGain', 'noiseFloor', 'SNR ≈'];
  const miss = F.filter(f => !txt.includes(f));
  rec('تقرير فحص جهازي ٦٫٧', !miss.length && pm && +pm[2] >= +pm[1] - 12 && +pm[3] > 2 && snr && +snr[1] >= 10 && /صمتاً/.test(silTxt), `ناقص: ${miss.join('، ') || 'لا'} · ${pm ? `مصوَّت خام ${pm[1]}٪ ← معالَج ${pm[2]}٪، كسب ×${pm[3]}` : 'لا سطر معالجة'} · SNR ${snr && snr[1]} · مرحلة الصمت «${silTxt.trim().slice(0, 20)}»`);
  rec('تفعيل تلقائي ونصيحة', auto.low === true && auto.auto === true && /١٥–٢٠ سم/.test(verdict), `lowMic ${auto.low} (تلقائي ${auto.auto}) · مستوى الصوت ${auto.v.vDb} ديسيبل · في الخلاصة النصيحة ${/١٥–٢٠ سم/.test(verdict)}`);
  await p.screenshot({ path: SHOT('diag_report') });
  const lay2 = await layout(p);
  rec('لا فيض في الفحص ٣٧٥', lay2.doc <= 375 && !lay2.over.length, `عرض ${lay2.doc} · خارج ${lay2.over.join(',') || 'لا'}`);
  rec('أخطاء ٤', !L.errs.length, L.errs.join(' | ') || 'لا'); await L.b.close();

  // ٤) قرار القارئ على خط القرار (±١٥ سنتاً) رغم ذيل الصدى، واقتراح المقام
  L = await launch(); p = L.p;
  await p.goto(URL0 + '#train'); await p.waitForTimeout(400); await p.click('[data-src=qari]'); await ready(p); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
  const tn = await p.evaluate(T0 => {
    const q = __T.qari, h = q.tonicInfo.hold, CT = __T.api.CT, ts = []; for (let t = h.t0 + 0.05; t <= h.t1 - 0.05; t += 0.02) { const c = CT.at(q.ct, t - q.shift); if (c != null) ts.push(c); }
    ts.sort((a, b) => a - b); const fr = q.ref.filter(p => p.c != null && p.t + q.shift >= h.t0 && p.t + q.shift <= h.t1).map(p => p.c).sort((a, b) => a - b);
    // طريقة ٦٫٦ للمقارنة: وسيط آخر «مقطع»
    const sg = segments(q.vo.map(p => ({ t: p.t, c: p.cAbs })), 0.25), old = sg[sg.length - 1].c - 1200 * Math.log2(T0 / 55);
    return { how: q.tonicInfo.how, h, drawn: ts[ts.length >> 1], ref: fr[fr.length >> 1], tonicErr: q.tonicAbs - 1200 * Math.log2(T0 / 55), old, conf: q.conf, sug: q.sug, fit: q.fit && { best: q.fit.best.m.id, s: q.fit.best.s, second: q.fit.second && q.fit.second.m.id, margin: q.fit.margin } };
  }, TONIC);
  const card = await p.evaluate(() => ({ sug: document.querySelector('#result [data-sug]') && document.querySelector('#result [data-sug]').textContent, low: !!document.querySelector('#result [data-lowconf]'), m: __T.m.id }));
  rec('قفلة القارئ على خط القرار', tn.how === 'hold' && Math.abs(tn.drawn) <= 15 && Math.abs(tn.ref) <= 15 && Math.abs(tn.tonicErr) <= 15 && tn.h.t1 < 7.75,
    `القفلة ${tn.h.t0.toFixed(2)}–${tn.h.t1.toFixed(2)} ث · الخط المرسوم فيها ${tn.drawn.toFixed(1)} سنت · طبقة القارئ فيها ${tn.ref.toFixed(1)} · القرار المقدَّر − الحقيقي ${tn.tonicErr.toFixed(1)} سنت (طريقة ٦٫٦: ${tn.old.toFixed(1)})`);
  const BAYF = ['bayati', 'husayni', 'shuri', 'muhayyar', 'ushaq'];
  rec('اقتراح المقام', !!card.sug && /اقتراح: أقرب مقام لهذا الأداء/.test(card.sug) && BAYF.includes(tn.sug) && card.m === tn.sug && !card.low,
    `«${card.sug && card.sug.trim()}» · ${JSON.stringify(tn.fit)} · ثقة ${tn.conf.low ? 'منخفضة' : 'عادية'}`);
  await p.screenshot({ path: SHOT('tonic_suggest') });
  await p.click('[data-qtonic]'); await p.waitForTimeout(300);
  const low = await p.evaluate(() => ({ mode: __T.qari.mode, how: __T.qari.tonicInfo.how, t: __T.qari.tonicAbs, txt: document.querySelector('#result').textContent }));
  rec('القرار «أخفض نغمة»', low.mode === 'low' && low.how === 'low' && Math.abs(low.t - 1200 * Math.log2(TONIC / 55)) <= 15 && /اجعل القرار قفلة الآية/.test(low.txt), `الوضع ${low.mode} · ${(low.t - 1200 * Math.log2(TONIC / 55)).toFixed(1)} سنت من القرار الحقيقي`);
  const lay3 = await layout(p);
  rec('لا فيض ٣٧٥ (القارئ)', lay3.doc <= 375 && !lay3.over.length, `عرض ${lay3.doc} · خارج ${lay3.over.join(',') || 'لا'}`);

  // ٥) ثقة رسم منخفضة: نغمات قصيرة متباعدة
  await p.selectOption('#qSurah', '88'); await p.waitForTimeout(100); await p.selectOption('#qAyah', '17');
  await p.waitForFunction(() => __T.qari && __T.qari.key === 'basit:88:17' && (__T.qari.ct || /لم أجد/.test(document.querySelector('#result').textContent)), null, { timeout: 25000 }); await p.waitForTimeout(400);
  const lc = await p.evaluate(() => { const e = document.querySelector('#result [data-lowconf]'); return { el: !!e, vis: e && e.checkVisibility(), txt: e && e.textContent, why: e && e.dataset.lowconf, conf: __T.qari.conf, sug: !!document.querySelector('#result [data-sug]') }; });
  rec('تنبيه ثقة الرسم المنخفضة', lc.el && lc.vis && /ثقة الرسم منخفضة في هذه الآية/.test(lc.txt) && !lc.sug, `«${lc.txt && lc.txt.trim()}» · السبب ${lc.why} · ${JSON.stringify(lc.conf)} · لا اقتراح مقام ${!lc.sug}`);
  await p.screenshot({ path: SHOT('lowconf') });
  rec('أخطاء ٥', !L.errs.length, L.errs.join(' | ') || 'لا'); await L.b.close();

  // ٦) ٣٩٠ داكن: بطاقة القارئ والخيارات
  L = await launch({ w: 390, h: 844, dark: true, seed: { ...BASE, lowMic: true } }); p = L.p;
  await p.goto(URL0 + '#train'); await p.waitForTimeout(400); await p.click('[data-src=qari]'); await ready(p); await p.waitForTimeout(300);
  await p.click('#trainOpts summary'); await p.waitForTimeout(150);
  const lay4 = await layout(p), chk = await p.isChecked('#oLowMic');
  await p.screenshot({ path: SHOT('dark_390'), fullPage: true });
  rec('لا فيض ٣٩٠ داكن', lay4.doc <= 390 && !lay4.over.length && chk, `عرض ${lay4.doc} · خارج ${lay4.over.join(',') || 'لا'} · الخيار محفوظ ${chk}`);
  const html = fs.readFileSync(path.join(__dirname, '../dist/index.html'), 'utf8'), sw = fs.readFileSync(path.join(__dirname, '../dist/sw.js'), 'utf8');
  rec('الإصدار', html.includes("const VERSION = '٦٫٧ — ٣٠ نوفمبر'") && /const C='maqam-v6\.7'/.test(sw) && /CT\.analyse = function/.test(html) && /function liveStep/.test(html), `VERSION ٦٫٧ ${html.includes("'٦٫٧ — ٣٠ نوفمبر'")} · maqam-v6.7 ${/maqam-v6\.7/.test(sw)}`);
  rec('أخطاء ٦', !L.errs.length, L.errs.join(' | ') || 'لا'); await L.b.close();
  console.log(fails ? `\n${fails} FAIL` : '\nALL PASS'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
