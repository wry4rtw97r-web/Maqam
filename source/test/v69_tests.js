// اختبارات ٦٫٩: محرّك «إسنشيا» الاختياري — لا يُحمَّل عند البدء، يُحمَّل ويحلّل ملف WAV تجريبياً، يرجع إلى YIN إن حُجبت ملفاته،
// نص النسبة والرخصة، سطر «فحص جهازي»، بلا أخطاء، وبلا فيض عند ٣٧٥/٣٩٠. التشغيل: node test/v69_tests.js (والخادم على 8123 يخدم dist، وسجله في /tmp/http.log إن وُجد)
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const fs = require('fs'), path = require('path');
const URL0 = 'http://localhost:8123/', WD = path.join(__dirname, 'plan_wav'), SHOT = n => path.join(__dirname, `v69_${n}.png`), LOG = '/tmp/http.log';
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
const BAY = [[0.5, null], [0.6, 0], [0.12, 0, 150], [0.6, 150], [0.12, 150, 300], [0.7, 300], [0.12, 300, 500], [0.8, 500], [0.12, 500, 300], [0.6, 300], [0.12, 300, 150], [0.5, 150], [0.12, 150, 0], [1.0, 0], [0.5, null]];
const BAY_WAV = wav('v69_bayati.wav', synth(BAY, TONIC));
const FAT_TEXT = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';
const CREDIT = 'يستخدم مكتبة إسنشيا لتحليل الصوت — رخصة AGPL-3.0، مجموعة تقنيات الموسيقى، جامعة بومبيو فابرا';
const logPos = () => { try { return fs.statSync(LOG).size; } catch (e) { return -1; } };
const logSince = p => { if (p < 0) return null; try { return fs.readFileSync(LOG, 'utf8').slice(p); } catch (e) { return null; } };

