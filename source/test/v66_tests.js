// اختبارات ٦٫٦: توقيتات الكلمات الدقيقة، ضربة كل كلمة، «أعلى نغمة»، سورة الغاشية ودرس النهاوند، وزر المعلّم الصوتي
// التشغيل: node test/v66_tests.js (والخادم على 8123 يخدم dist)
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const fs = require('fs'), path = require('path');
const URL0 = 'http://localhost:8123/', WD = path.join(__dirname, 'plan_wav'), SHOT = n => path.join(__dirname, `v66_${n}.png`);
const BASE = { healthAck: true, micCheck: { reliable: true, drop: 0, at: 1 }, qarar: 147, tol: 'beg', follow: true, earHinted: true };
const TEACHER = 'https://elevenlabs.io/app/talk-to?agent_id=agent_9001m8n4dcgbeh5bdd77fey6j5zw';
let fails = 0; const rec = (n, ok, info) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}: ${info}`); };

const SR = 44100;
function wav(name, x) {
  const n = x.length, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i])) * 32000), 44 + i * 2);
  const f = path.join(WD, name); fs.mkdirSync(WD, { recursive: true }); fs.writeFileSync(f, b); return f;
}
function synth(segs, tonic) {
  const out = []; let ph = 0;
  for (const [d, c0, c1] of segs) {
    const n = Math.round(d * SR);
    for (let i = 0; i < n; i++) {
      if (c0 == null) { out.push((Math.random() - 0.5) * 0.002); continue; }
      const u = i / n, c = c0 + (c1 - c0) * (0.5 - 0.5 * Math.cos(Math.PI * u)) + 4 * Math.sin(2 * Math.PI * 5 * i / SR);
      ph += 2 * Math.PI * tonic * Math.pow(2, c / 1200) / SR; const env = Math.min(1, i / (0.03 * SR), (n - i) / (0.03 * SR));
      out.push(env * 0.5 * (0.45 * Math.sin(ph) + 0.25 * Math.sin(2 * ph) + 0.15 * Math.sin(3 * ph) + 0.08 * Math.sin(4 * ph)) + (Math.random() - 0.5) * 0.003);
    }
  }
  return Float32Array.from(out);
}
// الفاتحة ١: أربع كلمات، لكل كلمة حركتها، وبينها وقفات قصيرة (الأزمنة من بداية الملف)
const FAT = [[0.5, null], [0.8, 0, 300], [0.2, null], [0.9, 300, 500], [1.2, 500, 150], [0.25, null], [1.15, 150, 0], [0.6, null]];
const FAT_WAV = wav('v66_fatiha1.wav', synth(FAT, 150));
const FAT_TEXT = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';
const FAT_SEG = { '001001': [[0, 500, 1300], [1, 1500, 2400], [2, 2400, 3600], [3, 3850, 5000]] }; // بدء العدّ من ٠ كما قد يرد من المصدر
// الغاشية ١٧: ست كلمات متصلة
const GH_W = [[0.6, 0, 200], [0.8, 200, 300], [0.45, 300, 500], [0.7, 500, 300], [0.5, 300, 200], [0.9, 200, 0]];
const GH_WAV = wav('v66_ghashiya17.wav', synth([[0.5, null], ...GH_W, [0.6, null]], 150));
let tt = 500; const GH_SEG = { '088017': GH_W.map((w, i) => { const a = tt; tt += w[0] * 1000; return [i + 1, Math.round(a), Math.round(tt)]; }) };
const GH_TEXT = 'أَفَلَا يَنظُرُونَ إِلَى ٱلْإِبِلِ كَيْفَ خُلِقَتْ';
const MIC_WAV = path.join(__dirname, 'tone147.wav');

async function launch(opts = {}) {
  const args = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required', '--use-file-for-fake-audio-capture=' + MIC_WAV];
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args });
  const ctx = await b.newContext({ viewport: { width: opts.w || 375, height: opts.h || 812 }, deviceScaleFactor: 2, permissions: ['microphone'], colorScheme: opts.dark ? 'dark' : 'light' });
  await ctx.addInitScript(s => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('maqam-trainer-v1', s); sessionStorage.setItem('seeded', '1'); } }, JSON.stringify(opts.seed || BASE));
  const p = await ctx.newPage(); const errs = [], segReq = [];
  p.on('pageerror', e => errs.push('page: ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR_/.test(m.text())) errs.push('console: ' + m.text()); });
  await p.route(/everyayah\.com|islamic\.network|fonts\.(googleapis|gstatic)\.com|elevenlabs\.io/, r => r.abort());
  const texts = { 1: FAT_TEXT, 5984: GH_TEXT }, J = { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' };
  await p.route(/alquran\.cloud\/v1\/ayah\/(\d+)/, r => { const n = +r.request().url().match(/ayah\/(\d+)/)[1]; r.fulfill({ status: 200, body: JSON.stringify({ data: { text: texts[n] || FAT_TEXT } }), headers: J }); });
  await p.route('**/audio/basit/001001.mp3', r => r.fulfill({ status: 200, body: fs.readFileSync(FAT_WAV), headers: { 'Content-Type': 'audio/wav' } }));
  await p.route('**/audio/basit/088017.mp3', r => r.fulfill({ status: 200, body: fs.readFileSync(GH_WAV), headers: { 'Content-Type': 'audio/wav' } }));
  await p.route('**/audio/*/segments_*.json', r => { const u = r.request().url(); segReq.push(u.replace(/^.*\/audio\//, 'audio/'));
    if (opts.noSeg) return r.fulfill({ status: 404, body: 'not found' });
    if (/basit\/segments_001/.test(u)) return r.fulfill({ status: 200, body: JSON.stringify(FAT_SEG), headers: J });
    if (/basit\/segments_088/.test(u)) return r.fulfill({ status: 200, body: JSON.stringify(GH_SEG), headers: J });
    r.fulfill({ status: 404, body: 'not found' }); });
  return { b, p, errs, segReq };
}
const ready = p => p.waitForFunction(() => document.querySelector('#result').textContent.includes('تلاوة جاهزة') && __T.qari && __T.qari.ct && __T.qari.text && __C.ct === __T.qari.ct && __C.labelVis && __C.labelVis.length, null, { timeout: 25000 });
const layout = p => p.evaluate(() => ({ vw: innerWidth, doc: document.documentElement.scrollWidth,
  over: [...document.querySelectorAll('.view.on *, #sheet.on *')].filter(e => { const r = e.getBoundingClientRect(); return e.checkVisibility() && r.width > 0 && (r.right > innerWidth + 0.5 || r.left < -0.5); }).map(e => e.id || e.className || e.tagName).slice(0, 5) }));
// موضع الكلمات على اللوحة: مركز كل كلمة عند منتصف زمنها، وخطّ القارئ في زمن الكلمة داخل عرضها
const geomInfo = p => p.evaluate(() => {
  __C.draw(); const G = __C.G, st = G.st, q = __T.qari;
  return { exact: q.exact, hint: document.querySelector('[data-approx]').textContent, hintHidden: document.querySelector('[data-approx]').hidden, shift: q.shift,
    labs: st.labels.map(l => ({ w: l.w, a: l.a, b: l.b, x: G.X(l.x), xm: G.X(st.sx((l.a + l.b) / 2)), xa: G.X(st.sx(l.b)), xb: G.X(st.sx(l.a)) })),
    vis: __C.labelVis.map(l => ({ w: l.w, x: l.x })), words: __C.wordVis, peak: __C.peakVis, plab: __C.peakLab, W: __C.W, H: __C.H, L: G.L, R: G.R, bot: G.bot,
    approx: __T.api.CT.align(q.ct, __T.api.CT.words(q.text)).map(w => [w.a, w.b]) };
});
const peakOK = g => { const b = g.plab; if (!b) return { ok: false, why: 'لا عنوان' }; const ov = (a, c) => a[0] < c[2] && a[2] > c[0] && a[1] < c[3] && a[3] > c[1], B = [b.x0, b.y0, b.x1, b.y1];
  const hits = b.occ.filter(o => ov(o, B)).length, dot = ov(B, [g.peak.x - 6, g.peak.y - 6, g.peak.x + 6, g.peak.y + 6]), inside = b.x0 >= g.L && b.x1 <= g.R && b.y0 >= 0 && b.y1 <= g.bot + 4, near = Math.hypot((b.x0 + b.x1) / 2 - g.peak.x, (b.y0 + b.y1) / 2 - g.peak.y) < 50;
  return { ok: !hits && !dot && inside && near, why: `يتقاطع مع ${hits} عنصر · يغطّي النقطة ${dot} · داخل اللوحة ${inside} · قريب من النقطة ${near}` }; };

(async () => {
  // ١) المحاذاة الدقيقة في الفاتحة ١
  let L = await launch(); let p = L.p;
  await p.goto(URL0 + '#train'); await p.waitForTimeout(400); await p.click('[data-src=qari]'); await ready(p); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
  let g = await geomInfo(p);
  const segs = FAT_SEG['001001'].map(([w, s, e]) => [s / 1000 - g.shift, e / 1000 - g.shift]);
  const spanOK = g.labs.length === 4 && g.labs.every((l, i) => Math.abs(l.a - segs[i][0]) < 0.002 && Math.abs(l.b - segs[i][1]) < 0.002);
  const pixOK = g.labs.every(l => Math.abs(l.x - l.xm) < 1) && g.vis.length === 4 && g.vis.every((v, i) => Math.abs(v.x - g.labs[i].x) < 1);
  const rtl = g.labs.every((l, i) => !i || (l.x < g.labs[i - 1].x && l.xb <= g.labs[i - 1].xa + 0.5));
  const diff = Math.max(...g.approx.map((a, i) => Math.abs(a[0] - segs[i][0]) + Math.abs(a[1] - segs[i][1])));
  rec('محاذاة دقيقة بأزمنة الكلمات', g.exact === true && spanOK && pixOK && rtl && diff > 0.15 && L.segReq.includes('audio/basit/segments_001.json'),
    `الأزمنة (ث بعد الإزاحة ${g.shift.toFixed(2)}): ${g.labs.map(l => `${l.w} ${l.a.toFixed(2)}–${l.b.toFixed(2)}`).join(' | ')} · مركز كل كلمة عند منتصف زمنها ${pixOK} (${g.labs.map(l => Math.round(l.x)).join('، ')} بكسل) · من اليمين إلى اليسار بلا تداخل ${rtl} · تختلف عن التقريبية بـ${diff.toFixed(2)} ث`);
  rec('تلميح المحاذاة', !g.hintHidden && /دقيقة/.test(g.hint) && !/تقريبية/.test(g.hint), `«${g.hint.trim()}»`);
  // خطّ القارئ في زمن كل كلمة يقع تحت كلمته
  const under = await p.evaluate(() => { const G = __C.G, st = G.st, ct = __C.ct; return st.labels.map(l => { const ts = []; for (let t = l.a + 0.05; t < l.b - 0.05; t += 0.05) if (__T.api.CT.at(ct, t) != null) ts.push(G.X(st.sx(t))); const xa = G.X(l.x1), xb = G.X(l.x0); return ts.length > 0 && ts.every(x => x >= xa - 0.5 && x <= xb + 0.5); }); });
  const strokes = g.words.length === 4 && g.words.every((w, i) => w.xb - w.xa > 8 && (!i || w.xb <= g.words[i - 1].xa + 0.5));
  rec('ضربة لكل كلمة', under.every(Boolean) && strokes, `خط القارئ في زمن الكلمة تحت كلمته ${under.join('،')} · ضربات الكلمات ${g.words.map(w => Math.round(w.xb - w.xa)).join('، ')} بكسل متجاورة بلا تداخل ${strokes}`);
  const pk = peakOK(g);
  rec('«أعلى نغمة» قرب النقطة الحمراء', !!g.peak && pk.ok, `النقطة (${g.peak && Math.round(g.peak.x)}، ${g.peak && Math.round(g.peak.y)}) · العنوان ${g.plab ? `[${[g.plab.x0, g.plab.y0, g.plab.x1, g.plab.y1].map(Math.round)}]` : '—'} · ${pk.why}`);
  await p.screenshot({ path: SHOT('exact_idle') });
  // الكلمة الحالية تتبع الزمن الحقيقي أثناء الاستماع
  await p.evaluate(() => { window.__hl = []; const d = __C.draw.bind(__C); __C.draw = function () { d(); if (__T.sess && __C.G) { const c = (__C.labelVis || []).filter(l => l.cur); window.__hl.push({ an: __C.G.an, cur: c.map(l => l.w) }); } }; });
  await p.click('#bListen'); await p.waitForTimeout(2900); await p.screenshot({ path: SHOT('exact_playing') });
  const pk2 = peakOK(await geomInfo(p)); await p.waitForTimeout(2700);
  const hl = await p.evaluate(() => window.__hl), spans = g.labs.map(l => [l.w, l.a, l.b]);
  let ok = 0, bad = [], n = 0, seen = new Set();
  for (const f of hl) { const near = spans.some(s => Math.abs(f.an - s[1]) < 0.04 || Math.abs(f.an - s[2]) < 0.04); if (near) continue; n++; const exp = spans.filter(s => f.an >= s[1] && f.an < s[2]).map(s => s[0]); if (exp.join() === f.cur.join()) { ok++; f.cur.forEach(w => seen.add(w)); } else if (bad.length < 3) bad.push(`${f.an.toFixed(2)}: ${f.cur.join() || '—'} بدل ${exp.join() || '—'}`); }
  rec('الكلمة الحالية تتبع الزمن', n > 60 && ok === n && seen.size === 4, `إطارات ${n} مطابقة ${ok} · الكلمات التي أُبرزت ${[...seen].join('، ')} ${bad.length ? '· ' + bad.join(' | ') : ''}`);
  rec('«أعلى نغمة» أثناء التشغيل', pk2.ok, pk2.why);
  rec('أخطاء ١', !L.errs.length, L.errs.join(' | ') || 'لا'); await L.b.close();

  // ٢) لا ملف توقيتات: المحاذاة التقريبية كما كانت
  L = await launch({ noSeg: true }); p = L.p;
  await p.goto(URL0 + '#train'); await p.waitForTimeout(400); await p.click('[data-src=qari]'); await ready(p); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(200);
  g = await geomInfo(p);
  const same = g.labs.every((l, i) => Math.abs(l.a - g.approx[i][0]) < 1e-6 && Math.abs(l.b - g.approx[i][1]) < 1e-6);
  rec('الاحتياط: المحاذاة التقريبية', g.exact === false && same && /تقريبية/.test(g.hint) && !g.hintHidden && L.segReq.length >= 1, `دقيقة ${g.exact} · تطابق المحاذاة التقريبية ${same} · «${g.hint.trim()}» · طُلب ${L.segReq.join('، ')}`);
  await p.screenshot({ path: SHOT('approx') });
  rec('أخطاء ٢', !L.errs.length, L.errs.join(' | ') || 'لا'); await L.b.close();

  // ٣) سورة الغاشية في «قلّد القارئ»، والدرس، وتمرين النهاوند
  L = await launch(); p = L.p;
  await p.goto(URL0 + '#train'); await p.waitForTimeout(400); await p.click('[data-src=qari]'); await ready(p);
  const opts = await p.$$eval('#qSurah option', o => o.map(x => [x.value, x.textContent]));
  await p.selectOption('#qSurah', '88'); await p.waitForTimeout(100);
  const ayN = await p.$$eval('#qAyah option', o => o.length); await p.selectOption('#qAyah', '17');
  await p.waitForFunction(() => __T.qari && __T.qari.key === 'basit:88:17' && __T.qari.ct && __T.qari.text && __C.ct === __T.qari.ct, null, { timeout: 25000 }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
  g = await geomInfo(p);
  const gs = GH_SEG['088017'].map(([w, s, e]) => [s / 1000 - g.shift, e / 1000 - g.shift]);
  rec('الغاشية قابلة للاختيار', opts.some(o => o[0] === '1') && opts.some(o => o[0] === '88' && o[1] === 'الغاشية') && ayN === 26 && g.labs.length === 6 && g.exact && g.labs.every((l, i) => Math.abs(l.a - gs[i][0]) < 0.002) && L.segReq.includes('audio/basit/segments_088.json'),
    `السور: ${opts.map(o => o[1]).join('، ')} · آيات الغاشية ${ayN} · الكلمات ${g.labs.map(l => l.w).join(' ')} (دقيقة ${g.exact})`);
  const pk3 = peakOK(g); rec('«أعلى نغمة» في الغاشية', pk3.ok, pk3.why);
  await p.screenshot({ path: SHOT('ghashiya') });
  // الدرس: بعد درس النهاوند، وفيه الآيات ١٧–٢٠ والتنبيه، وتمرين النهاوند قبل التقليد
  await p.click('#tabs button[data-v=lessons]'); await p.waitForTimeout(200);
  const li = await p.$$eval('[data-lesson]', e => e.map(x => x.querySelector('b').textContent));
  const gi = li.indexOf('النهاوند على آيات الغاشية');
  await p.evaluate(gi => { const Ls = window.MAQAM_DATA.lessons; for (let i = 0; i < gi; i++) Ls[i].steps.forEach((s, k) => { __S.done[Ls[i].id + ':' + k] = true; }); renderLessons(); }, gi);
  await p.click(`[data-lesson="${gi}"]`); await p.waitForTimeout(250);
  const les = await p.evaluate(gi => { const l = window.MAQAM_DATA.lessons[gi]; return { txt: document.querySelector('#pane').textContent, steps: l.steps.map(s => [s.a, s.m || '', s.ex || '', s.su || '', s.ay || '']) }; }, gi);
  const AYAT = ['أفلا ينظرون إلى الإبل كيف خلقت', 'وإلى السماء كيف رفعت', 'وإلى الجبال كيف نصبت', 'وإلى الأرض كيف سطحت'];
  const qs = les.steps.filter(s => s[0] === 'qari'), trI = les.steps.findIndex(s => s[0] === 'train' && s[1] === 'nahawand'), q0 = les.steps.findIndex(s => s[0] === 'qari');
  rec('درس النهاوند على الغاشية', gi > 0 && li[gi - 1] === 'مقام نهاوند' && AYAT.every(a => les.txt.includes(a)) && /مثال تعليمي/.test(les.txt) && /يرسم ما يفعله القارئ فعلاً/.test(les.txt) && qs.map(s => s[4]).join() === '17,18,19,20' && qs.every(s => s[3] === 88) && trI >= 0 && trI < q0,
    `موضعه ${gi + 1} بعد «${li[gi - 1]}» · الآيات الأربع في النص ${AYAT.every(a => les.txt.includes(a))} · تنبيه أن المقام مثال تعليمي ${/مثال تعليمي/.test(les.txt)} · الخطوات ${les.steps.map(s => s.filter(Boolean).join(':')).join(' | ')}`);
  let lay = await layout(p); await p.screenshot({ path: SHOT('lesson') });
  rec('لا فيض في الدرس (٣٧٥)', lay.doc <= 375 && !lay.over.length, `عرض الصفحة ${lay.doc} · خارج الشاشة ${lay.over.length ? lay.over : 'لا'}`);
  // تمرين النهاوند: خط متدرّج بأسماء الدرجات
  await p.click(`#pane [data-ltrain="${gi}:${trI}"]`); await p.waitForTimeout(400);
  const ex = await p.evaluate(() => { __C.draw(); return { mode: __C.mode(), m: __T.m.id, kind: __T.kind, labs: __C.labelVis.map(l => l.w), arrows: __C.ghostVis.length, peak: __C.peakVis, plab: __C.peakLab, L: __C.G.L, R: __C.G.R, bot: __C.G.bot }; });
  const pk4 = peakOK(ex);
  rec('تمرين النهاوند بأسماء الدرجات', ex.mode === 'ex' && ex.m === 'nahawand' && ex.kind === 'jins1' && ['رست', 'دوكاه', 'كرد', 'جهاركاه'].every(n => ex.labs.includes(n)) && ex.arrows >= 3 && pk4.ok,
    `${ex.m}/${ex.kind} · الأسماء ${ex.labs.join('، ')} · أسهم ${ex.arrows} · «أعلى نغمة»: ${pk4.why}`);
  await p.screenshot({ path: SHOT('nahawand_ex') });
  // خطوة التقليد تفتح الغاشية ١٧
  await p.click('#tabs button[data-v=lessons]'); await p.click(`[data-lesson="${gi}"]`); await p.waitForTimeout(200); await p.click(`#pane [data-lqari="${gi}:${q0}"]`);
  await p.waitForFunction(() => __T.qari && __T.qari.key === 'basit:88:17' && __T.qari.ct && __C.ct === __T.qari.ct, null, { timeout: 25000 });
  const st = await p.evaluate(() => ({ su: document.querySelector('#qSurah').value, ay: document.querySelector('#qAyah').value, src: __T.src }));
  rec('خطوة التقليد تفتح الآية', st.su === '88' && st.ay === '17' && st.src === 'qari', JSON.stringify(st));
  rec('أخطاء ٣', !L.errs.length, L.errs.join(' | ') || 'لا'); await L.b.close();

  // ٤) زر «اسأل المعلّم»: في الدروس والإعدادات، يفتح الرابط في نافذة جديدة، ويوقف الميكروفون أولاً
  L = await launch(); p = L.p;
  await p.addInitScript(() => { window.__opened = []; window.open = (u, t, f) => { window.__opened.push([u, t, f]); return null; }; });
  await p.goto(URL0 + '#lessons'); await p.waitForTimeout(500);
  const tb = await p.evaluate(() => { const b = document.querySelector('#v-lessons [data-teacher]'), n = document.querySelector('#v-lessons [data-teachnote]'); return { b: b && b.textContent, vis: b && b.checkVisibility(), note: n && n.textContent }; });
  lay = await layout(p); await p.screenshot({ path: SHOT('lessons_teacher') });
  await p.click('#tabs button[data-v=train]'); await p.click('#bLive'); await p.waitForFunction(() => __T.sess && __T.sess.mode === 'live' && __MIC.all.size > 0, null, { timeout: 15000 }); await p.waitForTimeout(800);
  const before = await p.evaluate(() => ({ mic: __MIC.all.size, tracks: [...__MIC.all].flatMap(s => s.getTracks()).length })); await p.evaluate(() => { window.__tr = [...__MIC.all].flatMap(s => s.getTracks()); });
  await p.click('#tabs button[data-v=lessons]'); await p.waitForTimeout(150);
  // التبديل إلى تبويب آخر يوقف الجلسة أصلاً؛ فنعيد تشغيلها ونضغط الزر من الإعدادات والجلسة قائمة
  await p.click('#tabs button[data-v=train]'); await p.click('#bLive'); await p.waitForFunction(() => __T.sess && __T.sess.mode === 'live' && __MIC.all.size > 0, null, { timeout: 15000 }); await p.waitForTimeout(600);
  await p.evaluate(() => { window.__tr = [...__MIC.all].flatMap(s => s.getTracks()); });
  await p.click('#qChip'); await p.waitForTimeout(200);
  const sNote = await p.evaluate(() => { const b = document.querySelector('#pane [data-teacher]'); return b && b.closest('.card').textContent; });
  await p.click('#pane [data-teacher]'); await p.waitForTimeout(300);
  const after = await p.evaluate(() => ({ sess: !!__T.sess, mic: __MIC.all.size, ended: window.__tr.every(t => t.readyState === 'ended'), opened: window.__opened, T: __T.teacherOpened }));
  await p.click('[data-close]').catch(() => { }); await p.click('#tabs button[data-v=lessons]'); await p.click('#v-lessons [data-teacher]'); await p.waitForTimeout(200);
  const op2 = await p.evaluate(() => window.__opened);
  const NOTE = 'يشرح بالصوت ولا يحكم على نغمتك؛ اللوحة هي التي تقيس. يستهلك رصيد ElevenLabs.';
  rec('زر «اسأل المعلّم»', tb.b === 'اسأل المعلّم 🎙' && tb.vis && tb.note === NOTE && sNote && sNote.includes(NOTE) && sNote.includes('اسأل المعلّم 🎙') && lay.doc <= 375 && !lay.over.length,
    `في الدروس «${tb.b}» ظاهر ${tb.vis} · الملاحظة ${tb.note === NOTE} · في الإعدادات ${!!sNote && sNote.includes(NOTE)} · عرض الصفحة ${lay.doc}`);
  rec('يفتح المعلّم ويوقف الميكروفون', before.mic >= 1 && !after.sess && after.mic === 0 && after.ended && after.opened.length === 1 && after.opened[0][0] === TEACHER && after.opened[0][1] === '_blank' && op2.length === 2 && op2[1][0] === TEACHER,
    `قبل: ميكروفون ${before.mic} · بعد: جلسة ${after.sess} · ميكروفون ${after.mic} · المسارات أُوقفت ${after.ended} · فُتح ${after.opened.map(o => o[0] + ' ' + o[1]).join()} · من الدروس ${op2.length === 2}`);
  rec('أخطاء ٤', !L.errs.length, L.errs.join(' | ') || 'لا'); await L.b.close();

  // ٥) لا فيض عند ٣٧٥ و٣٩٠ (والداكن)، أثناء التشغيل بالمحاذاة الدقيقة
  for (const [w, h, dark] of [[375, 812, false], [390, 844, true]]) {
    L = await launch({ w, h, dark }); p = L.p;
    await p.goto(URL0 + '#train'); await p.waitForTimeout(400); await p.click('[data-src=qari]'); await ready(p); await p.evaluate(() => document.fonts.ready);
    await p.click('#bListen'); await p.waitForTimeout(2200); lay = await layout(p); g = await geomInfo(p); const pk5 = peakOK(g);
    if (dark) await p.screenshot({ path: SHOT('dark_390') });
    await p.click('#bListen');
    rec(`لا فيض عند ${w}${dark ? ' (داكن)' : ''}`, lay.doc <= w && !lay.over.length && g.exact && pk5.ok && !L.errs.length, `عرض الصفحة ${lay.doc} · خارج الشاشة ${lay.over.length ? lay.over : 'لا'} · دقيقة ${g.exact} · «أعلى نغمة» ${pk5.why} · أخطاء ${L.errs.join(' | ') || 'لا'}`);
    await L.b.close();
  }

  // ٦) الإصدار وذاكرة العامل وسير العمل
  const html = fs.readFileSync(path.join(__dirname, '../dist/index.html'), 'utf8'), sw = fs.readFileSync(path.join(__dirname, '../dist/sw.js'), 'utf8'), wf = fs.readFileSync(path.join(__dirname, '../dist/.github/workflows/fetch-audio.yml'), 'utf8'), man = fs.readFileSync(path.join(__dirname, '../dist/audio_manifest.txt'), 'utf8');
  const m88 = ['basit', 'minshawi', 'husarym'].every(id => man.split('\n').filter(l => l.startsWith(id + ' 088')).length === 26) && /basit 001007 /.test(man);
  rec('الإصدار وسير العمل', /const VERSION = '٦٫[٦-٩] — /.test(html) && /const C='maqam-v6\.[6-9]'/.test(sw) && /fetch_audio\.sh/.test(wf) && /Request a Pages build/.test(wf) && m88,
    `VERSION ٦٫٦ فأحدث ${/const VERSION = '٦٫[٦-٩]/.test(html)} · maqam-v6.6+ ${/maqam-v6\.[6-9]/.test(sw)} · خطوة Quran.com ${/fetch_audio\.sh/.test(wf)} · طلب بناء Pages ${/Request a Pages build/.test(wf)} · الغاشية (٢٦ آية) لكل قارئ والفاتحة باقية ${m88}`);
  console.log(fails ? `\n${fails} FAIL` : '\nALL PASS');
  process.exit(fails ? 1 : 0);
})();
