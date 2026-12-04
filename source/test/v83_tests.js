// اختبارات ٨٫٣: كلمات «قلّد القارئ» لا تتأخر عن صوت القارئ.
// السبب: توقيتات Quran.com لبعض التلاوات المجوَّدة تبدأ بعد صوت القارئ بثوانٍ (المنشاوي ١:٤ بتسع ثوانٍ)، ورقم الكلمة كان يُقرأ من الخانة الخطأ.
// ١) وحدة بلا متصفح على ملفات audio/ الحقيقية؛ ٢) الواجهة. التشغيل: node test/v83_tests.js (والخادم على 8123 يخدم dist).
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '..'), SRC = path.join(ROOT, 'src'), AUD = path.join(ROOT, '..', 'audio');
let fails = 0; const rec = (n, ok, info) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}: ${info}`); };
(async () => {
  global.performance = global.performance || require('perf_hooks').performance; global.Pitch = require(path.join(SRC, 'pitch.js'));
  global.window = {}; eval(fs.readFileSync(path.join(SRC, 'data.js'), 'utf8')); global.MAQAM_DATA = window.MAQAM_DATA; delete global.window;
  const { CT } = require(path.join(SRC, 'contour.js'));
  // رقم الكلمة من الشكل الرباعي
  const n4 = CT.segNorm([[0, 1, 5820, 7400], [1, 2, 7410, 8010], [2, 4, 8020, 12100]]);
  rec('الشكل الرباعي: رقم الكلمة من الخانة الثانية', JSON.stringify(n4) === '[[1,5820,7400],[2,7410,8010],[4,8020,12100]]', JSON.stringify(n4));
  rec('الشكل الثلاثي كما كان', JSON.stringify(CT.segNorm([[1, 0, 960], [2, 970, 1420]])) === '[[1,0,960],[2,970,1420]]' && JSON.stringify(CT.segNorm([[0, 0, 960], [1, 970, 1420]])) === '[[1,0,960],[2,970,1420]]', '');
  const jq = fs.readFileSync(path.join(ROOT, '..', '.github', 'scripts', 'entries.jq'), 'utf8'); rec('سير العمل يقرأ رقم الكلمة من الثالث من الآخر', /\[\.\[-3\], \.\[-2\], \.\[-1\]\]/.test(jq), '');
  const m1 = JSON.parse(fs.readFileSync(path.join(AUD, 'minshawi', 'segments_001.json'))); rec('ملف المنشاوي ١:١ مصحَّح (الكلمات ١ و٢ و٤)', m1['001001'].map(e => e[0]).join() === '1,2,4', m1['001001'].map(e => e[0]).join());
  // خط مصطنع: صوت من ١ إلى ٩ ث
  const ct = { runs: [{ t0: 1, t1: 5 }, { t0: 5.4, t1: 9 }], t0: 1, dur: 9 }, W = [{ w: 'ا', n: 3 }, { w: 'ب', n: 3 }, { w: 'ج', n: 3 }];
  const mk = (...ab) => ab.map(([a, b], i) => ({ ...W[i], a, b, exact: true }));
  rec('توقيت متأخر ٤ ث يُردّ', CT.segOk(mk([5, 6], [6, 7], [7, 9]), ct) === false, JSON.stringify(CT.segUncov(mk([5, 6], [6, 7], [7, 9]), ct)));
  rec('توقيت موافق يُقبل', CT.segOk(mk([1.2, 3], [3, 6], [6, 8.8]), ct) === true, '');
  const sn = CT.segSnap(mk([1.2, 3], [3, 6], [6, 8.8]), ct); rec('الحافتان تُمدّان إلى أول الصوت وآخره', sn[0].a === 1 && sn[2].b === 9 && sn[1].a === 3, `${sn[0].a}–${sn[2].b}`);
  // ملفات حقيقية بمسار التطبيق
  const txt = { '001004': 'مَـٰلِكِ يَوْمِ ٱلدِّينِ', '001002': 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَـٰلَمِينَ' };
  const one = async (rc, k) => { const b = cp.execSync(`ffmpeg -v quiet -i ${path.join(AUD, rc, k + '.mp3')} -ac 1 -ar 48000 -f f32le -`, { maxBuffer: 1e9 }), x = new Float32Array(b.buffer, b.byteOffset, b.length / 4);
    const tr = await Pitch.track(Pitch.decimate(x, 3), 16000), A = CT.analyse(tr, { mode: 'last', maqamat: MAQAM_DATA.maqamat }), J = JSON.parse(fs.readFileSync(path.join(AUD, rc, `segments_${k.slice(0, 3)}.json`)));
    const q = { text: txt[k], wseg: CT.segNorm(J[k]), shift: A.shift }, Wd = CT.wordsFor(q, A.ct), raw = CT.exact(CT.words(txt[k]), q.wseg, A.shift);
    return { q, Wd, ct: A.ct, rawLead: raw ? raw[0].a - A.ct.t0 : null }; };
  const a = await one('minshawi', '001004');
  rec('المنشاوي ١:٤: توقيت المصدر يتأخر عن الصوت ثوانيَ فيُردّ، والكلمات تبدأ مع الصوت', a.rawLead > 5 && a.q.segBad && !a.q.exact && Math.abs(a.Wd[0].a - a.ct.t0) < 0.05 && Math.abs(a.Wd[a.Wd.length - 1].b - a.ct.dur) < 0.05, `تأخر المصدر ${a.rawLead.toFixed(2)} ث ← ${(a.Wd[0].a - a.ct.t0).toFixed(2)}`);
  const h = await one('husarym', '001002');
  rec('الحصري ١:٢: توقيت المصدر يوافق الصوت فيبقى دقيقاً', h.q.exact && !h.q.segBad && h.Wd[0].a <= h.ct.t0 + 1e-9 && h.Wd.every(w => w.exact), `${(h.Wd[0].a - h.ct.t0).toFixed(2)}`);
  // ---------- الواجهة ----------
  const html = fs.readFileSync(path.join(ROOT, 'dist', 'index.html'), 'utf8'), sw = fs.readFileSync(path.join(ROOT, 'dist', 'sw.js'), 'utf8');
  rec('الإصدار ٨٫٣ فما بعده واسم ذاكرة الخدمة معاً', /VERSION = '٨٫[٣-٩] — /.test(html) && /const C='maqam-v8\.[3-9]'/.test(sw), (sw.match(/maqam-v[\d.]+/) || [''])[0]);
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https?:\/\/(?!localhost)/, r => r.abort());
  // ٨٫٤: ملفات words_ (المحاذاة الآلية) تُحجب هنا ليبقى هذا الاختبار على مسار توقيتات المصدر وحده
  await p.route('**/audio/**', r => { const u = new URL(r.request().url()), f = path.join(AUD, u.pathname.replace(/^.*\/audio\//, '')); return fs.existsSync(f) && !/words_/.test(f) ? r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'Content-Type': f.endsWith('.json') ? 'application/json' : 'audio/mpeg' } }) : r.fulfill({ status: 404, body: '' }); });
  await p.addInitScript(t => { localStorage.setItem('ayah:4', t['001004']); localStorage.setItem('ayah:2', t['001002']); }, txt);
  await p.addInitScript(() => localStorage.setItem('maqam-trainer-v1', JSON.stringify({ healthAck: true, micCheck: { reliable: true, drop: 0, at: 1 }, qarar: 147, earHinted: true, disclaimerAck: true, followQ: false })));
  await p.goto('http://localhost:8123/#train'); await p.waitForTimeout(800);
  await p.evaluate(() => { document.querySelectorAll('.sheet.on,#sheet').forEach(x => x.classList.remove('on')); });
  const load = async (rc, ay) => { await p.evaluate(([rc, ay]) => { const $ = q => document.querySelector(q), ev = e => e.dispatchEvent(new Event('change', { bubbles: true })); __T.api.setSrc('qari'); $('#qReciter').value = rc; ev($('#qReciter')); $('#qSurah').value = '1'; ev($('#qSurah')); $('#qAyah').value = String(ay); ev($('#qAyah')); }, [rc, ay]);
    await p.waitForFunction(k => __T.qari && __T.qari.ref && __T.qari.key === k, `${rc}:1:${ay}`, { timeout: 90000 }); await p.waitForTimeout(600);
    return p.evaluate(() => { const q = __T.qari, ap = document.querySelector('#ctCard [data-approx]'); __C.draw(); const L = __C.strip && __C.strip.labels; return { text: !!q.text, exact: q.exact, bad: q.segBad, hint: ap && ap.textContent, sb: ap && ap.dataset.segbad, w0: L && L.length ? L[0].a : null, t0: q.ct.t0, wN: L && L.length ? L[L.length - 1].b : null, dur: q.ct.dur }; }); };
  const u = await load('minshawi', 4);
  rec('الواجهة — المنشاوي ١:٤: أول كلمة عند أول الصوت والتنبيه ظاهر', u.text && u.w0 != null && (u.bad && !u.exact && Math.abs(u.w0 - u.t0) < 0.05 && /توقيتات المصدر/.test(u.hint) && u.sb === '1'), JSON.stringify(u));
  const v = await load('husarym', 2);
  rec('الواجهة — الحصري ١:٢: محاذاة دقيقة بلا تنبيه', v.text && v.w0 != null && (v.exact && !v.bad && /دقيقة/.test(v.hint) && v.w0 <= v.t0 + 1e-6), JSON.stringify(v));
  rec('لا أخطاء في الصفحة', errs.length === 0, errs.join(' | ').slice(0, 200));
  await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nALL PASS'); process.exit(fails ? 1 : 0);
})();
