// اختبارات ٨٫٠: رابعة الصبا بقيمة الأداء المقيسة (٣٨٠) مع بقاء اسمها (الحجاز) والصولفيج والدرجات المميِّزة كما كانت،
// والحجاز كما كان (لم يثبت تغييره بالمعيار)، وصندوق «من قياس تلاوات القرّاء» بجانب الدرجات (ط للمغيَّر والثابت، ظن لما بقي وفيه خلاف).
// التشغيل: node test/v80_tests.js (والخادم على 8123 يخدم dist).
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '..');
let fails = 0; const rec = (n, ok, info) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}: ${info}`); };
const load = src => { const w = {}; new Function('window', src)(w); return w.MAQAM_DATA; };
const BASE = '7582f1e'; // ٧٫٩
(async () => {
  // ---------- ١) البيانات ----------
  cp.execSync('node src/data_build.js', { cwd: ROOT, stdio: 'pipe' });
  const A = load(fs.readFileSync(path.join(ROOT, 'src/data.js'), 'utf8'));
  let B = null; try { B = load(cp.execSync(`git show ${BASE}:source/src/data.js`, { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26 }).toString()); } catch (e) {}
  const mq = id => A.maqamat.find(m => m.id === id);
  rec('الحجاز كما كان', JSON.stringify(mq('hijaz').asc) === '[0,100,400,500,700,800,1000,1200]', JSON.stringify(mq('hijaz').asc));
  rec('رابعة الصبا ٣٨٠', JSON.stringify(mq('saba').asc) === '[0,150,300,380,700,800,1000,1100]', JSON.stringify(mq('saba').asc));
  rec('جملة السير تتبع الدرجة الجديدة', !mq('saba').sayr.some(s => s[0] === 400) && mq('saba').sayr.some(s => s[0] === 380), '');
  if (B) {
    const bad = [];
    for (const m of A.maqamat) { const o = B.maqamat.find(x => x.id === m.id);
      for (const k of Object.keys(o)) { if (['meas'].includes(k)) continue; if (m.id === 'saba' && ['asc', 'sayr'].includes(k)) continue;
        if (JSON.stringify(o[k]) !== JSON.stringify(m[k])) bad.push(m.id + '.' + k); } }
    rec('لا تغيير غير مقصود في المقامات الثمانية', !bad.length, bad.join() || 'مطابقة لـ٧٫٩');
    const sn = x => Math.round(x / 50) * 50;
    const hd = mq('saba').dist, od = B.maqamat.find(x => x.id === 'saba').dist;
    rec('الدرجات المميِّزة للصبا كما كانت', JSON.stringify(hd) === JSON.stringify(od), JSON.stringify(hd));
    rec('الدروس والنغمات كما هي', ['lessons', 'notes', 'series', 'madd'].every(k => JSON.stringify(A[k]) === JSON.stringify(B[k])), '');
  } else rec('بيانات ٧٫٩ للمقارنة', false, 'تعذّر git show');
  const M = A.maqamat.filter(m => m.meas);
  rec('ملاحظات القياس على درجات موجودة، ولستة مقامات فأكثر', M.length >= 6 && M.every(m => m.meas.every(x => [...m.asc, ...(m.desc || [])].includes(x.c) && x.text && x.cite && /قياس الأداة/.test(x.cite.src) && 'طظ'.includes(x.cite.grade))), M.map(m => m.id + ':' + m.meas.length).join(' '));
  rec('المغيَّر موسوم ط ومعه مرجع مكتوب', ['saba:380'].every(k => { const [id, c] = k.split(':'), x = mq(id).meas.find(x => x.c === +c); return x && x.cite.grade === 'ط' && /المراجع المكتوبة/.test(x.cite.src); }), '');
  rec('الباقي مع خلاف موسوم ظن', ['hijaz:100', 'hijaz:800', 'bayati:150', 'bayati:800', 'nahawand:1100', 'saba:1100', 'saba:800', 'saba:300', 'kurd:800', 'sikah:1050'].every(k => { const [id, c] = k.split(':'), x = mq(id).meas.find(x => x.c === +c); return x && x.cite.grade === 'ظ'; }), '');
  let guard = false; const p0 = path.join(ROOT, 'src/data_build.js'), src0 = fs.readFileSync(p0, 'utf8');
  try { fs.writeFileSync(p0, src0.replace("tonicAbs:-200, asc:[0,200,400,500,700,900,1100,1200]", "tonicAbs:-200, asc:[0,200,400,500,700,925,1100,1200]")); cp.execSync('node src/data_build.js', { cwd: ROOT, stdio: 'pipe' }); } catch (e) { guard = /grid|قالبه/.test(String(e.stderr) + String(e.stdout)); } finally { fs.writeFileSync(p0, src0); cp.execSync('node src/data_build.js', { cwd: ROOT, stdio: 'pipe' }); }
  rec('البناء يرفض درجة تبعد عن شبكة الأرباع ٢٥ سنتاً فأكثر', guard, String(guard));

  // ---------- ٢) الواجهة ----------
  const b = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); await ctx.grantPermissions(['microphone'], { origin: 'http://localhost:8123' });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https?:\/\/(?!localhost)/, r => r.abort());
  await p.addInitScript(() => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('maqam-trainer-v1', JSON.stringify({ healthAck: true, micCheck: { reliable: true, drop: 0, at: 1 }, qarar: 147, earHinted: true, disclaimerAck: true })); } });
  await p.goto('http://localhost:8123/#lessons'); await p.waitForTimeout(800);
  await p.evaluate(() => { document.querySelectorAll('#notice').forEach(x => x.hidden = true); });
  const html = await p.evaluate(() => document.documentElement.outerHTML);
  rec('الإصدار ٨٫٠ فما بعده', (m => !!m && +m[1].replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace('٫', '.') >= 8)(html.match(/VERSION = '([٠-٩]+٫[٠-٩]+) — [^']+'/)), (html.match(/VERSION = '([^']+)'/) || ['', ''])[1]); // ٨٫١: يُقرأ رقم الإصدار نفسه (كان ينجح بورود «٨٫٠» في أي موضع)
  const sw = fs.readFileSync(path.join(ROOT, 'dist/sw.js'), 'utf8');
  rec('اسم ذاكرة الخدمة', (m => !!m && +m[1] >= 8)(sw.match(/const C='maqam-v(\d+\.\d+)'/)), (sw.match(/maqam-v[\d.]+/) || [''])[0]); // ٨٫١: يُقبل ٨٫٠ فما بعده (كان يشترط ٨٫٠ بعينه)
  const open = id => p.evaluate(id => { const x = document.createElement('button'); x.dataset.open = id; x.hidden = true; document.body.appendChild(x); x.click(); x.remove(); }, id);
  const card = () => p.evaluate(() => { const s = document.querySelector('#sheet'), q = x => s.querySelector(x);
    return { sol: (q('[data-sol]') || {}).textContent || '', degs: [...s.querySelectorAll('.degs .deg')].map(x => x.childNodes[0].textContent), meas: !!q('[data-meas]'),
      items: [...s.querySelectorAll('[data-meas] li')].map(li => ({ c: +li.dataset.measC, zann: !!li.querySelector('.tag'), name: li.querySelector('.chip').textContent, src: !!li.querySelector('.src') })) }; });
  const want = { hijaz: { degs: 'دوكاه،كردي،حجاز،نوا،حسيني،عجم،كردان،محيّر' }, saba: {} };
  for (const id of ['hijaz', 'saba', 'bayati', 'sikah', 'nahawand', 'kurd']) {
    await open(id); await p.waitForTimeout(150); const c = await card();
    rec(id + ': صندوق القياس بجانب الدرجات', c.meas && c.items.length === mq(id).meas.length && c.items.every(x => x.name && (x.zann || x.src)), c.items.map(x => x.c + (x.zann ? '(ظن)' : '')).join(' '));
    if (id === 'hijaz' || id === 'saba') {
      const o = await p.evaluate(id => { const m = JSON.parse(JSON.stringify(__T.api.MQ[id])); m.asc = m.asc.map(c => Math.round(c / 50) * 50); return __T.api.solRow(m); }, id);
      rec(id + ': الصولفيج كما على شبكة الأرباع', c.sol.includes((o || []).join(' ← ')) && !!o, c.sol.slice(0, 90));
      rec(id + ': أسماء الدرجات معروفة (لا أسماء غربية)', c.degs.every(t => !/[A-G]\d/.test(t)), c.degs.join('،'));
    }
    await p.evaluate(() => document.querySelector('#sheet [data-close]').click()); await p.waitForTimeout(100);
  }
  const ex = await p.evaluate(() => { const A = __T.api; return { h: A.exNotes(A.MQ.hijaz, 'scale').map(x => x[0]), s: A.exNotes(A.MQ.saba, 'scale').map(x => x[0]) }; });
  rec('تمرين السلّم يعزف القيمة المقيسة', ex.s.includes(380) && !ex.s.includes(400) && ex.h.includes(100) && ex.h.includes(400), JSON.stringify(ex.s));
  rec('لا أخطاء في الصفحة', !errs.length, errs.join(' | '));
  await b.close();
  console.log(fails ? `\n${fails} FAIL` : '\nALL PASS'); process.exit(fails ? 1 : 0);
})();
