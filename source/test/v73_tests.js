// اختبارات ٧٫٣: «جلسة اليوم» — إحماء ← مقام اليوم ← آية مع القارئ ← تبريد، واختيار مقام اليوم، وحد التصويت، والتقويم.
// التشغيل: node test/v73_tests.js (والخادم على 8123 يخدم dist).
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const fs = require('fs'), path = require('path'), AUD = path.join(__dirname, '..', '..', 'audio');
let fails = 0; const rec = (n, ok, info) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}: ${info}`); };
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); await ctx.grantPermissions(['microphone'], { origin: 'http://localhost:8123' });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https?:\/\/(?!localhost)/, r => r.abort());
  await p.route('**/audio/**', r => { const u = new URL(r.request().url()), f = path.join(AUD, u.pathname.replace(/^.*\/audio\//, '')); return fs.existsSync(f) ? r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'Content-Type': f.endsWith('.mp3') ? 'audio/mpeg' : 'text/plain' } }) : r.fulfill({ status: 404, body: '' }); });
  await p.addInitScript(() => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('maqam-trainer-v1', JSON.stringify({ healthAck: true, micCheck: { reliable: true, drop: 0, at: 1 }, qarar: 147, earHinted: true, disclaimerAck: true })); } });
  await p.goto('http://localhost:8123/#lessons'); await p.waitForTimeout(800);
  await p.evaluate(() => { document.querySelectorAll('#notice').forEach(x => x.hidden = true); document.querySelector('#sheet').classList.remove('on'); });

  // اختيار مقام اليوم
  const pick = await p.evaluate(() => { const A = __T.api, S = __S, P = A.dsPath(); const r = {}; const d0 = new Date(2026, 11, 1); let d3 = new Date(d0); while (A.dayNum(d3) % 3 !== 0) d3.setDate(d3.getDate() + 1); let d1 = new Date(d0); while (A.dayNum(d1) % 3 === 0) d1.setDate(d1.getDate() + 1);
    r.fresh = A.dsPick(d3); const mark = id => { const l = P.find(x => x.focus === id); l.steps.forEach((s, i) => { if (!s.optional) S.done[l.id + ':' + i] = true; }); };
    mark('bayati'); mark('rast'); S.best['bayati:scale'] = 80; S.best['rast:scale'] = 40;
    r.next = A.dsPick(d1); r.review = A.dsPick(d3); P.forEach(l => mark(l.focus)); r.all = A.dsPick(d1);
    S.done = {}; S.best = {}; return { ...r, order: P.map(l => l.focus).join(',') }; });
  rec('أول مقام لم يُتقن', pick.fresh.m === 'bayati' && !pick.fresh.rev && pick.next.m === 'sikah' && !pick.next.rev, JSON.stringify([pick.fresh, pick.next]));
  rec('مراجعة الأضعف كل ثالث يوم', pick.review.m === 'rast' && pick.review.rev && pick.all.rev, JSON.stringify([pick.review, pick.all]));

  // الزر في أعلى الدروس
  const btn = await p.evaluate(() => { const b = document.querySelector('#v-lessons [data-ds]'), first = document.querySelector('#v-lessons').children; return { txt: b && b.textContent, idx: [...first].indexOf(b), sum: [...first].findIndex(x => x.querySelector && x.querySelector('#pathSum')) }; });
  rec('زر «جلسة اليوم» فوق مسار المبتدئ', btn.txt && /جلسة اليوم/.test(btn.txt) && /البياتي/.test(btn.txt) && btn.idx >= 0 && btn.idx < btn.sum, JSON.stringify(btn));

  // ١) الإحماء
  await p.click('[data-ds]'); await p.waitForTimeout(400);
  const w = await p.evaluate(() => { const A = __T.api; return { on: A.DS.on, st: A.DS.st, title: document.querySelector('#pane h2').textContent, steps: document.querySelector('[data-wu-steps]').dataset.wuSteps, sum: [...document.querySelectorAll('.wu li')].reduce((a, x) => a + +x.dataset.dur, 0), ayat: /آيات بالترتيل/.test(document.querySelector('.wu').textContent), bar: !document.querySelector('#dsBar').hidden && document.querySelector('#dsBar').textContent }; });
  rec('الإحماء دقيقتان من الأجزاء الموجودة', w.on && w.st === 0 && /إحماء جلسة اليوم/.test(w.title) && w.sum === 120 && !w.ayat, JSON.stringify(w));
  await p.waitForTimeout(1300); const run = await p.evaluate(() => document.querySelector('#wuClock').textContent);
  rec('مؤقت الإحماء يعمل تلقائياً', run !== '٠:١٠', run);

  // ٢) مقام اليوم صعوداً ونزولاً
  await p.click('[data-wu="skip"]'); await p.waitForTimeout(500);
  const sc = await p.evaluate(() => { const T = __T; return { st: __T.api.DS.st, view: document.querySelector('#v-train').classList.contains('on'), m: T.m && T.m.id, kind: T.kind, src: T.src, bar: document.querySelector('#dsBar').textContent }; });
  rec('ينتقل إلى سلّم مقام اليوم', sc.st === 1 && sc.view && sc.m === 'bayati' && sc.kind === 'scale' && sc.src !== 'qari' && /٢\/٤/.test(sc.bar) && /بقي/.test(sc.bar), JSON.stringify(sc));
  // محاولة حقيقية بالميكروفون الوهمي
  await p.evaluate(() => document.querySelector('#bLive').click());
  await p.waitForFunction(() => __T.api.DS.res.scale != null || document.querySelector('#result .score'), null, { timeout: 90000 }).catch(() => {});
  await p.evaluate(() => { if (__T.sess) document.querySelector('#bLive').click(); }); await p.waitForTimeout(800);
  const r1 = await p.evaluate(() => __T.api.DS.res.scale);
  rec('تُسجَّل نتيجة السلّم في الجلسة', typeof r1 === 'number' && r1 >= 0 && r1 <= 100, String(r1));

  // ٣) الآية مع القارئ: انتهاء الوقت ينقل تلقائياً
  await p.evaluate(() => { const D = __T.api.DS; D.end = Date.now() - 1000; }); await p.waitForTimeout(1600);
  const ay = await p.evaluate(() => ({ st: __T.api.DS.st, src: __T.src, rc: document.querySelector('#qReciter').value, su: document.querySelector('#qSurah').value, ay: document.querySelector('#qAyah').value, to: (document.querySelector('#qTo') || {}).value, want: String(Math.min(__T.api.QURAN.find(q => q.n === 19).count, 4)), bar: document.querySelector('#dsBar').textContent }));
  rec('الآية مع القارئ على المقام نفسه (مقطع متتابع)', ay.st === 2 && ay.src === 'qari' && ay.su === '19' && ay.ay === '2' && ay.to === ay.want && +ay.to > 2 && /٣\/٤/.test(ay.bar), JSON.stringify(ay));
  await p.waitForFunction(() => __T.qari && __T.qari.ref, null, { timeout: 60000 }).catch(() => {});
  rec('تُحمَّل آية القارئ', await p.evaluate(() => !!(__T.qari && __T.qari.ref)), '');

  // ٤) التبريد ثم الملخص
  await p.click('[data-dsnext]'); await p.waitForTimeout(500);
  const c = await p.evaluate(() => ({ st: __T.api.DS.st, title: document.querySelector('#pane h2').textContent, sum: [...document.querySelectorAll('.wu li')].reduce((a, x) => a + +x.dataset.dur, 0), seq: !!__T.seq, view: document.querySelector('#v-lessons').classList.contains('on') }));
  rec('التبريد دقيقتان', c.st === 3 && /تبريد جلسة اليوم/.test(c.title) && c.sum === 120 && !c.seq && c.view, JSON.stringify(c));
  await p.click('[data-wu="skip"]'); await p.waitForTimeout(500);
  const f = await p.evaluate(() => { const S = __S, k = __T.api.DS && (d => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate())(new Date()); return { on: __T.api.DS.on, sum: (document.querySelector('[data-ds-sum]') || {}).textContent || '', log: S.dsLog[k], day: S.days.includes(k), cal: !!document.querySelector('#calBox .cal i.today.ds'), bar: document.querySelector('#dsBar').hidden, btn: document.querySelector('#dsSub').textContent }; });
  rec('ملخص قصير في آخر الجلسة', !f.on && /البياتي/.test(f.sum) && /السلّم/.test(f.sum) && /الآية/.test(f.sum) && f.bar, f.sum.replace(/\s+/g, ' ').slice(0, 200));
  rec('يُسجَّل اليوم في التقويم', f.log && f.log.m === 'bayati' && f.day && f.cal && /أنجزتها اليوم/.test(f.btn), JSON.stringify(f.log));
  await p.waitForTimeout(1500); const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('maqam-trainer-v1')).dsLog);
  rec('يُحفظ سجل الجلسة', saved && Object.keys(saved).length === 1, JSON.stringify(saved));

  // حد التصويت اليومي
  await p.evaluate(() => { document.querySelector('#sheet').classList.remove('on'); const k = (d => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate())(new Date()); __S.voiced = { day: k, sec: __T.api.VOICE_LIMIT + 5, cool: '' }; });
  await p.click('[data-ds]'); await p.waitForTimeout(400);
  const lim = await p.evaluate(() => ({ st: __T.api.DS.st, cut: __T.api.DS.cut, title: document.querySelector('#pane h2').textContent }));
  rec('بعد حد التصويت: تبريد فقط', lim.st === 3 && lim.cut && /تبريد/.test(lim.title), JSON.stringify(lim));
  await p.evaluate(() => document.querySelector('[data-dsend]').click()); await p.waitForTimeout(300);
  // الحد أثناء الجلسة: من السلّم إلى التبريد مباشرة، ولا يُفتح تبريد ثانٍ
  await p.evaluate(() => { __S.voiced.sec = 0; document.querySelector('#sheet').classList.remove('on'); }); await p.click('[data-ds]'); await p.waitForTimeout(300);
  await p.evaluate(() => { document.querySelector('[data-dsnext]').click(); }); await p.waitForTimeout(300);
  await p.evaluate(() => { __S.voiced.sec = __T.api.VOICE_LIMIT + 1; }); await p.waitForTimeout(1500);
  const mid = await p.evaluate(() => ({ st: __T.api.DS.st, cut: __T.api.DS.cut, auto: !!document.querySelector('[data-cool-auto]'), title: document.querySelector('#pane h2').textContent }));
  rec('بلوغ الحد أثناء الجلسة ينقل إلى التبريد', mid.st === 3 && mid.cut && !mid.auto && /تبريد جلسة اليوم/.test(mid.title), JSON.stringify(mid));
  // الألم يوقف الجلسة
  await p.evaluate(() => document.querySelector('#pane [data-pain]').click()); await p.waitForTimeout(400);
  rec('«ألم/بحة» يوقف الجلسة', await p.evaluate(() => !__T.api.DS.on && document.querySelector('#dsBar').hidden), '');
  // الإيقاف المبكر لا يسجّل جلسة
  await p.evaluate(() => { __S.voiced.sec = 0; __S.dsLog = {}; document.querySelector('#sheet').classList.remove('on'); }); await p.click('[data-ds]'); await p.waitForTimeout(300); await p.evaluate(() => document.querySelector('[data-dsend]').click()); await p.waitForTimeout(300);
  rec('الإيقاف المبكر لا يُسجَّل جلسةً كاملة', await p.evaluate(() => Object.keys(__S.dsLog).length === 0 && /أوقفتَ/.test(document.querySelector('#pane h2').textContent)), '');
  // الإحماء والتبريد العاديان بلا تغيير
  const plain = await p.evaluate(() => { const A = __T.api; return [A.wuList('full'), A.wuList('short'), A.wuList('cool')].map(l => l.length + ':' + l.reduce((a, x) => a + x.dur, 0)).join(' '); });
  rec('الإحماء والتبريد العاديان كما هما', plain === '7:510 7:280 3:200', plain);
  rec('بلا أخطاء في الصفحة', errs.length === 0, errs.join(' | '));
  await b.close(); console.log(fails ? `\n${fails} FAIL` : '\nALL PASS'); process.exit(fails ? 1 : 0);
})();
