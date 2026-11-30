// اختبارات ٦٫٤: «خط اللحن» للقارئ (استخراجه وأسهمه وكلماته)، وشبحه على اللوحة، وخط صوتك الرفيع المتصل، و«انتظرني» مع القارئ
// التشغيل: node test/v64_tests.js (والخادم على 8123 يخدم dist)
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const fs = require('fs'), path = require('path');
const URL0 = 'http://localhost:8123/', WD = path.join(__dirname, 'plan_wav'), SHOT = n => path.join(__dirname, `v64_${n}.png`);
const BASE = { healthAck: true, micCheck: { reliable: true, drop: 0, at: 1 }, qarar: 147, tol: 'beg', follow: true };
let fails = 0; const rec = (n, ok, info) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}: ${info}`); };

// لحن معروف: صعود متصل من القرار إلى +٥٠٠ سنت، ثم صمت، ثم تحلية (ترعيد) على +٥٠٠، ثم نزول إلى القرار وثبات عليه
const SR = 44100;
function wav(name, x) {
  const n = x.length, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i])) * 32000), 44 + i * 2);
  const f = path.join(WD, name); fs.writeFileSync(f, b); return f;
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
const MELODY = [[0.5, null], [0.5, 0, 0], [1.3, 0, 500], [0.6, 500, 500], [0.45, null], [0.3, 500, 500], [0.75, 500, 500, true], [1.3, 500, 0], [1.0, 0, 0], [0.6, null]];
const REC = wav('v64_contour.wav', synth(MELODY, 150));
// صوتك: اللحن نفسه على قرارك، مع انقطاعات قصيرة (١٠٠ م ث) داخل المقاطع؛ وتأخّر في أوله لاختبار «انتظرني»
const withGaps = segs => segs.flatMap(s => s[1] == null || s[0] < 0.9 ? [s] : [[s[0] / 2, s[1], (s[1] + s[2]) / 2, s[3]], [0.1, null], [s[0] / 2, (s[1] + s[2]) / 2, s[2], s[3]]]);
const USER = wav('v64_user.wav', synth([[2.4, null], ...withGaps(MELODY), [3, null]], 147));
const USER_LATE = wav('v64_user_late.wav', synth([[2.4 + 3, null], ...MELODY, [4, null]], 147));
const TEXT = 'ٱهْدِنَا ٱلصِّرَٰطَ ٱلْمُسْتَقِيمَ';

async function launch(mic, seed = BASE, opts = {}) {
  const args = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'];
  if (mic) args.push('--use-file-for-fake-audio-capture=' + mic + '%noloop');
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args });
  const ctx = await b.newContext({ viewport: { width: opts.w || 375, height: opts.h || 812 }, deviceScaleFactor: 2, permissions: ['microphone'], colorScheme: opts.dark ? 'dark' : 'light' });
  await ctx.addInitScript(s => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('maqam-trainer-v1', s); sessionStorage.setItem('seeded', '1'); } }, JSON.stringify(seed));
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push('page: ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR_FAILED/.test(m.text())) errs.push('console: ' + m.text()); });
  await p.route(/everyayah\.com|islamic\.network/, r => r.abort());
  await p.route(/alquran\.cloud/, r => opts.noText ? r.abort() : r.fulfill({ status: 200, body: JSON.stringify({ data: { text: TEXT } }), headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' } }));
  if (opts.audio !== false) await p.route('**/audio/basit/001001.mp3', r => r.fulfill({ status: 200, body: fs.readFileSync(opts.audio || REC), headers: { 'Content-Type': 'audio/wav' } }));
  return { b, p, errs };
}
const ready = p => p.waitForFunction(() => document.querySelector('#result').textContent.includes('تلاوة جاهزة') && __T.qari && __T.qari.ct && document.querySelector('#ctSvg'), null, { timeout: 25000 });
const overflow = p => p.evaluate(() => ({ doc: document.documentElement.scrollWidth, vw: innerWidth, card: (() => { const c = document.querySelector('#ctCard'), r = c.getBoundingClientRect(); return Math.round(r.left) >= 0 && Math.round(r.right) <= innerWidth && c.scrollWidth <= c.clientWidth + 1; })() }));

(async () => {
  // ١) استخراج خط اللحن من تلاوة معروفة، والبطاقة بأسهمها وكلماتها، والشبح على اللوحة
  let L = await launch(null); let p = L.p;
  await p.goto(URL0 + '#train'); await p.waitForTimeout(400); await p.click('[data-src=qari]'); await ready(p);
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400);
  const ex = await p.evaluate(() => { const ct = __T.qari.ct; return { moves: ct.moves.map(m => ({ dir: m.dir, a: +m.a.t.toFixed(2), b: +m.b.t.toFixed(2), ca: Math.round(m.a.c), cb: Math.round(m.b.c) })), orns: ct.orns.map(o => [+o.t0.toFixed(2), +o.t1.toFixed(2)]), peak: Math.round(ct.peak.c - ct.lo), runs: ct.runs.length, nPts: ct.runs.reduce((a, r) => a + r.pts.length, 0), nRef: __T.qari.ref.filter(x => x.c != null).length, tonic: __T.qari.mode }; });
  const dirs = ex.moves.map(m => m.dir > 0 ? 'up' : 'down');
  rec('استخراج اللحن', dirs.length >= 2 && dirs[0] === 'up' && dirs[dirs.length - 1] === 'down' && dirs.filter(d => d === 'up').length === 1 && dirs.filter(d => d === 'down').length === 1 && Math.abs(ex.peak - 500) <= 40 && ex.orns.length >= 1 && ex.runs === 2 && ex.nPts < ex.nRef / 5,
    `الحركات ${JSON.stringify(ex.moves)} · التحلية ${JSON.stringify(ex.orns)} · أعلى نغمة فوق أخفضها بـ${ex.peak}¢ (المتوقع ٥٠٠) · مقطعان ${ex.runs} · نقاط مبسّطة ${ex.nPts} من ${ex.nRef} إطاراً`);
  const card = await p.evaluate(() => { const svg = document.querySelector('#ctSvg'), ar = [...svg.querySelectorAll('[data-arrow]')].map(e => { const P = e.getAttribute('points').split(' ').map(s => s.split(',').map(Number)); return { dir: e.dataset.dir, tipY: P[0][1], baseY: (P[1][1] + P[2][1]) / 2, tipX: P[0][0], baseX: (P[1][0] + P[2][0]) / 2 }; });
    const words = [...svg.querySelectorAll('[data-word]')].map(e => ({ w: e.textContent, x: +e.getAttribute('x') }));
    return { ar, words, paths: svg.querySelectorAll('[data-ct]').length, orn: svg.querySelectorAll('[data-orn]').length, peak: svg.querySelectorAll('[data-peak]').length, approx: (document.querySelector('[data-approx]') || {}).textContent, vis: document.querySelector('#ctCard').checkVisibility(), ayahHidden: document.querySelector('#ayahText').hidden, state: document.querySelector('#ctState').textContent }; });
  const arOK = card.ar.length >= 2 && card.ar.every(a => (a.dir === 'up' ? a.tipY < a.baseY : a.tipY > a.baseY) && a.tipX < a.baseX);
  const wordsRTL = card.words.length === 3 && card.words[0].x > card.words[1].x && card.words[1].x > card.words[2].x;
  rec('بطاقة خط اللحن', card.vis && arOK && card.ar[0].dir === 'up' && card.ar[card.ar.length - 1].dir === 'down' && wordsRTL && card.paths >= 2 && card.orn >= 1 && card.peak === 1 && card.approx === 'المحاذاة تقريبية' && card.ayahHidden,
    `ظاهرة ${card.vis} · الأسهم ${card.ar.map(a => a.dir).join('،')} برؤوس صحيحة الاتجاه (والزمن من اليمين إلى اليسار) ${arOK} · الكلمات ${card.words.map(w => w.w).join(' | ')} من اليمين ${wordsRTL} · خطوط ${card.paths} وتحلية ${card.orn} وقمة ${card.peak} · «${card.approx}» · «${card.state}»`);
  const gh = await p.evaluate(() => ({ g: __C.ghostVis, ct: !!__C.ct, ov: __C.overview }));
  rec('الشبح على اللوحة', gh.ct && gh.g && gh.g.length >= 2 && gh.g[0].dir === 'up' && gh.g[gh.g.length - 1].dir === 'down', `لحن القارئ على اللوحة ${gh.ct}، وأسهمه ${gh.g && gh.g.map(a => a.dir).join('،')}`);
  let ov = await overflow(p); await p.screenshot({ path: SHOT('card_chart_375'), fullPage: false, clip: { x: 0, y: 0, width: 375, height: 812 } });
  await (await p.$('#ctCard')).screenshot({ path: SHOT('card') });
  // لمس البطاقة: يُسمع القارئ ويتحرك المؤشر على الخط
  await p.click('#ctCard'); await p.waitForTimeout(1500); const c1 = await p.evaluate(() => ({ mode: __T.sess && __T.sess.mode, cur: __T.ctCursor && __T.ctCursor.t, vis: document.querySelector('#ctCur').getAttribute('visibility') }));
  await p.waitForTimeout(1200); const c2 = await p.evaluate(() => __T.ctCursor && __T.ctCursor.t); await (await p.$('#ctCard')).screenshot({ path: SHOT('card_playing') }); await p.screenshot({ path: SHOT('listen_chart') });
  await p.click('#ctCard'); await p.waitForTimeout(200); const c3 = await p.evaluate(() => ({ sess: !!__T.sess, vis: document.querySelector('#ctCur').getAttribute('visibility') }));
  rec('لمس البطاقة يُسمع القارئ', c1.mode === 'listen' && c1.vis === 'visible' && c2 > c1.cur + 0.8 && !c3.sess && c3.vis === 'hidden', `جلسة «${c1.mode}» · المؤشر ${c1.cur && c1.cur.toFixed(2)} ← ${c2 && c2.toFixed(2)} ث · اللمسة الثانية توقفه ${!c3.sess}`);
  rec('لا فيض عند ٣٧٥', ov.doc <= 375 && ov.card, `عرض الصفحة ${ov.doc} من ${ov.vw} · البطاقة داخل الشاشة ${ov.card}`);
  rec('أخطاء ١', !L.errs.length, L.errs.join(' | ') || 'لا'); await L.b.close();

  // ٢) عند ٣٩٠، وفي الوضع الداكن
  L = await launch(null, BASE, { w: 390, h: 844, dark: true }); p = L.p;
  await p.goto(URL0 + '#train'); await p.waitForTimeout(400); await p.click('[data-src=qari]'); await ready(p); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
  ov = await overflow(p); await p.screenshot({ path: SHOT('dark_390') });
  rec('لا فيض عند ٣٩٠ (داكن)', ov.doc <= 390 && ov.card && !L.errs.length, `عرض الصفحة ${ov.doc} · البطاقة ${ov.card} · أخطاء ${L.errs.join(' | ') || 'لا'}`); await L.b.close();

  // ٣) التدريب المباشر: خط صوتك متصل عبر الانقطاعات القصيرة، وبأسهم صعود ونزول، والشبح أمام خط الآن، ولا نغمة أثناء التلاوة
  L = await launch(USER); p = L.p;
  await p.goto(URL0 + '#train'); await p.waitForTimeout(400); await p.click('[data-src=qari]'); await ready(p);
  await p.evaluate(() => { window.__osc = 0; const P = AudioContext.prototype, o = P.createOscillator; P.createOscillator = function () { window.__osc++; return o.apply(this, arguments); }; });
  await p.click('#bLive'); await p.waitForTimeout(2600); const osc0 = await p.evaluate(() => window.__osc); await p.waitForTimeout(3700);
  const mid = await p.evaluate(() => ({ g: __C.ghostVis, nx: __C.nowX(), v: __C.voiceVis, osc: window.__osc }));
  await p.screenshot({ path: SHOT('live_375') });
  await p.waitForTimeout(4200); const late = await p.evaluate(() => ({ v: __C.voiceVis, osc: window.__osc }));
  await p.screenshot({ path: SHOT('live_375_late') });
  await p.waitForSelector('#result [data-unmeasured]', { timeout: 20000 }).catch(() => { });
  const fin = await p.evaluate(() => { const s = window.__last, v = s.voice.filter(x => x.c != null && x.t >= 0); const runs = __C.userRuns(s.voice); return { n: v.length, runs: runs.length, lens: runs.map(r => +(r[r.length - 1].t - r[0].t).toFixed(2)), arrows: (__C.voiceVis || {}).arrows, res: document.querySelector('#result').textContent.slice(0, 80) }; });
  await p.screenshot({ path: SHOT('live_result') });
  const ahead = mid.g && mid.g.some(a => a.x < mid.nx);
  // اللحن مقطعان بينهما صمت ٤٥٠ م ث؛ وانقطاعات ١٠٠ م ث داخلهما لا تقطع الخط
  rec('خط صوتك متصل', fin.runs === 2 && fin.lens.every(x => x > 1.5), `مقاطع خطّك ${fin.runs} (المتوقع ٢: انقطاعات ١٠٠ م ث لا تقطعه، وصمت ٤٥٠ م ث يقطعه) بأطوال ${fin.lens} ث · ${fin.n} إطاراً مصوَّتاً`);
  const ua = [...((mid.v || {}).arrows || []), ...((late.v || {}).arrows || [])].map(a => a.dir);
  rec('أسهم صوتك والشبح أمامك', ua.includes('up') && ua.includes('down') && ahead && mid.osc === osc0 && late.osc === osc0, `أسهم خطّك: ${[...new Set(ua)]} · سهم من لحن القارئ أمام خط الآن ${ahead} · نغمة القرار قبل البدء فقط (${osc0} مذبذباً)، وبعده أثناء التلاوة ${late.osc - osc0}`);
  rec('أخطاء ٣', !L.errs.length, L.errs.join(' | ') || 'لا'); await L.b.close();

  // ٤) «انتظرني» مع القارئ: لا يتقدّم لحنه وأنت صامت، ويتقدّم حين توافقه
  L = await launch(USER_LATE, { ...BASE, followQ: true }); p = L.p;
  await p.goto(URL0 + '#train'); await p.waitForTimeout(400); await p.click('[data-src=qari]'); await ready(p);
  const shown = await p.evaluate(() => !document.querySelector('#oFollowQL').hidden && document.querySelector('#oFollowL').hidden && document.querySelector('#oFollowQ').checked);
  await p.click('#bLive'); await p.waitForTimeout(2300 + 2600);
  const w1 = await p.evaluate(() => ({ t: __T.sess.lastT, rt: __T.sess.rt }));
  await p.screenshot({ path: SHOT('follow_wait') });
  await p.waitForTimeout(3500); const w2 = await p.evaluate(() => ({ t: __T.sess.lastT, rt: __T.sess.rt, g: __C.ghostVis }));
  await p.screenshot({ path: SHOT('follow_go') });
  rec('انتظرني مع القارئ', shown && w1.rt < 0.6 && w1.t > 2.2 && w2.rt > w1.rt + 1.5, `الخيار في «خيارات» ${shown} · وأنت صامت: زمن الجلسة ${w1.t.toFixed(1)} ث ولحن القارئ عند ${w1.rt.toFixed(2)} ث (ينتظر) · بعد أن بدأت: ${w2.t.toFixed(1)} ث ← القارئ ${w2.rt.toFixed(2)} ث`);
  await p.click('#bLive'); await p.waitForTimeout(500);
  rec('أخطاء ٤', !L.errs.length, L.errs.join(' | ') || 'لا'); await L.b.close();

  // ٥) تعذّر تحميل التلاوة: رسالة قصيرة، والباقي يعمل
  L = await launch(null, BASE, { audio: false }); p = L.p;
  await p.goto(URL0 + '#train'); await p.waitForTimeout(400); await p.click('[data-src=qari]');
  await p.waitForSelector('[data-cterr]', { timeout: 20000 }).catch(() => { });
  const er = await p.evaluate(() => ({ msg: (document.querySelector('[data-cterr]') || {}).textContent || '', text: document.querySelector('#ayahText').textContent, hid: document.querySelector('#ayahText').hidden, btn: !!document.querySelector('[data-qcap]') }));
  await p.click('[data-src=ex]'); await p.waitForTimeout(200); await p.click('#bListen'); await p.waitForTimeout(800); const works = await p.evaluate(() => __T.sess && __T.sess.mode === 'listen'); await p.click('#bListen');
  rec('تعذّر التحميل', /تعذّر تحميل تلاوة القارئ/.test(er.msg) && !er.hid && er.text.length > 3 && er.btn && works && !L.errs.length, `«${er.msg}» · نص الآية ظاهر «${er.text.slice(0, 30)}» · بديل الاستماع ${er.btn} · التمارين تعمل ${works} · أخطاء ${L.errs.join(' | ') || 'لا'}`);
  await L.b.close();

  // ٦) نص الآية غير متاح: يظهر الخط بلا كلمات
  L = await launch(null, BASE, { noText: true }); p = L.p;
  await p.goto(URL0 + '#train'); await p.waitForTimeout(400); await p.click('[data-src=qari]'); await ready(p); await p.waitForTimeout(500);
  const nt = await p.evaluate(() => ({ w: document.querySelectorAll('#ctSvg [data-word]').length, ar: document.querySelectorAll('#ctSvg [data-arrow]').length, hid: document.querySelector('#ayahText').hidden }));
  rec('بلا نص', nt.w === 0 && nt.ar >= 2 && !nt.hid && !L.errs.length, `كلمات ${nt.w} · أسهم ${nt.ar} · عنوان الآية ظاهر ${!nt.hid}`); await L.b.close();

  // ٧) تمارين المقام: خط الصوت الجديد بلا أخطاء، والإصدار
  L = await launch(path.join(__dirname, 'tone147.wav')); p = L.p;
  await p.goto(URL0 + '#train'); await p.waitForTimeout(400); await p.selectOption('#tMaqam', 'bayati'); await p.selectOption('#tEx', 'jins1');
  await p.click('#bLive'); await p.waitForTimeout(5500); const ex2 = await p.evaluate(() => ({ v: __C.voiceVis, ver: document.documentElement.innerHTML.includes('٦٫٤ — ٣٠ نوفمبر') })); await p.screenshot({ path: SHOT('exercise_live') }); await p.click('#bLive'); await p.waitForTimeout(500);
  const sw = fs.readFileSync(path.join(__dirname, '../dist/sw.js'), 'utf8');
  rec('التمارين والإصدار', ex2.v && ex2.v.runs >= 1 && /maqam-v6\.4/.test(sw) && !L.errs.length, `مقاطع الخط ${ex2.v && ex2.v.runs} · ذاكرة العامل maqam-v6.4 ${/maqam-v6\.4/.test(sw)} · أخطاء ${L.errs.join(' | ') || 'لا'}`);
  await L.b.close();
  console.log(fails ? `\n${fails} FAIL` : '\nALL PASS');
  process.exit(fails ? 1 : 0);
})();
