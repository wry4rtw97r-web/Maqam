// اختبارات ٦٫٥: لوحة واحدة فقط («خط اللحن») في «قلّد القارئ» و«تمارين المقام»، وصوتك يُرسم عليها مباشرة
// التشغيل: node test/v65_tests.js (والخادم على 8123 يخدم dist)
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const fs = require('fs'), path = require('path');
const URL0 = 'http://localhost:8123/', WD = path.join(__dirname, 'plan_wav'), SHOT = n => path.join(__dirname, `v65_${n}.png`);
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
// segs: [مدة، سنت البداية، سنت النهاية، ترعيد؟] أو [مدة، null] للصمت
function synth(segs, tonic) {
  const out = []; let ph = 0;
  for (const [d, c0, c1, tr] of segs) {
    const n = Math.round(d * SR);
    for (let i = 0; i < n; i++) {
      if (c0 == null) { out.push((Math.random() - 0.5) * 0.002); continue; }
      const u = i / n, c = c0 + (c1 - c0) * (0.5 - 0.5 * Math.cos(Math.PI * u)) + (tr ? 60 * Math.sin(2 * Math.PI * 6 * i / SR) : 4 * Math.sin(2 * Math.PI * 5 * i / SR));
      ph += 2 * Math.PI * tonic * Math.pow(2, c / 1200) / SR; const env = Math.min(1, i / (0.03 * SR), (n - i) / (0.03 * SR));
      out.push(env * 0.5 * (0.45 * Math.sin(ph) + 0.25 * Math.sin(2 * ph) + 0.15 * Math.sin(3 * ph) + 0.08 * Math.sin(4 * ph)) + (Math.random() - 0.5) * 0.003);
    }
  }
  return Float32Array.from(out);
}
// قلّد القارئ: لحن قصير معروف (صعود، تحلية، نزول)
const MELODY = [[0.5, null], [0.5, 0, 0], [1.3, 0, 500], [0.6, 500, 500], [0.45, null], [0.3, 500, 500], [0.75, 500, 500, true], [1.3, 500, 0], [1.0, 0, 0], [0.6, null]];
const REC = wav('v65_contour.wav', synth(MELODY, 150));
const USER = wav('v65_user.wav', synth([[2.4, null], ...MELODY, [3, null]], 147));
const USER_LATE = wav('v65_user_late.wav', synth([[2.4 + 3, null], ...MELODY, [4, null]], 147));
// آية طويلة: ١٦ ثانية تقريباً بحركات كثيرة، لاختبار تقدّم النافذة
const LONG = [[0.4, null]]; for (let k = 0; k < 7; k++) { const a = (k % 3) * 150, b = a + 300 + (k % 2) * 200; LONG.push([0.5, a, a], [0.6, a, b], [0.5, b, b], [0.5, b, a], [0.15, null]); } LONG.push([0.8, 0, 0], [0.5, null]);
const REC_LONG = wav('v65_long.wav', synth(LONG, 150));
const TEXT = 'ٱهْدِنَا ٱلصِّرَٰطَ ٱلْمُسْتَقِيمَ';
const TEXT_LONG = 'صِرَٰطَ ٱلَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ ٱلْمَغْضُوبِ عَلَيْهِمْ وَلَا ٱلضَّآلِّينَ';
// تمارين المقام: صوتك يؤدّي سلّم البياتي (ثانية لكل درجة بالسرعة المتوسطة)، بعد العدّ التنازلي
const BAYATI = [0, 150, 300, 500, 700, 800, 1000, 1200, 1200, 1000, 800, 700, 500, 300, 150, 0, 0];
const SCALE_VOICE = wav('v65_scale_voice.wav', synth([[2.3, null], ...BAYATI.flatMap((c, i) => { const p = i ? BAYATI[i - 1] : c; return [[0.08, p, c], [0.92, c, c]]; }), [2, null]], 147));

