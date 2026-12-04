// اختبارات معايير القبول (القسم ٤ من plan.md) — الإصدار ٦
// التشغيل: node test/plan_tests.js [أرقام المعايير مفصولة بفواصل]
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), W = f => path.join(__dirname, 'plan_wav', f), URL0 = 'http://localhost:8123/';
const DIST = fs.readFileSync(path.join(ROOT, 'dist/index.html'), 'utf8');
const only = (process.argv[2] || '').split(',').filter(Boolean).map(Number);
const results = []; const rec = (n, ok, info) => { results.push({ n, ok: !!ok, info }); console.log(`${ok ? 'PASS' : 'FAIL'} ${n}: ${info}`); };
const today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
const BASE = { healthAck: true, micCheck: { reliable: true, drop: 0, at: 1 }, qarar: 147, tol: 'beg', follow: true };

async function launch(wav, seed, init) {
  const args = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'];
  if (wav) args.push('--use-file-for-fake-audio-capture=' + wav);
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ['microphone'] });
  if (seed) await ctx.addInitScript(s => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('maqam-trainer-v1', s); sessionStorage.setItem('seeded', '1'); } }, JSON.stringify(seed));
  await ctx.addInitScript(() => { const md = navigator.mediaDevices; if (!md) return; const o = md.getUserMedia.bind(md); window.__gum = 0; window.__streams = []; md.getUserMedia = async c => { window.__gum++; window.__gumC = c; const s = await o(c); window.__streams.push(s); return s; }; });
  if (init) await ctx.addInitScript(init);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  return { b, p, errs };
}
const wait = ms => new Promise(r => setTimeout(r, ms));
async function waitResult(p, ms) { await p.waitForSelector('#result [data-unmeasured]', { timeout: ms }); }
async function live(wavName, seed, setup, opts = {}) {
  const L = await launch((path.isAbsolute(wavName) ? wavName : W(wavName)) + (opts.loop ? '' : '%noloop'), { ...BASE, ...seed }, opts.init);
  await L.p.goto(URL0 + '#train'); await L.p.waitForTimeout(500);
  if (setup) await setup(L.p);
  return L;
}
async function routeQari(p, recWav) {
  await p.route('https://everyayah.com/**', r => r.fulfill({ status: 200, body: fs.readFileSync(W(recWav)), headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'audio/wav' } }));
  await p.route('https://cdn.islamic.network/**', r => r.abort());
  await p.route('https://api.alquran.cloud/**', r => r.fulfill({ status: 200, body: JSON.stringify({ data: { text: 'نص الآية' } }), headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' } }));
}
async function imitate(userWav, ayah, before, recWav = 'rec_cont.wav', seed = {}) {
  const L = await launch(W(userWav) + '%noloop', { ...BASE, ...seed });
  await routeQari(L.p, recWav);
  await L.p.goto(URL0 + '#train'); await L.p.waitForTimeout(400);
  await L.p.click('[data-src=qari]'); await L.p.waitForFunction(() => document.querySelector('#result').textContent.includes('تلاوة جاهزة'), null, { timeout: 15000 });
  if (ayah && ayah !== 1) { await L.p.selectOption('#qAyah', String(ayah)); await L.p.waitForTimeout(300); await L.p.waitForFunction(() => document.querySelector('#result').textContent.includes('تلاوة جاهزة'), null, { timeout: 15000 }); }
  if (before) await L.p.evaluate(before);
  await L.p.click('#bLive'); await waitResult(L.p, 30000); await L.p.waitForTimeout(300);
  return L;
}
const txt = async (p, sel) => (await p.$eval(sel, e => e.textContent).catch(() => '')).replace(/\s+/g, ' ');
const centsOff = (a, b) => 1200 * Math.log2(a / b);

const TESTS = [];
const T = (ns, name, fn) => TESTS.push({ ns, name, fn });

// ---------- فحص الشيفرة والبيانات ----------
T([1, 2, 3, 33], 'بيانات', async () => {
  let ok = true, info = '';
  try { execSync('node src/data_build.js', { cwd: ROOT, stdio: 'pipe' }); } catch (e) { ok = false; info = String(e.stderr); }
  global.window = {}; eval(fs.readFileSync(path.join(ROOT, 'src/data.js'), 'utf8')); const D = window.MAQAM_DATA, M = Object.fromEntries(D.maqamat.map(m => [m.id, m]));
  // ٧٫٨: حُذفت الفروع (ومنها الشهناز والحجاز كار والمحيّر)؛ يُفحص بدلها أن الباقي ثمانية أصول بلا حقول فروع
  const nk = D.maqamat.length === 8 && D.maqamat.every(m => !m.parent && !m.diff) && !M.shahnaz && !M.hijazkar;
  rec(1, ok && nk, `فحص القوالب والغمّاز في البناء: ${ok ? 'ينجح' : 'يفشل ' + info}; ثمانية أصول بلا فروع: ${nk}; سيكاه: ${JSON.stringify(M.sikah.ajnas.map(j => [j.name, j.from, j.to]))}`);
  { const st = D.lessons.find(l => l.id === 'tabaqat').steps[1]; rec(2, !M.muhayyar && st.a === 'train' && st.m === 'bayati' && st.ex === 'nuzul', 'خطوة النزول من الجواب (كانت على المحيّر) = ' + JSON.stringify([st.m, st.ex])); }
  const t5 = DIST.includes('قيل هو البياتي منقولاً إلى النوا، وعند الماليزيين النوا طبقة وسطى، فقد يكون اسم طبقة (M2، M3)');
  const t6 = DIST.includes('الغالب عند المعلّمين الافتتاح بالبياتي على القرار والختم على القرار لا الجواب. والشرط في المسابقات الماليزية أن يُختم بمقام الافتتاح، وبعضهم يبدأ بالرست');
  const t10 = DIST.includes('من كتاب علم الصوت والمهارات الصوتية (مركز المعارف ٢٠٢١)، ونفع الحبس غير مثبت بحثياً'), no = !DIST.includes('تتفق المصادر');
  rec(3, t5 && t6 && t10 && no, `خ٥ ${t5} · خ٦ ${t6} · خ١٠ ${t10} · لا «تتفق المصادر» ${no}`);
  const drop = k => { try { execSync('node src/data_build.js', { cwd: ROOT, stdio: 'pipe', env: { ...process.env, DROP_CITE: k } }); return 0; } catch (e) { return e.status; } };
  const a = drop('bayati.note.src'), b = drop('bayati.char.grade'), c = drop('lesson:open.intro.src');
  execSync('node src/data_build.js', { cwd: ROOT, stdio: 'pipe' });
  rec(33, a === 1 && b === 1 && c === 1, `حذف src من bayati.note → خروج ${a}; حذف grade من bayati.char → ${b}; حذف src من درس الافتتاح → ${c}`);
});
T([19, 26, 47], 'فحص النص', async () => {
  const noGrade = !DIST.includes('درجة التلاوة');
  rec('19a', noGrade, 'لا «درجة التلاوة» في الشيفرة ولا الواجهة: ' + noGrade);
  // ب٤: لا ثابت زمني يقارَن به المستخدم في شيفرة المدود
  const fnSrc = n => { const i = DIST.indexOf('function ' + n + '('); if (i < 0) return ''; let d = 0, j = DIST.indexOf('{', i); for (let k = j; k < DIST.length; k++) { if (DIST[k] === '{') d++; else if (DIST[k] === '}') { d--; if (!d) return DIST.slice(i, k + 1); } } return ''; };
  const madd = ['maddResult', 'longCheck', 'pauseRuns', 'validRuns', 'maxD6', 'vadStep'].map(fnSrc).join('\n');
  const cmpDur = madd.match(/(?<!\/\s*)\b(d2|d4|d6|d|dur)\s*[<>]=?\s*[\d.]+/g) || [], ms = madd.match(/\bms\b|م ث|مللي|\b\d{3,}\s*\/\s*1000/g) || [];
  const harakah = /حركة\s*=\s*[\d٠-٩]|[\d٠-٩]+\s*(م ث|ms)\s*(لل|ل)?حركة/.test(DIST);
  rec(26, madd.length > 500 && !cmpDur.length && !ms.length && !harakah, `مقارنة مدة بثابت: ${cmpDur.length ? cmpDur : 'لا'} · وحدات مللي ثانية: ${ms.length ? ms : 'لا'} · ثابت للحركة: ${harakah}`);
  const ui = DIST.replace(/\/\*[\s\S]*?\*\//g, ''), bad = [/ترعيد/, /\bjitter\b/i, /\bshimmer\b/i, /\bHNR\b/, /\bCPP\b/, /\bSPL\b/].filter(w => w.test(ui)).map(String);
  const salim = /(^|[^؀-ۿ])(سليم|مريض)([^؀-ۿ]|$)/.test(ui);
  const tajScore = /(درجة|نتيجة|تقييم)\s+(الغنة|الإخفاء|الإدغام|التفخيم|الروم|القلقلة|التجويد)/.test(ui);
  rec(47, !bad.length && !salim && !tajScore, `كلمات ممنوعة: ${bad.length ? bad : 'لا'} · «سليم/مريض»: ${salim} · درجة لحكم تجويدي: ${tajScore}`);
});
// ---------- في الصفحة بلا ميكروفون ----------
T([4, 17, 34, 35, 5], 'الواجهة', async () => {
  const L = await launch(null, { ...BASE, rangeHz: [120, 180, 300] }); const p = L.p;
  await p.goto(URL0 + '#train'); await p.waitForTimeout(500);
  const sab = await p.evaluate(() => __T.api.exNotes(__T.api.MQ.saba, 'tabaqat').map(x => x[0]));
  rec(4, sab.includes(1100) && !sab.includes(1200), 'أهداف طبقات الصبا: ' + sab.join(','));
  // أ٦ الإحماء
  const w = await p.evaluate(() => ({ n: __T.api.WARM.length, timers: __T.api.WARM.every(x => x.full > 0 && x.short > 0), short: __T.api.wuList('short').reduce((a, x) => a + x.dur, 0), names: __T.api.WARM.map(x => x.t) }));
  await p.click('[data-warm="short"]'); await p.waitForTimeout(200);
  const li = await p.$$eval('ol.wu li', e => e.map(x => +x.dataset.dur));
  await p.click('[data-wu="go"]'); await p.waitForTimeout(2200); const clock = await txt(p, '#wuClock');
  for (let i = 0; i < 7; i++) { if (await p.$('[data-wu="tone"]')) { await p.click('[data-wu="tone"]'); await p.waitForTimeout(150); } if (i < 6) await p.click('[data-wu="next"]'); await p.waitForTimeout(100); }
  await p.click('[data-wu="skip"]'); await p.click('#qChip'); await p.click('#pane [data-warm="cool"]'); await p.waitForTimeout(200); await p.click('[data-wu="tone"]'); await p.waitForTimeout(200);
  const gl = await p.evaluate(() => ({ g: __T.glides, c: __T.api.comfortHz() }));
  const inR = gl.g.length >= 3 && gl.g.every(x => [x.from, x.to].every(f => f >= gl.c[0] - 0.01 && f <= gl.c[1] + 0.01));
  rec(17, w.n === 7 && w.timers && li.length === 7 && li.every(x => x > 0) && w.short <= 300 && inR && clock !== '٠:٣٠',
    `خطوات ${w.n} (${w.names.join('، ')}) لكلٍّ مؤقت، والمؤقت يعدّ (${clock}) · القصيرة ${w.short} ث · ${gl.g.length} نغمات انزلاق كلها داخل ${gl.c.map(Math.round)} هرتز: ${inR}`);
  await p.click('[data-wu="skip"]').catch(() => { });
  // ب١٠ المدود
  const D = await p.evaluate(() => window.MAQAM_DATA.madd.note);
  const tbl = ['الطبيعي ٢', 'المتصل والمنفصل ٤ أو ٥ (المقدَّم ٤)', 'العارض للسكون ٢ أو ٤ أو ٦', 'اللازم ٦', 'المقادير تُضبط بالمشافهة عن شيخ متقن'].every(x => D.includes(x));
  const PH = 'المقادير تُضبط بالمشافهة عن شيخ متقن'; const screens = {};
  await p.click('#tabs button[data-v=lessons]'); const li2 = await p.$$eval('[data-lesson]', e => e.map(x => x.textContent));
  const mi = li2.findIndex(x => x.includes('المدود والزمن')); await p.click(`[data-lesson="${mi}"]`); await p.waitForTimeout(150); screens['درس المدود'] = (await txt(p, '#pane')).includes(PH); await p.click('[data-close]');
  const bi = li2.findIndex(x => x.includes('مقام بياتي')); await p.click(`[data-lesson="${bi}"]`).catch(() => { }); await p.waitForTimeout(150);
  screens['خطوة «اقرأ آية به»'] = await p.$$eval('#pane .step', (e, ph) => e.filter(x => x.textContent.includes('مدّ وغنّة')).every(x => x.textContent.includes(ph)), PH).catch(() => false); await p.click('[data-close]').catch(() => { });
  await p.click('#tabs button[data-v=train]'); await p.selectOption('#tEx', 'madd246'); screens['تمرين ٢:٤:٦'] = (await txt(p, '#trainNote')).includes(PH);
  await p.click('#qChip'); await p.click('#pane details summary'); screens['عن الأداة'] = (await txt(p, '#pane details')).includes(PH); await p.click('[data-close]');
  rec('34a', tbl && Object.values(screens).every(Boolean), `جدول المقادير كما في الخطة: ${tbl} · عبارة المشافهة في: ${JSON.stringify(screens)}`);
  // ج١ القفلة
  await p.selectOption('#tMaqam', 'bayati'); await p.selectOption('#tEx', 'qafla');
  const q = await p.evaluate(() => __T.api.exNotes(__T.api.MQ.bayati, 'qafla').filter(x => x[0] != null).map(x => x[0]).join(','));
  const nb = await txt(p, '#trainNote'); await p.selectOption('#tMaqam', 'rast'); const nr = await txt(p, '#trainNote');
  await p.click('#tabs button[data-v=lib]'); await p.click('#libList [data-open="rast"]'); const card = await txt(p, '#pane'); await p.click('[data-close]');
  const want = '800,700,500,300,700,500,300,150,500,300,150,0';
  rec(35, q === want && nb.includes('من الموسيقى الفنية') && nr.includes('لا قفلة منصوصة؛ خذها من القارئ') && card.includes('لا قفلة منصوصة؛ خذها من القارئ'), `أهداف البياتي ${q} · وسم «من الموسيقى الفنية»: ${nb.includes('من الموسيقى الفنية')} · الرست: ${nr.includes('لا قفلة منصوصة')} وفي بطاقته: ${card.includes('لا قفلة منصوصة')}`);
  // خ٨/أ١: القيود في الشيفرة
  // ٦٫٧: الطلب الأول في قائمة REQS (مع قناة واحدة) ثم بدائل أقلّ عند رفض الجهاز
  const st = /REQS = \[\{ echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: \{ ideal: 1 \} \}/.test(DIST) && /getUserMedia\(\{ audio: REQS\[k\] \}\)/.test(DIST) && !/(echoCancellation|noiseSuppression|autoGainControl)\s*:\s*true/.test(DIST) && !/openMic\((true|aec)/.test(DIST);
  rec('5a', st, 'الشيفرة لا تطلب أي خاصية من الثلاث بقيمة true: ' + st);
  const ov = await p.evaluate(() => document.documentElement.scrollWidth <= 390);
  rec('ui', ov && !L.errs.length, 'لا فيض أفقي على ٣٩٠: ' + ov + ' · أخطاء الصفحة: ' + (L.errs.length ? L.errs : 'لا'));
  await L.b.close();
});
T([11, 12, 18, 21, 22, 27, 28, 30, 32], 'تحليل التسجيلات المرفوعة', async () => {
  const L = await launch(null, { ...BASE }); const p = L.p; await p.goto(URL0 + '#train'); await p.waitForTimeout(500); const reports = [];
  const up = async (m, kind, wav, seed, tonic) => {
    await p.evaluate(([m, kind, seed]) => { Object.assign(__S, seed || {}); __T.api.setTrain(m, kind); document.querySelector('#result').innerHTML = ''; }, [m, kind, seed]);
    await p.setInputFiles('#fUp', W(wav)); await waitResult(p, 20000);
    if (tonic) { await p.click(`[data-tonic="${tonic}"]`); await p.waitForTimeout(300); }
    reports.push(await p.$('#result [data-unmeasured]') ? 1 : 0);
    return p.evaluate(() => JSON.parse(JSON.stringify({ sc: __T.lastScore, off: __T.lastOff, lay: __T.lastLayers, st: __T.lastStages, vib: __T.lastVib, oc: __T.lastOC, cv: __T.lastCloseVerdict, strain: __T.lastStrain, html: document.querySelector('#result').innerHTML })));
  };
  const okOf = (r, c) => r.sc.per.filter(n => n.c === c).map(n => n.ok);
  let a = await up('bayati', 'holds', 'holds_b120.wav', { tol: 'beg' }), b = await up('bayati', 'holds', 'holds_b140.wav');
  rec(11, okOf(a, 150).every(x => x === false) && okOf(b, 150).every(x => x === true), `البياتي ١٥٠: الأداء على ١٢٠ → ${okOf(a, 150)} (نسبة الإصابة ${a.sc.per.find(n => n.c === 150).hit.toFixed(2)}) · على ١٤٠ → ${okOf(b, 150)} (${b.sc.per.find(n => n.c === 150).hit.toFixed(2)})`);
  a = await up('bayati', 'holds', 'holds_b0p30.wav', null, 'saved'); b = await up('sikah', 'holds', 'holds_s180.wav');
  rec(12, okOf(a, 0).every(x => x === true) && okOf(b, 150).every(x => x === false), `+٣٠ على القرار (غير مميِّزة) → ${okOf(a, 0)} · +٣٠ على سيكاه ١٥٠ (مميِّزة ±٢٥) → ${okOf(b, 150)}`);
  a = await up('bayati', 'free', 'off60.wav'); b = await up('bayati', 'free', 'off20.wav');
  rec(18, a.off.length === 1 && b.off.length === 0, `+٦٠/٥٠٠ م ث → ${a.off.length} حدث (${a.off.map(e => '+' + Math.round(e.dev) + ' عند ' + e.t.toFixed(2)).join()}) · +٢٠ → ${b.off.length}`);
  a = await up('bayati', 'tabaqat', 'tabaqat3.wav'); b = await up('bayati', 'tabaqat', 'tabaqat2.wav');
  const a3 = a.html.includes('٣ ✓'), b2 = b.html.includes('٢ ✗');
  rec(21, a.lay.n === 3 && b.lay.n === 2 && a3 && b2, `مع ١٢٠٠ → ${a.lay.n} («٣ ✓»: ${a3}) · بلاه → ${b.lay.n} («٢ ✗»: ${b2})`);
  a = await up('bayati', 'tabaqatMY', 'my.wav', { qarar: 110, rangeMax: [100, 460] });
  rec(22, a.st && a.st.rising && a.st.falling && a.st.lastOK && a.st.peak === 3, `وسائط المراحل: ${a.st && a.st.meds.map(Math.round)} · ذروة في المرحلة ${a.st && a.st.peak + 1} · الأخيرة ±٢٥: ${a.st && a.st.lastOK}`);
  await p.evaluate(() => { __S.qarar = 147; __S.rangeMax = null; });
  a = await up('bayati', 'free', 'vib55.wav'); b = await up('bayati', 'free', 'vib35.wav'); const c = await up('bayati', 'free', 'vib0.wav');
  rec(27, a.vib && Math.abs(a.vib.rate - 5.5) <= 0.2 && Math.abs(a.vib.ext - 50) <= 5, `٥٫٥ هرتز ±٥٠ → ${a.vib && a.vib.rate && a.vib.rate.toFixed(2)} هرتز، ±${a.vib && a.vib.ext && a.vib.ext.toFixed(1)} (${a.vib && a.vib.label})`);
  rec(28, b.vib && b.vib.label === 'بطيء' && c.vib && c.vib.label === 'لا اهتزاز', `٣٫٥ هرتز → «${b.vib && b.vib.label}» (${b.vib && b.vib.rate && b.vib.rate.toFixed(2)}) · الثابتة → «${c.vib && c.vib.label}»`);
  a = await up('bayati', 'free', 'oc_bs.wav'); b = await up('bayati', 'free', 'oc_bb.wav');
  rec(30, a.oc && !a.oc.same && a.html.includes('data-ocwarn') && b.cv === 'ممتاز', `بياتي ثم صبا: ${a.oc && a.oc.a}→${a.oc && a.oc.b} تنبيه: ${a.html.includes('data-ocwarn')} · بياتي على القرار: «${b.cv}» (${b.oc && b.oc.a}→${b.oc && b.oc.b})`);
  a = await up('bayati', 'free', 'strain40.wav', { rangeMax: [100, 300] }); b = await up('bayati', 'free', 'strain10.wav', { rangeMax: [100, 300] });
  rec(32, a.html.includes('data-strain') && !b.html.includes('data-strain'), `٤٠٪ → نسبة ${(a.strain * 100).toFixed(0)}٪ ورسالة «اخفض القرار»: ${a.html.includes('data-strain')} · ١٠٪ → ${(b.strain * 100).toFixed(0)}٪ ورسالة: ${b.html.includes('data-strain')}`);
  rec('19b', reports.every(Boolean), `سطر «غير مقيس» في ${reports.filter(Boolean).length} من ${reports.length} تقريراً (مرفوعة) · أخطاء: ${L.errs.length ? L.errs : 'لا'}`);
  await L.b.close();
});
// ---------- بميكروفون مزيّف ----------
T([8, 10], 'التنبيه الصحي', async () => {
  const L = await launch(W('cool.wav') + '%noloop', null); const p = L.p; await p.goto(URL0 + '#train'); await p.waitForTimeout(500);
  await p.click('#bLive'); await p.waitForTimeout(600);
  const card = await txt(p, '#pane'), s1 = await p.evaluate(() => ({ gum: window.__gum, sess: !!__T.sess }));
  await p.click('[data-hack]'); await p.waitForTimeout(400); const mc = !!(await p.$('[data-mcheck]')); const s2 = await p.evaluate(() => ({ gum: window.__gum, sess: !!__T.sess, ack: __S.healthAck }));
  await p.click('[data-mlater]'); await p.waitForTimeout(1500); const s3 = await p.evaluate(() => ({ gum: window.__gum, mode: __T.sess && __T.sess.mode }));
  rec(8, card.includes('قبل أن تبدأ') && s1.gum === 0 && !s1.sess && s2.gum === 0 && s2.ack && s3.mode === 'live', `قبل الإقرار: بطاقة ظاهرة، فتح الميكروفون ${s1.gum} مرة، جلسة ${s1.sess} · بعده: فحص الميكروفون معروض ${mc}، ثم الجلسة ${s3.mode}`);
  const items = ['أكثر من أسبوعين', 'ألم', 'التنحنح', 'يزيد خلال اليوم', 'إيصال الصوت', 'الطبيب'].filter(x => !card.includes(x));
  rec(10, card.includes('للتدريب لا للتشخيص') && !items.length, `«للتدريب لا للتشخيص» حاضرة: ${card.includes('للتدريب لا للتشخيص')} · بنود ناقصة: ${items.length ? items : 'لا'}`);
  await L.b.close();
});
T([9, '5b'], 'ألم/بحة وشارة القياس', async () => {
  let L = await live('../tone147.wav', {}, null, { loop: true }); let p = L.p;
  await p.click('#bLive'); await p.waitForTimeout(3000);
  const before = await p.evaluate(() => ({ mode: __T.sess && __T.sess.mode, tracks: window.__streams.flatMap(s => s.getTracks()).filter(t => t.readyState === 'live').length, approx: !document.querySelector('#bApprox').hidden }));
  const r = await p.evaluate(async () => { const t0 = performance.now(); document.getElementById('bPain').click(); await new Promise(r => setTimeout(r, 1000)); return { ms: performance.now() - t0, stopMs: __T.pain.ms, live: window.__streams.flatMap(s => s.getTracks()).filter(t => t.readyState === 'live').length, ctx: __AE.ctx.state, sess: !!__T.sess, buses: __AE.buses.size, drone: !!__AE.droneBus, rest: !!document.querySelector('[data-rest]') }; });
  rec(9, before.mode === 'live' && before.tracks > 0 && r.live === 0 && r.ctx === 'suspended' && !r.sess && !r.drone && r.rest && r.stopMs < 1000, `قبل: جلسة ${before.mode} ومسارات ميكروفون ${before.tracks} · بعد الضغط: أُوقف كل شيء في ${r.stopMs.toFixed(1)} م ث، مسارات حيّة ${r.live}، الصوت ${r.ctx}، نصيحة الراحة ${r.rest}`);
  await L.b.close();
  L = await live('../tone147.wav', {}, null, { loop: true, init: () => { const g = MediaStreamTrack.prototype.getSettings; MediaStreamTrack.prototype.getSettings = function () { return { ...g.call(this), echoCancellation: true }; }; } }); p = L.p;
  await p.click('#bLive'); await p.waitForTimeout(1200); const ap = await p.evaluate(() => ({ vis: !document.querySelector('#bApprox').hidden, txt: document.querySelector('#bApprox').textContent }));
  rec('5b', !before.approx && ap.vis && ap.txt === 'قياس تقريبي', `بلا قيد مفعّل: الشارة ظاهرة ${before.approx} · حين يعيد getSettings() إلغاء الصدى true: «${ap.txt}» ظاهرة ${ap.vis}`);
  await L.b.close();
});
T([6], 'فحص الموثوقية', async () => {
  const one = async wav => {
    const L = await live(wav, { micCheck: null }); const p = L.p;
    await p.click('#qChip'); await p.click('[data-mcsheet]'); await p.click('[data-mcheck]');
    await p.waitForSelector('[data-mc]', { timeout: 20000 }); const r = await p.evaluate(() => ({ mc: __S.micCheck, tag: document.querySelector('[data-mc]').dataset.mc, txt: document.querySelector('[data-mc]').textContent }));
    await p.click('[data-close]'); await p.selectOption('#tEx', 'madd246'); const note = await txt(p, '#trainNote'); await p.click('#bLive'); await p.waitForTimeout(700);
    const g = await p.evaluate(() => ({ sess: !!__T.sess, maddOK: __T.api.maddOK(), unrel: !document.querySelector('#bUnrel').hidden, toast: document.querySelector('#toast').textContent }));
    await L.b.close(); return { ...r, ...g, note };
  };
  const a = await one(W('mc_const.wav')), b = await one(W('mc_drop.wav'));
  rec(6, a.tag === 'ok' && a.mc.reliable && !a.unrel && a.maddOK && b.tag === 'bad' && !b.mc.reliable && b.unrel && !b.maddOK && !b.sess && b.note.includes('معطّل'),
    `ثابتة: هبوط ${a.mc.drop} dB → ${a.tag} وب٣/ب٤ مفعّلان ${a.maddOK} · هبوط ٦ dB: ${b.mc.drop} dB → «${b.txt.slice(0, 18)}…» وب٣/ب٤ معطّلان ${!b.maddOK} (لم تبدأ جلسة ٢:٤:٦: ${!b.sess})`);
});
T([7], 'طول النفس', async () => {
  let L = await live(W('breath.wav'), {}, async p => { await p.selectOption('#tEx', 'breath'); });
  await L.p.click('#bLive'); await waitResult(L.p, 30000); const a = await L.p.evaluate(() => __T.lastBreath); await L.b.close();
  L = await live(W('breath.wav'), { breathSet: { list: [12.3, 7], last: Date.now() - 70000 } }, async p => { await p.selectOption('#tEx', 'breath'); });
  await L.p.click('#bLive'); await waitResult(L.p, 30000); const b = await L.p.evaluate(() => __T.lastBreath); await L.b.close();
  rec(7, Math.abs(a.sec - 10) <= 0.3 && b.n === 3 && b.best === 12.3, `٢٠ ث بانقطاع ٠٫٥ ث عند العاشرة → ${a.sec.toFixed(2)} ث · المحاولات ${b.list.join('، ')} → المعتمد ${b.best}`);
});
T([13], 'اهتزاز حول الهدف للمتقدم', async () => {
  const L = await live(W('holds_vib6.wav'), { tol: 'adv', follow: false }, async p => { await p.selectOption('#tMaqam', 'bayati'); await p.selectOption('#tEx', 'holds'); });
  await L.p.click('#bLive'); await waitResult(L.p, 40000); const r = await L.p.evaluate(() => __T.lastScore); await L.b.close();
  rec(13, r.per.every(n => n.ok), `بسماحية المتقدم: ${r.per.map(n => n.c + (n.ok ? '✓' : '✗') + n.hit.toFixed(2)).join(' ')}`);
});
T([14], 'الختام', async () => {
  const run = async wav => { const L = await live(W(wav), {}, async p => { await p.selectOption('#tMaqam', 'bayati'); await p.selectOption('#tEx', 'free'); }); await L.p.click('#bLive'); await L.p.waitForTimeout(9500); await L.p.click('#bLive'); await waitResult(L.p, 5000); const r = await L.p.evaluate(() => ({ f: __T.lastFinale, tag: (document.querySelector('[data-fin]') || {}).dataset, txt: (document.querySelector('[data-fin]') || {}).textContent })); await L.b.close(); return r; };
  const a = await run('fin_ok.wav'), b = await run('fin_oct.wav');
  rec(14, a.tag && a.tag.fin === 'ok' && a.txt.includes('ختام صحيح') && b.tag && b.tag.fin === 'jawab' && b.txt.includes('اختم على القرار لا الجواب'), `على القرار (${Math.round(a.f)}¢): «${a.txt}» · على الأوكتاف (${Math.round(b.f)}¢): «${b.txt}»`);
});
T([15], 'عدّاد التصويت', async () => {
  const L = await live(W('vt60.wav'), {}, async p => { await p.selectOption('#tEx', 'free'); });
  await L.p.click('#bLive'); await L.p.waitForTimeout(63000); await L.p.click('#bLive'); await waitResult(L.p, 8000);
  const v = await L.p.evaluate(() => ({ s: __T.lastVoiced, day: __S.voiced.sec })); await L.b.close();
  rec(15, Math.abs(v.s - 30) <= 1, `٦٠ ث فيها ٣٠ ث صوت → ${v.s.toFixed(2)} ث (ومتراكم اليوم ${v.day.toFixed(1)})`);
});
T([16], 'التبريد', async () => {
  const L = await live(W('cool.wav'), { voiced: { day: today(), sec: 897, cool: '' } }, async p => { await p.selectOption('#tEx', 'free'); });
  await L.p.click('#bLive'); await L.p.waitForTimeout(8000); await L.p.click('#bLive'); await L.p.waitForTimeout(1800);
  const r = await L.p.evaluate(() => ({ auto: !!document.querySelector('#sheet.on [data-cool-auto]'), skip: (document.querySelector('[data-wu="skip"]') || {}).textContent, steps: document.querySelectorAll('ol.wu li').length, tot: [...document.querySelectorAll('ol.wu li')].reduce((a, x) => a + +x.dataset.dur, 0), sec: __S.voiced.sec }));
  if (r.skip) await L.p.click('[data-wu="skip"]'); await L.p.waitForTimeout(300); const closed = await L.p.evaluate(() => !document.querySelector('#sheet').classList.contains('on')); await L.b.close();
  rec(16, r.auto && r.skip === 'تخطٍّ' && closed && r.tot >= 180 && r.tot <= 300, `بعد ${r.sec.toFixed(0)} ث تصويت: التبريد ظاهر ${r.auto} (${r.steps} خطوات، ${r.tot} ث) وزر «${r.skip}» يغلقه ${closed}`);
});
T([20], 'المدى', async () => {
  const run = async wav => { const L = await live(W(wav), {}); const p = L.p; await p.click('#tabs button[data-v=lessons]'); await p.click('[data-lesson="0"]'); await p.click('[data-rangelive]'); await p.waitForSelector('#rangeOut [data-range]', { timeout: 25000 }); const r = await p.evaluate(() => ({ ...__T.range, t: document.querySelector('[data-range]').textContent })); await L.b.close(); return r; };
  const a = await run('range_8.wav'), b = await run('range_15.wav');
  const e = [centsOff(a.loHz, 110), centsOff(a.hiHz, 220), centsOff(b.loHz, 110), centsOff(b.hiHz, 440)];
  rec(20, Math.abs(a.deg - 8) <= 1 && a.t.includes('١/٤') && Math.abs(b.deg - 15) <= 1 && b.t.includes('٤/٤') && e.every(x => Math.abs(x) <= 20),
    `١١٠–٢٢٠: ${a.deg} درجات، ${a.grade}/٤ · ١١٠–٤٤٠: ${b.deg}، ${b.grade}/٤ · خطأ الحدّين بالسنت: ${e.map(x => x.toFixed(1)).join(' ')}`);
});
T([23, 29], 'المقاطع والوقفات واتساق الرؤوس', async () => {
  // مقاطع ٠٫٥–٣ ث في جلسة مباشرة
  let L = await live(W('runs.wav'), {}, async p => { await p.selectOption('#tEx', 'free'); });
  await L.p.click('#bLive'); await L.p.waitForTimeout(12500); await L.p.click('#bLive'); await waitResult(L.p, 5000);
  const m = await L.p.evaluate(() => { const s = window.__last, rs = s.vad.runs.filter(r => r.t1 - r.t0 - (r.z || 0) >= 0.08), dts = s.rawTr.slice(1).map((p, i) => p.t - s.rawTr[i].t).sort((a, b) => a - b); return { d: rs.map(r => r.t1 - r.t0 - (r.z || 0)), frame: dts[dts.length >> 1] }; });
  await L.b.close();
  const want = [0.5, 1, 2, 3], errs = m.d.map((d, i) => d - want[i]), okSeg = m.d.length === 4 && errs.every(x => Math.abs(x) <= 2 * m.frame);
  // سبعة رؤوس أحدها أطول ٥٠٪، في «قلّد القارئ» للفاتحة
  L = await imitate('user_cont.wav', 7, () => { __T.maddSess[1] = [1, 2, 3, 4, 5, 6].map(k => ({ k, d: 5.5 / 1.5 })); });
  const c = await L.p.evaluate(() => ({ C: __T.lastConsist, html: (document.querySelector('[data-consist]') || {}).textContent || '', head: (__T.maddSess[1].find(x => x.k === 7) || {}).d, pw: __T.pauseWarn.length, rom: document.querySelector('#result').textContent.includes('الروم يردّ العارض إلى حركتين') }));
  await L.b.close();
  const flagged = c.C ? c.C.items.filter(x => x.flag).map(x => x.k) : [];
  rec(23, okSeg && flagged.length === 1 && flagged[0] === 7 && c.html.includes('اتساق') && !c.html.includes('صحة') && c.rom,
    `أخطاء المقاطع (ث): ${errs.map(x => x.toFixed(3)).join(' ')} والإطار ${(m.frame * 1000).toFixed(1)} م ث · رأس الآية ٧ = ${c.head && c.head.toFixed(2)} ث (×${c.C && (c.head / c.C.med).toFixed(2)}) والمعلَّم: ${flagged} · العنوان «اتساق» وتنبيه الروم: ${c.rom}`);
  L = await imitate('user_pause.wav', 1);
  const w1 = await L.p.evaluate(() => ({ n: __T.pauseWarn.length, li: document.querySelectorAll('[data-pwarn]').length, txt: (document.querySelector('[data-pwarn]') || {}).textContent }));
  await L.p.click('[data-cough]').catch(() => { }); await L.p.waitForTimeout(200);
  const w2 = await L.p.evaluate(() => ({ n: __T.pauseWarn.length, li: document.querySelectorAll('[data-pwarn]').length }));
  await L.b.close();
  rec(29, w1.n === 1 && w1.li === 1 && c.pw === 0 && w2.n === 0 && w2.li === 0, `صمت ٥٠٠ م ث داخل الآية → ${w1.n} تنبيه («${(w1.txt || '').slice(0, 26)}…») · الوقف عند رأس الآية → ${c.pw} · بعد «سعال» → ${w2.n}`);
});
T([24], 'تمرين ٢:٤:٦', async () => {
  const L = await live(W('madd246.wav'), {}, async p => { await p.selectOption('#tEx', 'madd246'); });
  await L.p.click('#bLive'); await waitResult(L.p, 20000); const r = await L.p.evaluate(() => ({ m: __T.lastMadd, tag: document.querySelector('#result').textContent.includes('تمرين زمن') })); await L.b.close();
  rec(24, r.m && Math.abs(r.m.r4 - 2) <= 0.05 && Math.abs(r.m.r6 - 3) <= 0.05 && r.m.ok && r.tag, `٠٫٤ و٠٫٨ و١٫٢ ث → d٤/d٢ = ${r.m && r.m.r4.toFixed(3)}، d٦/d٢ = ${r.m && r.m.r6.toFixed(3)} · ناجح ضمن ±١٥٪: ${r.m && r.m.ok} · وسم «تمرين زمن»: ${r.tag}`);
});
T([25], 'تنبيه التمطيط', async () => {
  // م٢ المراجعة: في رأس الآية من الفاتحة والناس في «قلّد القارئ» فقط، ولا تنبيه في التلاوة الحرّة
  const CAL = { maddCal: { '1': { d2: 0.4, d4: 0.8, d6: 1.2, r4: 2, r6: 3, ok: true } } };
  const run = async wav => { const L = await imitate(wav, 1, null, 'rec_head.wav', CAL); const r = await L.p.evaluate(() => ({ L: __T.lastLong, txt: (document.querySelector('[data-long]') || {}).textContent || '' })); await L.b.close(); return r; };
  const a = await run('user_head_long.wav'), b = await run('user_head_ok.wav');
  const F = await live(W('long.wav'), CAL, async p => { await p.selectOption('#tEx', 'free'); });
  await F.p.click('#bLive'); await F.p.waitForTimeout(8500); await F.p.click('#bLive'); await waitResult(F.p, 5000);
  const f = await F.p.evaluate(() => ({ n: window.__last.longs.length, el: !!document.querySelector('#result [data-long]') })); await F.b.close();
  rec(25, a.L && a.L.lng && a.txt.includes('أطول من أقصى مدّ في معايرتك') && b.L && !b.L.lng && f.n === 0 && !f.el,
    `رأس الآية ${a.L && a.L.d.toFixed(2)} ث مع d٦ ١٫٢ ومدّ القارئ ${a.L && a.L.rh.toFixed(2)} → تنبيه ${a.L && a.L.lng} · رأس ${b.L && b.L.d.toFixed(2)} ث (١٫٠×d٦) → ${b.L && b.L.lng} · التلاوة الحرّة: ${f.n} تنبيه`);
});
T(['24n'], '٢:٤:٦ مع ضجيج', async () => {
  const one = async db => { const L = await live(path.join(__dirname, 'review/wav/n_madd_' + db + '.wav'), {}, async p => { await p.selectOption('#tEx', 'madd246'); }); await L.p.click('#bLive'); await waitResult(L.p, 20000); const r = await L.p.evaluate(() => ({ m: __T.lastMadd, runs: window.__last.vad.runs.map(r => [+r.t0.toFixed(2), +r.t1.toFixed(2)]) })); await L.b.close(); return r; };
  const a = await one(48), b = await one(42);
  rec('24n', [a, b].every(r => r.m && Math.abs(r.m.r4 - 2) <= 0.05 && Math.abs(r.m.r6 - 3) <= 0.05 && r.runs.every(x => x[0] >= 0)), `ضجيج −٤٨ dB: ${a.m ? a.m.r4.toFixed(3) + ' و' + a.m.r6.toFixed(3) : 'لا نتيجة'} · −٤٢ dB: ${b.m ? b.m.r4.toFixed(3) + ' و' + b.m.r6.toFixed(3) : 'لا نتيجة'} · لا مقطع قبل البدء: ${[a, b].every(r => r.runs.every(x => x[0] >= 0))}`);
});
T(['leak'], 'تسرّب المكبّر', async () => {
  const one = async wav => { const L = await live(W(wav), { follow: true }, async p => { await p.selectOption('#tMaqam', 'bayati'); await p.selectOption('#tEx', 'qarar'); }); await L.p.click('#bLive'); await L.p.waitForTimeout(3500); const ear = await L.p.evaluate(() => !document.querySelector('#earNote').hidden); await L.p.waitForTimeout(6500); await L.p.click('#bLive'); await waitResult(L.p, 5000);
    const r = await L.p.evaluate(() => ({ ok: window.__last.targets.filter(n => n.ok).length, hits: __T.lastScore.per.map(n => +n.hit.toFixed(2)), leakN: window.__last.leakN })); await L.b.close(); return { ...r, ear }; };
  const a = await one('leak.wav'), b = await one('leak_user.wav');
  rec('leak', a.ok === 0 && a.hits.every(h => h < 0.1) && a.ear && b.ok >= 1, `نغمة القرار من المكبّر وحدها بمستوى منخفض: درجات «انتظرني» المُجتازة ${a.ok}، الإصابات ${a.hits}، إطارات أُهملت ${a.leakN}، وتذكير السماعة ظاهر ${a.ear} · صوت أعلى بوضوح على النغمة نفسها: اجتاز ${b.ok}`);
});
T(['m1', 'm9'], 'قياس المدود بلا فحص، وتأكيد المسح', async () => {
  const L = await launch(null, { ...BASE, micCheck: { skipped: true, at: 1 } }); const p = L.p; await p.goto(URL0 + '#train'); await p.waitForTimeout(400);
  await p.selectOption('#tEx', 'madd246'); const note = await txt(p, '#trainNote'); await p.click('#bLive'); await p.waitForTimeout(500);
  const r = await p.evaluate(() => ({ ok: __T.api.maddOK(), sess: !!__T.sess, sheet: !!document.querySelector('#sheet.on [data-mcheck]'), later: !!document.querySelector('[data-mlater]') }));
  rec('m1', !r.ok && !r.sess && r.sheet && !r.later && note.includes('لم يُجرَ فحص الميكروفون'), `فحص متخطّى: قياس المدود ${r.ok ? 'مفعّل' : 'معطّل'} مع بيان السبب ${note.includes('لم يُجرَ فحص')}، وبدء التمرين يفتح الفحص (${r.sheet}) لا جلسة (${r.sess})`);
  await p.click('[data-close]'); await p.evaluate(() => { __S.done = { 'voice:0': true }; }); await p.click('#qChip'); await p.click('[data-reset]');
  const kept = await p.evaluate(() => Object.keys(__S.done).length); await p.click('[data-resetno]'); await p.click('[data-reset]'); await p.click('[data-resetyes]');
  const gone = await p.evaluate(() => Object.keys(__S.done).length); await L.b.close();
  rec('m9', kept === 1 && gone === 0, `«مسح تقدّمي» يطلب تأكيداً داخل الصفحة: بعد الضغطة الأولى بقي التقدّم (${kept})، وبعد «نعم، امسح» مُسح (${gone})`);
});
T([31], 'محاولة بلا خط', async () => {
  const L = await live('../tone147.wav', {}, async p => { await p.selectOption('#tMaqam', 'bayati'); await p.selectOption('#tEx', 'qarar'); }, { loop: true }); const p = L.p; const hv = [];
  for (let i = 0; i < 3; i++) { await p.click('#bLive'); await p.waitForTimeout(3500); hv.push(await p.evaluate(() => __C.hideVoice)); await p.click('#bLive'); await waitResult(p, 5000); await p.waitForTimeout(400); }
  const r = await p.evaluate(() => ({ vis: __T.lastVis, txt: (document.querySelector('[data-vis]') || {}).textContent })); await L.b.close();
  rec(31, hv[0] === false && hv[1] === false && hv[2] === true && r.vis.w != null && r.vis.wo != null, `خط الصوت مخفي في المحاولات: ${hv} · التقرير: «${r.txt}»`);
});
T([37], 'قفلة القارئ', async () => {
  const L = await imitate('user_fin100.wav', 1); const r = await L.p.evaluate(() => ({ q: __T.lastQafla, txt: (document.querySelector('[data-qafla]') || {}).textContent, unm: !!document.querySelector('#result [data-unmeasured]') })); await L.b.close();
  rec(37, r.q && Math.abs(r.q.diff - 100) <= 25 && r.txt.includes('الفرق'), `القارئ ${r.q && Math.round(r.q.r)}¢ · أنت ${r.q && Math.round(r.q.u)}¢ · الفرق ${r.q && Math.round(r.q.diff)} سنت · «${(r.txt || '').slice(0, 60)}…»`);
  rec('19c', r.unm, 'سطر «غير مقيس» في تقرير التقليد: ' + r.unm);
});

(async () => {
  const list = TESTS.filter(t => !only.length || t.ns.some(n => only.includes(+String(n).replace(/\D.*/, ''))));
  const POOL = +(process.env.POOL || 3); let i = 0;
  await Promise.all(Array.from({ length: POOL }, async () => { while (i < list.length) { const t = list[i++]; try { await t.fn(); } catch (e) { rec(t.ns.join('/'), false, t.name + ': ' + e.message.split('\n')[0]); } } }));
  const byN = {}; results.forEach(r => { const k = String(r.n).replace(/[a-z]$/, ''); byN[k] = (byN[k] ?? true) && r.ok; });
  console.log('\n===== الخلاصة =====');
  Object.keys(byN).sort((a, b) => (parseFloat(a) || 99) - (parseFloat(b) || 99)).forEach(k => console.log((byN[k] ? 'PASS ' : 'FAIL ') + k));
  process.exit(Object.values(byN).every(Boolean) ? 0 : 1);
})();
