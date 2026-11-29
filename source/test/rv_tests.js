// اختبارات ٦٫٢: صوت القارئ الحقيقي (TD-PSOLA) والموالف
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const fs = require('fs'), path = require('path');
const WAV = path.join(__dirname, 'plan_wav/reciter_syn.wav'), URL0 = 'http://localhost:8123/';
const BASE = { healthAck: true, micCheck: { reliable: true, drop: 0, at: 1 }, qarar: 147, tol: 'beg', follow: true };
let fails = 0; const rec = (n, ok, info) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}: ${info}`); };
async function launch(mic, seed = BASE) {
  const args = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'];
  if (mic) args.push('--use-file-for-fake-audio-capture=' + mic + '%noloop');
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ['microphone'] });
  await ctx.addInitScript(s => { if (!localStorage.getItem('seeded')) { localStorage.setItem('maqam-trainer-v1', s); localStorage.setItem('seeded', '1'); } }, JSON.stringify(seed));
  await ctx.addInitScript(() => { window.__n = { osc: 0, buf: 0 }; const P = AudioContext.prototype; const o = P.createOscillator, bs = P.createBufferSource; P.createOscillator = function () { window.__n.osc++; return o.apply(this, arguments); }; P.createBufferSource = function () { window.__n.buf++; return bs.apply(this, arguments); }; });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); return { b, ctx, p, errs };
}
const route = (p, mode) => p.route(/everyayah\.com|islamic\.network/, r => (mode === 'abort-all' || (mode === 'abort-fetch' && r.request().resourceType() === 'fetch')) ? r.abort() : r.fulfill({ status: 200, body: fs.readFileSync(WAV), headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'audio/wav' } }));
const ANALYSE = (cents) => {
  const rv = __T.rv, sr = rv.sr;
  // قمة الغلاف الطيفي في منطقة F1: متوسط طيف القدرة على إطارات ٩٣ م ث، بعد تسوية الميل الطيفي، ثم تنعيم غاوسي بعرض يقارب الطبقة (فيصير غلافاً لا توافقيات)، ثم أعلى نقطة بين ٤٠٠ و٢٠٠٠ هرتز
  const lpcPeak = (x0, f0) => { const x = x0.map((v, i) => v - 0.97 * (x0[i - 1] || 0)); /* تسوية الميل الطيفي */ const G = []; for (let f = 100; f <= 2400; f += 10) G.push(f); const P = new Float64Array(G.length); const N = 2048;
    for (let p = 0; p + N <= x.length; p += N >> 1) G.forEach((f, gi) => { const w = 2 * Math.PI * f / sr; let re = 0, im = 0; for (let i = 0; i < N; i++) { const v = x[p + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1))); re += v * Math.cos(w * i); im += v * Math.sin(w * i); } P[gi] += re * re + im * im; });
    const sg = 1.0 * f0, E = G.map(f => { let s = 0, ws = 0; G.forEach((g, k) => { const w = Math.exp(-0.5 * ((g - f) / sg) ** 2); s += w * P[k]; ws += w; }); return s / ws; });
    let b = -1; G.forEach((f, k) => { if (f >= 400 && f <= 2000 && (b < 0 || E[k] > E[b])) b = k; }); return G[b]; };
  const pitch = (x, hz) => { const d = []; for (let p = 0; p + 1024 <= x.length; p += 256) { const y = Pitch.yin(x.subarray(p, p + 1024), sr, 60, 1000, 0.15); if (y && y.conf > 0.7) d.push(1200 * Math.log2(y.f / hz)); } d.sort((a, b) => a - b); return d[d.length >> 1]; };
  return cents.map(c => { const hz = 147 * Math.pow(2, c / 1200), x = rv.render(hz, 1.5); const rs = Float32Array.from({ length: Math.floor(rv.x.length / Math.pow(2, (c) / 1200 * 0) ) }, () => 0); return { c, err: pitch(x, hz), f1: lpcPeak(x, hz * Math.pow(2, (pitch(x, hz) || 0) / 1200)) }; })
    .concat([{ c: 'resample+1200', f1: lpcPeak(Float32Array.from({ length: rv.x.length >> 1 }, (_, i) => rv.x[2 * i]), 2 * rv.f0) }, { c: 'source', f1: lpcPeak(rv.x, rv.f0), f0: rv.f0 }]);
};
(async () => {
  // ١) التحميل المباشر من مصدر التلاوة
  let L = await launch(null); await route(L.p, 'ok'); await L.p.goto(URL0 + '#train'); await L.p.waitForTimeout(500);
  const card = !!(await L.p.$('#rvTrain [data-rvload]'));
  await L.p.click('#trainOpts summary'); /* ٦٫٣: بطاقة صوت القارئ داخل «خيارات» */ await L.p.click('#rvTrain [data-rvload]'); await L.p.waitForFunction(() => window.__T.rv && __T.rv.ready, null, { timeout: 30000 });
  const m = await L.p.evaluate(() => ({ inst: __S.inst, meta: __T.rv.meta, dur: __T.rv.x.length / __T.rv.sr, f0: __T.rv.f0, marks: __T.rv.marks.length, card: document.querySelector('#rvTrain').innerHTML.length }));
  rec('تحميل', card && m.inst === 'reciter' && m.dur >= 0.6 && Math.abs(1200 * Math.log2(m.f0 / 140)) < 25 && /عبد الباسط/.test(m.meta.name), `بطاقة «حمّل صوت القارئ» ظاهرة ${card} · عيّنة ${m.dur.toFixed(2)} ث من ${m.meta.name} (${m.meta.label})، طبقتها ${m.f0.toFixed(1)} هرتز، ${m.marks} علامة، والنغمة المرشدة صارت «${m.inst}»`);
  // ٢) دقة الطبقة وثبات الصيغ عبر النقل
  const A = await L.p.evaluate(ANALYSE, [-700, 0, 700, 1200, 1500]);
  const ref = A.find(x => x.c === 0).f1, shifts = A.filter(x => typeof x.c === 'number');
  rec('PSOLA الطبقة', shifts.every(x => Math.abs(x.err) <= 6), shifts.map(x => `${x.c}¢ → خطأ ${x.err.toFixed(1)}¢`).join(' · '));
  rec('PSOLA الصيغ', shifts.every(x => Math.abs(x.f1 / ref - 1) <= 0.15) && Math.abs(A.find(x => x.c === 'resample+1200').f1 / ref - 1) > 0.15, `F1 للمصدر ${A.find(x => x.c === 'source').f1} هرتز · ${shifts.map(x => `${x.c}¢: ${x.f1}`).join(' · ')} · وبإعادة العيّنات (+١٢٠٠) ${A.find(x => x.c === 'resample+1200').f1}`);
  // ٣) الاستعمال في كل عزف: نقرة درجة في المكتبة
  await L.p.click('#tabs button[data-v=lib]'); await L.p.click('#libList [data-open="bayati"]'); await L.p.evaluate(() => { window.__n = { osc: 0, buf: 0 }; });
  await L.p.click('#pane .deg >> nth=2'); await L.p.waitForTimeout(400); const n1 = await L.p.evaluate(() => window.__n);
  await L.p.click('#pane [data-playx$=":scale"]'); await L.p.waitForTimeout(1500); const n2 = await L.p.evaluate(() => window.__n); await L.p.click('[data-close]');
  rec('العزف بصوت القارئ', n1.buf >= 1 && n1.osc === 0 && n2.buf > n1.buf, `نقرة درجة: مصادر عيّنة ${n1.buf}، مذبذبات ${n1.osc} · السلّم: مصادر عيّنة ${n2.buf} (والمذبذبات للنغمة الثابتة فقط: ${n2.osc})`);
  // ٤) الحفظ بلا إنترنت بعد إعادة التحميل
  await L.p.unroute(/everyayah\.com|islamic\.network/); await route(L.p, 'abort-all'); await L.p.reload(); await L.p.waitForTimeout(1500);
  const c2 = await L.p.evaluate(() => ({ ready: !!(window.__T.rv && __T.rv.ready), name: __T.rv && __T.rv.meta.name, inst: __S.inst, card: !!document.querySelector('#rvTrain [data-rvload]') }));
  rec('الحفظ', c2.ready && c2.inst === 'reciter' && !c2.card, `بعد إعادة التحميل والشبكة مقطوعة: العيّنة جاهزة ${c2.ready} (${c2.name})، والبطاقة مخفية ${!c2.card}`);
  rec('أخطاء ١', !L.errs.length, L.errs.join(' | ') || 'لا'); await L.b.close();
  // ٥) البديل: المصدر يرفض التحميل، فتُسجَّل الآية من المكبّر (ميكروفون مزيّف يشغّل الملف نفسه)
  L = await launch(WAV); await route(L.p, 'abort-fetch'); await L.p.goto(URL0 + '#train'); await L.p.waitForTimeout(500);
  await L.p.click('#trainOpts summary'); await L.p.click('#rvTrain [data-rvload]'); await L.p.waitForSelector('#rvTrain [data-rvcap]', { timeout: 30000 }); const tip = (await L.p.textContent('#rvTrain .rvStatus')).includes('انزع السماعة');
  await L.p.click('#rvTrain [data-rvcap]'); await L.p.waitForFunction(() => window.__T.rv && __T.rv.ready, null, { timeout: 40000 }).catch(() => { });
  const f = await L.p.evaluate(() => ({ ready: !!(window.__T.rv && __T.rv.ready), f0: window.__T.rv && __T.rv.f0, dur: window.__T.rv && __T.rv.x && __T.rv.x.length / __T.rv.sr, cap: window.__T.rv && __T.rv.meta.captured, st: document.querySelector('#rvTrain').textContent.slice(0, 80) }));
  rec('البديل بالتسجيل', tip && f.ready && f.cap && Math.abs(1200 * Math.log2(f.f0 / 140)) < 25, `تعليمات «انزع السماعة» ${tip} · بعد التسجيل: جاهزة ${f.ready}، ${f.dur && f.dur.toFixed(2)} ث، طبقة ${f.f0 && f.f0.toFixed(1)} هرتز ${f.ready ? '' : f.st}`);
  rec('أخطاء ٢', !L.errs.length, L.errs.join(' | ') || 'لا'); await L.b.close();
  // ٦) الموالف وتنبيه السماعة مرة واحدة
  L = await launch(path.join(__dirname, 'plan_wav/cool.wav'), { ...BASE, follow: false }); await L.p.goto(URL0 + '#train'); await L.p.waitForTimeout(500);
  await L.p.selectOption('#tEx', 'qarar'); await L.p.click('#bLive'); await L.p.waitForTimeout(3500);
  const t = await L.p.evaluate(() => ({ vis: !document.querySelector('#tuner').hidden, T: document.querySelector('#tuT').textContent, U: document.querySelector('#tuU').textContent, C: document.querySelector('#tuC').textContent, toast: document.querySelector('#toast').textContent, hinted: __S.earHinted }));
  await L.p.click('#bLive'); await L.p.waitForTimeout(500); const hid = await L.p.evaluate(() => document.querySelector('#tuner').hidden);
  rec('الموالف', t.vis && t.T.length > 1 && t.U.length > 1 && /¢/.test(t.C) && hid && t.hinted && /سماعة أذن/.test(t.toast), `المطلوب «${t.T}» وأنت «${t.U}» والفرق «${t.C}» · يختفي بعد الإيقاف ${hid} · تنبيه السماعة: «${t.toast.slice(0, 30)}…»`);
  const ov = await L.p.evaluate(() => document.documentElement.scrollWidth <= 390); rec('٣٩٠', ov && !L.errs.length, `لا فيض أفقي ${ov}، أخطاء ${L.errs.join('|') || 'لا'}`); await L.b.close();
  process.exit(fails ? 1 : 0);
})();