async function launch(opts = {}) {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: opts.w || 375, height: opts.h || 812 }, deviceScaleFactor: 2, colorScheme: opts.dark ? 'dark' : 'light' });
  await ctx.addInitScript(s => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('maqam-trainer-v1', s); sessionStorage.setItem('seeded', '1'); } }, JSON.stringify(opts.seed || BASE));
  const reqs = []; ctx.on('request', r => reqs.push(r.url()));
  if (opts.block) await ctx.route(opts.block, r => r.abort());
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push('page: ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR_/.test(m.text())) errs.push('console: ' + m.text()); });
  await ctx.route(/everyayah\.com|islamic\.network|fonts\.(googleapis|gstatic)\.com|elevenlabs\.io/, r => r.abort());
  const J = { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' };
  await ctx.route(/alquran\.cloud\/v1\/ayah\/(\d+)/, r => r.fulfill({ status: 200, body: JSON.stringify({ data: { text: FAT_TEXT } }), headers: J }));
  await ctx.route('**/audio/basit/001001.mp3', r => r.fulfill({ status: 200, body: fs.readFileSync(BAY_WAV), headers: { 'Content-Type': 'audio/wav' } }));
  await ctx.route('**/audio/*/segments_*.json', r => r.fulfill({ status: 404, body: 'no' }));
  return { b, p, errs, reqs };
}
const layout = p => p.evaluate(() => ({ vw: innerWidth, doc: document.documentElement.scrollWidth,
  over: [...document.querySelectorAll('.view.on *, #sheet.on *')].filter(e => { const r = e.getBoundingClientRect(); return e.checkVisibility() && r.width > 0 && (r.right > innerWidth + 0.5 || r.left < -0.5); }).map(e => e.id || e.className || e.tagName).slice(0, 5) }));
const ready = p => p.waitForFunction(() => document.querySelector('#result').textContent.includes('تلاوة جاهزة') && __T.qari && __T.qari.ct && __C.ct === __T.qari.ct, null, { timeout: 60000 });
const essReq = L => L.filter(u => /vendor\/essentia|ess-worker\.js/.test(u));
const tonicErr = p => p.evaluate(T0 => __T.qari.tonicAbs - 1200 * Math.log2(T0 / 55), TONIC);
const report = p => p.evaluate(() => __T.api.diagReport());

(async () => {
  // ١) التحميل الكسول: لا شيء من إسنشيا عند البدء، ولا مع المحرّك الأساسي حتى بعد تحليل تلاوة
  let lp = logPos(); let L = await launch(); let p = L.p;
  await p.goto(URL0 + '#train'); await p.waitForTimeout(800);
  await p.click('#trainOpts summary'); await p.waitForTimeout(200);
  const chips = await p.evaluate(() => [...document.querySelectorAll('#engines [data-engine]')].map(b => b.textContent + (b.classList.contains('on') ? '*' : '')));
  await p.click('[data-src=qari]'); await ready(p);
  let st = await p.evaluate(() => ({ st: __T.api.ESS.st, line: __T.api.essLine() })), sl = logSince(lp);
  rec('لا تحميل عند البدء ولا مع الأساسي', !essReq(L.reqs).length && st.st === 'idle' && (sl == null || !/vendor\/essentia|ess-worker/.test(sl)) && /^essentia: not loaded/.test(st.line),
    `طلبات إسنشيا ${essReq(L.reqs).length} · سجل الخادم ${sl == null ? 'غير متاح' : /vendor\/essentia|ess-worker/.test(sl) ? 'فيه طلبات!' : 'نظيف'} · ${st.line}`);
  rec('خيار المحرّك في «خيارات»', chips.length === 2 && chips[0] === 'الأساسي*' && chips[1] === 'إسنشيا (أدق، أبطأ)', chips.join(' | '));
  const e1 = await tonicErr(p);
  await p.click('#trainOpts summary'); await p.waitForTimeout(150); await p.evaluate(() => document.querySelector('#trainOpts').open = true); await p.waitForTimeout(150);
  for (const w of [375, 390]) { await p.setViewportSize({ width: w, height: 812 }); await p.waitForTimeout(200); const l = await layout(p); rec(`لا فيض في الخيارات ${w}`, l.doc <= w && !l.over.length, `عرض ${l.doc} · خارج ${l.over.join(',') || 'لا'}`); }
  await p.screenshot({ path: SHOT('options'), fullPage: false });
  // اختيار «إسنشيا» من الواجهة يعيد تحليل الآية الحالية به
  lp = logPos(); await p.click('[data-engine=ess]');
  await p.waitForFunction(() => __T.api.ESS.st === 'ready' || __T.api.ESS.st === 'failed', null, { timeout: 60000 }); await ready(p);
  st = await p.evaluate(() => ({ st: __T.api.ESS.st, S: __S.engine, line: __T.api.essLine(), on: document.querySelector('#engines .on').dataset.engine })); sl = logSince(lp);
  rec('التبديل من الواجهة يحمّل إسنشيا', st.st === 'ready' && st.S === 'ess' && st.on === 'ess' && essReq(L.reqs).length >= 1 && (sl == null || (/ess-worker\.js/.test(sl) && /essentia-wasm\.wasm/.test(sl) && /essentia-wasm\.web\.js/.test(sl))),
    `${st.line} · طلبات الصفحة ${essReq(L.reqs).map(u => u.replace(URL0, '')).join(', ')} · سجل الخادم: ${sl == null ? 'غير متاح' : ['ess-worker.js', 'essentia-wasm.wasm', 'essentia-wasm.web.js'].map(f => f + (sl.includes(f) ? '✓' : '✗')).join(' ')}`);
  rec('أخطاء ١', !L.errs.length, L.errs.join(' | ') || 'لا'); await L.b.close();

  // ٢) محرّك «إسنشيا» محفوظاً: يحلّل ملف WAV تجريبياً (بياتي مصطنع على ١٥٠ هرتز)، والقرار على خط القرار، وسطر التقرير
  L = await launch({ seed: { ...BASE, engine: 'ess' } }); p = L.p;
  await p.goto(URL0 + '#train'); await p.waitForTimeout(600);
  const early = essReq(L.reqs).length;
  const t0 = Date.now(); await p.click('[data-src=qari]'); await ready(p); const ms = Date.now() - t0;
  const q = await p.evaluate(T0 => { const tr = __T.api.CT.mem; let eng = null, used = 0; for (const [k, v] of tr) if (/^tr2e:/.test(k)) { eng = v.engine; used = v.used; } return { st: __T.api.ESS.st, eng, used, n: __T.qari.vo.filter(p => p.cAbs != null).length, tonicErr: __T.qari.tonicAbs - 1200 * Math.log2(T0 / 55), peak: __T.qari.ct.peak.c, low: __T.qari.conf.low }; }, TONIC);
  rec('يحلّل WAV بإسنشيا', early === 0 && q.st === 'ready' && q.eng === 'essentia-melodia+yin' && q.used > 100 && Math.abs(q.tonicErr) <= 15 && Math.abs(q.peak - 500) <= 30 && !q.low,
    `طلبات قبل التحليل ${early} · ${q.eng} · إطارات من إسنشيا ${q.used}/${q.n} · القرار − الحقيقي ${q.tonicErr.toFixed(1)} سنت (الأساسي ${e1.toFixed(1)}) · أعلى نغمة ${q.peak.toFixed(0)} (المتوقع ٥٠٠) · الزمن الكلي ${ms} م ث`);
  let rp = await report(p); const ln = (rp.match(/^essentia: .*$/m) || [''])[0];
  rec('سطر التقرير (محمّل)', /^essentia: loaded \(2\.1-beta6-dev, load \d+ ms, engine used essentia-melodia\+yin, analyses 1, last \d+ ms\); setting=essentia$/.test(ln), ln);
  await p.click('#qChip'); await p.waitForTimeout(300);
  const cr = await p.evaluate(() => document.querySelector('#essCredit') && document.querySelector('#essCredit').textContent);
  rec('نص النسبة والرخصة', cr === CREDIT, `«${cr}»`);
  for (const w of [375, 390]) { await p.setViewportSize({ width: w, height: 812 }); await p.waitForTimeout(200); const l = await layout(p); rec(`لا فيض في الإعدادات ${w}`, l.doc <= w && !l.over.length, `عرض ${l.doc} · خارج ${l.over.join(',') || 'لا'}`); }
  await p.screenshot({ path: SHOT('settings_credit') });
  rec('أخطاء ٢', !L.errs.length, L.errs.join(' | ') || 'لا'); await L.b.close();

  // ٣) الرجوع إلى YIN حين تُحجب ملفات المكتبة، مع تنبيه مرة واحدة
  L = await launch({ seed: { ...BASE, engine: 'ess' }, block: '**/vendor/essentia/**' }); p = L.p;
  await p.goto(URL0 + '#train'); await p.waitForTimeout(600);
  const toasts = []; await p.exposeFunction('__toastSeen', t => toasts.push(t));
  await p.evaluate(() => new MutationObserver(() => { const t = document.querySelector('#toast'); if (t.classList.contains('on')) window.__toastSeen(t.textContent); }).observe(document.querySelector('#toast'), { attributes: true, childList: true }));
  await p.click('[data-src=qari]'); await ready(p); await p.waitForTimeout(300);
  const f = await p.evaluate(T0 => ({ st: __T.api.ESS.st, err: __T.api.ESS.err, tonicErr: __T.qari.tonicAbs - 1200 * Math.log2(T0 / 55), keys: [...__T.api.CT.mem.keys()].map(k => k.split(':')[0]) }), TONIC);
  const warn = [...new Set(toasts)].filter(t => /إسنشيا/.test(t));
  rp = await report(p); const ln2 = (rp.match(/^essentia: .*$/m) || [''])[0];
  rec('الرجوع إلى YIN عند الحجب', f.st === 'failed' && Math.abs(f.tonicErr) <= 15 && !f.keys.includes('tr2e') && warn.length === 1 && /المحرّك الأساسي/.test(warn[0]) && /^essentia: failed \(.+\); engine used yin; setting=essentia$/.test(ln2),
    `الحالة ${f.st} (${f.err}) · القرار − الحقيقي ${f.tonicErr.toFixed(1)} · المفاتيح ${f.keys.join(',')} · التنبيه «${warn.join(' / ')}» · ${ln2}`);
  // آية أخرى: لا تنبيه ثانٍ
  const again = await p.evaluate(async () => { const x = new Float32Array(16000); return await __T.api.essTrack(x, 16000, await Pitch.track(x, 16000)); }); await p.waitForTimeout(500);
  const warn2 = [...new Set(toasts)].filter(t => /إسنشيا/.test(t)).length, cnt = toasts.filter(t => /إسنشيا/.test(t)).length;
  rec('التنبيه مرة واحدة', warn2 === 1 && cnt === 1 && again === null, `محاولة ثانية فاشلة ${again === null} · تنبيهات إسنشيا: ${cnt} ظهور`);
  rec('أخطاء ٣', !L.errs.length, L.errs.join(' | ') || 'لا'); await L.b.close();

  // ٤) الوضع الداكن ٣٩٠ مع «خيارات» مفتوحة
  L = await launch({ dark: true, w: 390, seed: { ...BASE, engine: 'ess' } }); p = L.p;
  await p.goto(URL0 + '#train'); await p.waitForTimeout(500); await p.evaluate(() => document.querySelector('#trainOpts').open = true); await p.waitForTimeout(200);
  const l4 = await layout(p); rec('لا فيض داكن ٣٩٠', l4.doc <= 390 && !l4.over.length, `عرض ${l4.doc} · خارج ${l4.over.join(',') || 'لا'}`);
  await p.locator('#trainOpts').screenshot({ path: SHOT('dark_options_390') });
  rec('لا تحميل في البدء (محفوظ «إسنشيا»)', !essReq(L.reqs).length, `طلبات ${essReq(L.reqs).length}`);
  rec('أخطاء ٤', !L.errs.length, L.errs.join(' | ') || 'لا'); await L.b.close();

  console.log(fails ? `\n${fails} FAILED` : '\nALL PASS'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