async function launch(mic, seed = BASE, opts = {}) {
  const args = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'];
  if (mic) args.push('--use-file-for-fake-audio-capture=' + mic + '%noloop');
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args });
  const ctx = await b.newContext({ viewport: { width: opts.w || 375, height: opts.h || 812 }, deviceScaleFactor: 2, permissions: ['microphone'], colorScheme: opts.dark ? 'dark' : 'light' });
  await ctx.addInitScript(s => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('maqam-trainer-v1', s); sessionStorage.setItem('seeded', '1'); } }, JSON.stringify(seed));
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push('page: ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR_/.test(m.text())) errs.push('console: ' + m.text()); });
  await p.route(/everyayah\.com|islamic\.network|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await p.route(/alquran\.cloud/, r => r.fulfill({ status: 200, body: JSON.stringify({ data: { text: opts.text || TEXT } }), headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' } }));
  await p.route('**/audio/basit/001001.mp3', r => r.fulfill({ status: 200, body: fs.readFileSync(opts.audio || REC), headers: { 'Content-Type': 'audio/wav' } }));
  return { b, p, errs };
}
const ready = p => p.waitForFunction(() => document.querySelector('#result').textContent.includes('تلاوة جاهزة') && __T.qari && __T.qari.ct && __C.ct === __T.qari.ct && __C.labelVis, null, { timeout: 25000 });
// لوحة واحدة: عنصر رسم واحد ظاهر بحجم لوحة في شاشة التدريب، ولا بقايا للوحة القديمة أو لرسم SVG الخاص بالبطاقة
const oneChart = p => p.evaluate(() => {
  const big = [...document.querySelectorAll('#v-train canvas, #v-train svg')].filter(e => { const r = e.getBoundingClientRect(); return r.height > 120 && r.width > 200 && e.checkVisibility(); });
  return { big: big.length, canv: document.querySelectorAll('canvas#cv').length, allCanv: document.querySelectorAll('#v-train canvas').length, old: !!document.querySelector('#ctSvg, #ctBody, #ctCur'), inCard: !!document.querySelector('#ctCard #cv') };
});
const layout = p => p.evaluate(() => {
  const tabs = document.querySelector('#tabs').getBoundingClientRect().top, b1 = document.querySelector('#bLive').getBoundingClientRect(), b2 = document.querySelector('#bListen').getBoundingClientRect(), cv = document.querySelector('#cv').getBoundingClientRect(), main = document.querySelector('main').getBoundingClientRect();
  return { vw: innerWidth, vh: innerHeight, doc: document.documentElement.scrollWidth, tabs: Math.round(tabs), btn: Math.round(Math.max(b1.bottom, b2.bottom)), btnTop: Math.round(Math.min(b1.top, b2.top)), cvH: Math.round(cv.height), cvW: Math.round(cv.width), mainW: Math.round(main.width), sy: scrollY,
    over: [...document.querySelectorAll('#v-train *')].filter(e => { const r = e.getBoundingClientRect(); return e.checkVisibility() && r.width > 0 && (r.right > innerWidth + 0.5 || r.left < -0.5); }).map(e => e.id || e.className || e.tagName).slice(0, 5) };
});

(async () => {
  // ١) تمارين المقام (سلّم البياتي): لوحة واحدة، وأسماء الدرجات تحت الخط، وأسهم صعود ثم نزول
  let L = await launch(null); let p = L.p;
  await p.goto(URL0 + '#train'); await p.waitForTimeout(500); await p.selectOption('#tMaqam', 'bayati'); await p.selectOption('#tEx', 'scale'); await p.waitForTimeout(300);
  let one = await oneChart(p); let lay = await layout(p);
  rec('لوحة واحدة (التمارين)', one.big === 1 && one.canv === 1 && one.allCanv === 1 && !one.old && one.inCard, `عناصر رسم ظاهرة بحجم لوحة ${one.big} · canvas في التدريب ${one.allCanv} · بقايا اللوحة القديمة ${one.old} · اللوحة داخل بطاقة «خط اللحن» ${one.inCard}`);
  const exI = await p.evaluate(() => { __C.draw(); const G = __C.G, lab = __C.labelVis, tg = __C.targets; const lineBottom = Math.max(...tg.map(n => G.Y(n.c)));
    return { mode: __C.mode(), labs: lab.map(l => l.w), xs: lab.map(l => Math.round(l.x)), names: tg.map(n => __T.api.MQ.bayati && n.c), first: lab[0] && lab[0].w, labY: lab.length ? Math.min(...lab.map(l => l.y)) : 0, lineBottom, side: G.side, chk: document.querySelector('#oSide').checked, leg: document.querySelector('#ctLeg').textContent, title: document.querySelector('#ctCard .ctTop b').textContent }; });
  const rtl = exI.xs.every((x, i) => !i || x < exI.xs[i - 1]);
  rec('أسماء الدرجات تحت الخط', exI.mode === 'ex' && exI.labs[0] === 'دوكاه' && exI.labs[1] === 'سيكاه' && rtl && exI.labY > exI.lineBottom + 8 && /صعود/.test(exI.leg) && /نزول/.test(exI.leg) && /أعلى نغمة/.test(exI.leg) && /مميِّزة/.test(exI.leg) && exI.title === 'خط اللحن',
    `الوضع ${exI.mode} · الظاهر: ${exI.labs.join('، ')} (من اليمين ${rtl}) · سطر الأسماء ${Math.round(exI.labY)} تحت أخفض درجة ${Math.round(exI.lineBottom)} · المفتاح «${exI.leg}»`);
  // التمرين كاملاً: تُمرَّر النافذة على زمنه كله، فتسلسل الأسهم المرسومة يطابق السلّم
  const full = await p.evaluate(() => { const tg = __C.targets, seen = new Map(), hi = Math.max(...tg.map(n => n.c)); let heads = true, peak = false;
    for (let t = 0; t <= tg[tg.length - 1].t1 + 0.5; t += 0.25) { __C.now = t; __C.draw(); const G = __C.G;
      for (const a of __C.ghostVis) { seen.set(a.i, a.dir); if (!((a.dir === 'up' ? a.tipY < a.baseY : a.tipY > a.baseY) && a.tipX < a.baseX)) heads = false; }
      if (__C.peakVis && Math.abs(__C.peakVis.y - G.Y(hi)) < 1) peak = true; }
    __C.now = 0; __C.draw();
    const out = { dirs: [...seen.entries()].sort((a, b) => a[0] - b[0]).map(e => e[1]), heads, peak, exp: [] };
    for (let i = 1; i < tg.length; i++) if (tg[i].c !== tg[i - 1].c) out.exp.push(tg[i].c > tg[i - 1].c ? 'up' : 'down');
    return out; });
  rec('أسهم السلّم صعوداً ثم نزولاً', full.dirs.join() === full.exp.join() && full.dirs.filter(d => d === 'up').length === 7 && full.dirs.filter(d => d === 'down').length === 7 && full.dirs.indexOf('down') === 7 && full.heads && full.peak,
    `الأسهم ${full.dirs.map(d => d === 'up' ? '↑' : '↓').join('')} (المتوقع ${full.exp.map(d => d === 'up' ? '↑' : '↓').join('')}) · رؤوسها باتجاه الحركة والزمن من اليمين ${full.heads} · النقطة الحمراء على أعلى درجة (الجواب) ${full.peak}`);
  rec('الزرّان ظاهران بلا تمرير (التمارين، ٣٧٥×٨١٢)', lay.btn <= lay.tabs && lay.sy === 0 && lay.cvH >= 0.45 * 812 * 0.98 && lay.cvH <= 0.55 * 812 && lay.cvW >= lay.vw - 50 && lay.doc <= 375 && !lay.over.length,
    `أسفل الزرّين ${lay.btn} وأعلى شريط التبويب ${lay.tabs} · اللوحة ${lay.cvW}×${lay.cvH} (${Math.round(lay.cvH / 8.12)}٪ من الارتفاع) · عرض الصفحة ${lay.doc} · تمرير ${lay.sy} · عناصر خارج الشاشة: ${lay.over.length ? lay.over : 'لا'}`);
  // أسماء الدرجات على الجانب: معطّلة افتراضياً، وتظهر بالخيار (للدرجات المستعملة فقط)
  await p.click('#trainOpts summary'); await p.click('#oSide'); await p.waitForTimeout(150);
  const sd = await p.evaluate(() => ({ side: __C.G.side, degs: __C.G.st.degs.length, saved: __S.sideDeg }));
  await p.click('#oSide'); await p.click('#trainOpts summary'); await p.waitForTimeout(100);
  rec('أسماء الدرجات على الجانب', !exI.side && !exI.chk && sd.side && sd.degs === 8 && sd.saved === true, `افتراضياً ${exI.side ? 'ظاهرة' : 'مخفية'} · بعد الخيار ظاهرة ${sd.side} لـ${sd.degs} درجات يستعملها التمرين (من ٨) · محفوظ ${sd.saved}`);
  await p.screenshot({ path: SHOT('exercise_idle') });
  rec('أخطاء ١', !L.errs.length, L.errs.join(' | ') || 'لا'); await L.b.close();

  // ٢) تمارين المقام مباشرة: صوتك على اللوحة نفسها، و«انتظرني» يمرّ على الدرجات
  L = await launch(SCALE_VOICE); p = L.p;
  await p.goto(URL0 + '#train'); await p.waitForTimeout(500); await p.selectOption('#tMaqam', 'bayati'); await p.selectOption('#tEx', 'scale');
  await p.click('#bLive'); await p.waitForTimeout(8200);
  const ex = await p.evaluate(() => { const s = __T.sess, G = __C.G; return { cur: s.cur, ok: s.targets.filter(n => n.ok).length, v: __C.voiceVis, cur0: __C.curVis, labs: __C.labelVis.map(l => l.w + (l.cur ? '*' : '')).join(' '), one: [...document.querySelectorAll('#v-train canvas')].length, fps: __C.fps, ms: __C.ms, inCard: __C.voice.length > 0 && __C.voice.some(v => v.c != null && G.X(G.st.sx(__C.tOfP(v))) > G.L && G.X(G.st.sx(__C.tOfP(v))) < G.R) }; });
  lay = await layout(p);
  await p.screenshot({ path: SHOT('exercise_mid') });
  rec('صوتك على لوحة التمارين', ex.one === 1 && ex.v && ex.v.runs >= 1 && ex.v.arrows.some(a => a.dir === 'up') && ex.inCard && ex.cur0 && ex.ok >= 3,
    `مقاطع خطّك ${ex.v && ex.v.runs} وأسهمه ${ex.v && ex.v.arrows.map(a => a.dir).join('،')} · مرسوم داخل اللوحة نفسها ${ex.inCard} · درجات اجتزتها ${ex.ok} (الحالية رقم ${ex.cur + 1}) · الأسماء: ${ex.labs} · رسم الإطار ${ex.ms && ex.ms.toFixed(2)} م ث`);
  rec('الزرّان ظاهران أثناء التمرين', lay.btn <= lay.tabs && lay.btnTop >= 0 && lay.doc <= 375, `الزرّان بين ${lay.btnTop} و${lay.btn} وشريط التبويب عند ${lay.tabs} (تمرير ${Math.round(lay.sy)})`);
  await p.click('#bLive'); await p.waitForTimeout(600);
  rec('أخطاء ٢', !L.errs.length, L.errs.join(' | ') || 'لا'); await L.b.close();

  // ٣) «انتظرني» في التمارين: صوتك ثابت على القرار، فتقف اللوحة عند الدرجة الثانية
  L = await launch(path.join(__dirname, 'tone147.wav')); p = L.p;
  await p.goto(URL0 + '#train'); await p.waitForTimeout(500); await p.selectOption('#tMaqam', 'bayati'); await p.selectOption('#tEx', 'scale');
  await p.click('#bLive'); await p.waitForTimeout(6500);
  const f1 = await p.evaluate(() => ({ cur: __T.sess.cur, x: __C.curVis && __C.curVis.x, an: __C.G.an, t: __T.sess.lastT, hint: document.querySelector('#hint').textContent }));
  await p.waitForTimeout(1500);
  const f2 = await p.evaluate(() => ({ cur: __T.sess.cur, x: __C.curVis && __C.curVis.x, an: __C.G.an, t: __T.sess.lastT, v: __C.voiceVis }));
  rec('انتظرني في التمارين', f1.cur === 1 && f2.cur === 1 && Math.abs(f2.x - f1.x) < 1.5 && f2.t > f1.t + 1 && f2.an - f1.an < 0.05 && /سيكاه/.test(f1.hint) && f2.v.runs >= 1,
    `الدرجة الحالية ${f1.cur + 1} ثم ${f2.cur + 1} · المؤشر ${f1.x && f1.x.toFixed(1)} ← ${f2.x && f2.x.toFixed(1)} بكسل خلال ${(f2.t - f1.t).toFixed(1)} ث (يقف) · «${f1.hint}»`);
  await p.click('#bLive'); await p.waitForTimeout(600);
  rec('أخطاء ٣', !L.errs.length, L.errs.join(' | ') || 'لا'); await L.b.close();

  // ٤) قلّد القارئ: البطاقة هي اللوحة الحية، وصوتك عليها بالمحور نفسه
  L = await launch(USER); p = L.p;
  await p.goto(URL0 + '#train'); await p.waitForTimeout(400); await p.click('[data-src=qari]'); await ready(p); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
  one = await oneChart(p); lay = await layout(p);
  rec('لوحة واحدة (القارئ)', one.big === 1 && one.allCanv === 1 && !one.old && one.inCard, `عناصر رسم ظاهرة ${one.big} · بقايا قديمة ${one.old}`);
  rec('الزرّان ظاهران بلا تمرير (القارئ، ٣٧٥×٨١٢)', lay.btn <= lay.tabs && lay.sy === 0 && lay.cvH >= 0.43 * 812 && lay.cvH <= 0.55 * 812 && lay.doc <= 375 && !lay.over.length, `أسفل الزرّين ${lay.btn} وشريط التبويب ${lay.tabs} · اللوحة ${lay.cvW}×${lay.cvH} (${Math.round(lay.cvH / 8.12)}٪) · خارج الشاشة: ${lay.over.length ? lay.over : 'لا'}`);
  await p.evaluate(() => { window.__osc = 0; const P = AudioContext.prototype, o = P.createOscillator; P.createOscillator = function () { window.__osc++; return o.apply(this, arguments); }; });
  await p.click('#bLive'); await p.waitForTimeout(2600); const osc0 = await p.evaluate(() => window.__osc); await p.waitForTimeout(3300);
  const q = await p.evaluate(() => { const G = __C.G; return { mode: __C.mode(), v: __C.voiceVis, g: __C.ghostVis.map(a => a.dir), words: __C.labelVis.map(l => l.w + (l.cur ? '*' : '')).join(' '), cur: __C.curVis, osc: window.__osc, same: G.st === __C.strip, legApprox: !document.querySelector('[data-approx]').hidden }; });
  lay = await layout(p);
  await p.screenshot({ path: SHOT('imitate_mid') });
  rec('صوتك على بطاقة القارئ', q.mode === 'qari' && q.v.runs >= 1 && q.v.arrows.length >= 1 && q.cur && q.same && q.g.length >= 1 && q.osc === osc0 && q.legApprox,
    `مقاطع خطّك ${q.v.runs} وأسهمه ${q.v.arrows.map(a => a.dir).join('،')} · مؤشر الآن عند ${q.cur && q.cur.t.toFixed(2)} ث · الكلمات: ${q.words} · أسهم القارئ ${q.g.join('،')} · لا نغمة أثناء التلاوة (${q.osc - osc0}) · «المحاذاة تقريبية» ${q.legApprox}`);
  rec('الزرّان ظاهران أثناء التقليد', lay.btn <= lay.tabs && lay.btnTop >= 0, `الزرّان بين ${lay.btnTop} و${lay.btn} وشريط التبويب ${lay.tabs}`);
  await p.click('#bLive'); await p.waitForTimeout(800);
  rec('أخطاء ٤', !L.errs.length, L.errs.join(' | ') || 'لا'); await L.b.close();

  // ٥) «انتظرني» مع القارئ على اللوحة الواحدة
  L = await launch(USER_LATE, { ...BASE, followQ: true }); p = L.p;
  await p.goto(URL0 + '#train'); await p.waitForTimeout(400); await p.click('[data-src=qari]'); await ready(p);
  await p.click('#bLive'); await p.waitForTimeout(2300 + 2600);
  const w1 = await p.evaluate(() => ({ rt: __T.sess.rt, x: __C.curVis && __C.curVis.x, t: __T.sess.lastT }));
  await p.waitForTimeout(3500); const w2 = await p.evaluate(() => ({ rt: __T.sess.rt, x: __C.curVis && __C.curVis.x, t: __T.sess.lastT, v: __C.voiceVis }));
  rec('انتظرني مع القارئ', w1.rt < 0.6 && w2.rt > w1.rt + 1.5 && w2.x < w1.x - 10 && w2.v.runs >= 1, `صامتاً: القارئ عند ${w1.rt.toFixed(2)} ث بعد ${w1.t.toFixed(1)} ث · بعد أن بدأت: ${w2.rt.toFixed(2)} ث · المؤشر تحرّك يساراً ${w1.x && w1.x.toFixed(0)} ← ${w2.x && w2.x.toFixed(0)}`);
  await p.click('#bLive'); await p.waitForTimeout(500);
  rec('أخطاء ٥', !L.errs.length, L.errs.join(' | ') || 'لا'); await L.b.close();

  // ٦) آية طويلة: النافذة تتقدّم بنعومة، والكلمة الحالية وما بعدها ظاهرتان تحت الخط
  L = await launch(null, BASE, { audio: REC_LONG, text: TEXT_LONG }); p = L.p;
  await p.goto(URL0 + '#train'); await p.waitForTimeout(400); await p.click('[data-src=qari]'); await ready(p); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
  const lg0 = await p.evaluate(() => { const G = __C.G; return { w: G.st.sx(G.st.t1) - G.st.sx(G.st.t0), PW: G.PWd, words: __C.labelVis.map(l => l.w) }; });
  await p.click('#bListen'); const samples = [];
  for (let k = 0; k < 10; k++) { await p.waitForTimeout(1100); samples.push(await p.evaluate(() => { const G = __C.G, lv = __C.labelVis, c = lv.find(l => l.cur); return { t: G.an, x: __C.curVis && __C.curVis.x, L: G.L, R: G.R, cur: c && c.w, ahead: c ? lv.filter(l => l.x < c.x - 5 && l.x > G.L).length : 0, first: lv.length && lv[0].w }; })); }
  await p.click('#bListen');
  const inView = samples.every(s => s.x == null || (s.x >= s.L && s.x <= s.R)), scrolled = new Set(samples.map(s => s.first)).size >= 2, aheadOK = samples.filter(s => s.cur && s.t < 12).every(s => s.ahead >= 1);
  rec('آية طويلة: النافذة تتقدّم', lg0.w > lg0.PW * 1.5 && inView && scrolled && aheadOK, `طول الشريط ${Math.round(lg0.w)} بكسل وعرض اللوحة ${Math.round(lg0.PW)} · المؤشر داخل اللوحة دائماً ${inView} · تغيّرت الكلمات الظاهرة ${scrolled} · الكلمة الحالية وبعدها كلمة ظاهرة ${aheadOK} (${samples.map(s => (s.cur || '—') + '+' + s.ahead).join(' | ')})`);
  rec('أخطاء ٦', !L.errs.length, L.errs.join(' | ') || 'لا'); await L.b.close();

  // ٧) الداكن عند ٣٧٥، وعند ٣٩٠: لا فيض
  L = await launch(USER, BASE, { dark: true }); p = L.p;
  await p.goto(URL0 + '#train'); await p.waitForTimeout(400); await p.click('[data-src=qari]'); await ready(p); await p.evaluate(() => document.fonts.ready);
  await p.click('#bLive'); await p.waitForTimeout(6000);
  const dk = await p.evaluate(() => { const c = __C.colors(); return { bg: c.bg, good: c.good, ink: c.ink, v: __C.voiceVis.runs }; }); lay = await layout(p);
  await p.screenshot({ path: SHOT('dark_375') });
  await p.click('#bLive'); await p.waitForTimeout(500);
  rec('الداكن ٣٧٥', /rgb\(21, 27, 44\)/.test(dk.bg) && dk.v >= 1 && lay.doc <= 375 && !lay.over.length && !L.errs.length, `خلفية اللوحة ${dk.bg} · لون الإصابة ${dk.good} · خطّك ${dk.v} · عرض الصفحة ${lay.doc} · أخطاء ${L.errs.join(' | ') || 'لا'}`); await L.b.close();
  for (const [w, h, src] of [[390, 844, 'ex'], [390, 844, 'qari']]) {
    L = await launch(null, BASE, { w, h }); p = L.p;
    await p.goto(URL0 + '#train'); await p.waitForTimeout(400); if (src === 'qari') { await p.click('[data-src=qari]'); await ready(p); }
    lay = await layout(p); one = await oneChart(p);
    rec(`لا فيض عند ${w} (${src === 'qari' ? 'القارئ' : 'التمارين'})`, lay.doc <= w && !lay.over.length && one.big === 1 && lay.btn <= lay.tabs && !L.errs.length, `عرض الصفحة ${lay.doc} · خارج الشاشة ${lay.over.length ? lay.over : 'لا'} · لوحات ${one.big} · الزرّان ${lay.btn}/${lay.tabs}`); await L.b.close();
  }

  // ٨) الإصدار وذاكرة العامل
  const html = fs.readFileSync(path.join(__dirname, '../dist/index.html'), 'utf8'), sw = fs.readFileSync(path.join(__dirname, '../dist/sw.js'), 'utf8');
  rec('الإصدار', /const VERSION = '٦٫[٥-٩]/.test(html) && /maqam-v6\.[5-9]/.test(sw) && !/id="ctBody"|id="ctSvg"/.test(html), `VERSION ٦٫٥ فأحدث ${/const VERSION = '٦٫[٥-٩]/.test(html)} · maqam-v6.5 فأحدث ${/maqam-v6\.[5-9]/.test(sw)}`);
  console.log(fails ? `\n${fails} FAIL` : '\nALL PASS');
  process.exit(fails ? 1 : 0);
})();
