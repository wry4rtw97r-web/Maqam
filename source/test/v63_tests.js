// اختبارات ٦٫٣: «فحص جهازي» وتقريره، ومتانة الصوت، وخط الصوت (التسرّب، معدّل العيّنة، التنبيهات)، والتلاوة من الموقع نفسه، وشاشة التدريب
// التشغيل: node test/v63_tests.js (والخادم على 8123)
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const fs = require('fs'), path = require('path');
const URL0 = 'http://localhost:8123/', TONE = path.join(__dirname, 'tone147.wav'), WD = path.join(__dirname, 'plan_wav');
const BASE = { healthAck: true, micCheck: { reliable: true, drop: 0, at: 1 }, qarar: 147, tol: 'beg', follow: true };
let fails = 0; const rec = (n, ok, info) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}: ${info}`); };

// ملفات صوت للاختبار: صمت تام، وضجيج أبيض (−٣٠ dB)، وصوت على القرار بمستوى معتدل (−٣١ dB)
const SR = 44100;
function wav(name, x) {
  const n = x.length, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i])) * 32000), 44 + i * 2);
  const f = path.join(WD, name); fs.writeFileSync(f, b); return f;
}
const SIL = wav('v63_silence.wav', new Float32Array(SR * 14));
const NOISE = wav('v63_noise.wav', Float32Array.from({ length: SR * 14 }, () => (Math.random() * 2 - 1) * 0.055));
const voice = (hz, g, d, lead = 2.6) => { const out = new Float32Array(Math.round(SR * (lead + d + 1))); let ph = 0; for (let i = Math.round(SR * lead), k = 0; k < SR * d; i++, k++) { ph += 2 * Math.PI * hz / SR; const env = Math.min(1, k / (0.04 * SR), (SR * d - k) / (0.04 * SR)); out[i] = g * env * 0.55 * (0.4 * Math.sin(ph) + 0.25 * Math.sin(2 * ph) + 0.15 * Math.sin(3 * ph) + 0.08 * Math.sin(4 * ph)); } return out; };
const QUIET = wav('v63_quiet_qarar.wav', voice(147, 0.15, 12));

async function launch(mic, seed = BASE, opts = {}) {
  const args = ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'];
  if (mic) args.push('--use-file-for-fake-audio-capture=' + mic + (opts.loop ? '' : '%noloop'));
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ['microphone', ...(opts.clip ? ['clipboard-read', 'clipboard-write'] : [])] });
  await ctx.addInitScript(s => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('maqam-trainer-v1', s); sessionStorage.setItem('seeded', '1'); } }, JSON.stringify(seed));
  // واجهة audioSession كما في Safari (iOS 17+) لنرى ما يضبطه التطبيق
  await ctx.addInitScript(() => { if (!navigator.audioSession) { const s = { type: 'auto', log: [] }; Object.defineProperty(navigator, 'audioSession', { value: new Proxy(s, { set(o, k, v) { if (k === 'type') o.log.push(v); o[k] = v; return true; } }) }); } });
  if (opts.init) await ctx.addInitScript(opts.init);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  if (opts.route !== false) await p.route(/everyayah\.com|islamic\.network|alquran\.cloud/, r => (opts.route || (x => x.abort()))(r));
  return { b, ctx, p, errs };
}
const FIELDS = ['version: ٦٫', 'chart: single contour canvas ', 'userAgent: ', 'standalone: navigator.standalone=', 'display-mode standalone=', 'audioContext: state=', 'sampleRate=', 'baseLatency=', 'audioSession.type: ',
  'tone: ', 'mic.permission: ', 'mic.settings: ', 'echoCancellation=', 'noiseSuppression=', 'autoGainControl=', 'channelCount=', 'mic.test5s: ', 'rmsDb=', 'voiced=', 'medianHz=',
  'toneWithMic: ', 'fetch.sameOrigin audio/test.txt: ', 'fetch.everyayah.com: ', 'fetch.cdn.islamic.network: ', 'localAudio: ', 'decodeAudioData(wav): ', 'mediaRecorder: ', 'indexedDB: ', 'localStorage: ', 'reciterVoice: ', 'errors ('];
const report = p => p.$eval('#dgReport', e => e.value);

(async () => {
  // ١) فحص جهازي كاملاً: من رابط الدروس، والتقرير بكل خاناته، والنسخ، وجمع الأخطاء، وإنجاز الخطوة الأولى في الدرس الأول
  let L = await launch(TONE, { ...BASE, healthAck: true }, { loop: true, clip: true, route: r => /islamic\.network/.test(r.request().url()) ? r.fulfill({ status: 200, body: 'x', headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'audio/mpeg' } }) : r.abort() });
  let p = L.p; await p.goto(URL0 + '#lessons'); await p.waitForTimeout(500);
  const link = await p.isVisible('#v-lessons .diagLink'), first = await p.evaluate(() => window.MAQAM_DATA.lessons[0].steps[0].a);
  await p.click('#v-lessons .diagLink'); await p.waitForSelector('#dg [data-dg=tone]');
  await p.click('[data-dg=tone]'); await p.waitForTimeout(1800); await p.click('[data-dg=heard]');
  await p.click('[data-dg=mic]'); await p.waitForFunction(() => __T.api.DG.cur === 'voice', null, { timeout: 10000 });
  await p.click('[data-dg=voice]'); await p.waitForFunction(() => __T.api.DG.cur === 'duplex', null, { timeout: 10000 });
  await p.click('[data-dg=duplex]'); await p.waitForTimeout(1800); await p.click('[data-dg=notheard]');
  await p.waitForFunction(() => __T.api.DG.cur === 'done', null, { timeout: 15000 });
  await p.evaluate(() => { setTimeout(() => { throw new Error('diag-boom'); }, 0); Promise.reject(new Error('diag-rej')); }); await p.waitForTimeout(300);
  await p.click('[data-dg=copy]'); await p.waitForTimeout(400);
  const txt = await report(p), clip = await p.evaluate(() => navigator.clipboard.readText()), msg = await p.textContent('#dgCopyMsg');
  const missing = FIELDS.filter(f => !txt.includes(f)), hz = +((txt.match(/medianHz=([\d.]+)/) || [])[1]);
  const vals = { tone: /tone: HEARD/.test(txt), mic: /mic\.permission: granted/.test(txt), aec: /echoCancellation=false/.test(txt), duplex: /toneWithMic: NOT HEARD/.test(txt), same: /fetch\.sameOrigin audio\/test\.txt: ok/.test(txt), ea: /fetch\.everyayah\.com: cors BLOCKED/.test(txt), isl: /fetch\.cdn\.islamic\.network: cors ok/.test(txt), dec: /decodeAudioData\(wav\): ok/.test(txt), idb: /indexedDB: ok; localStorage: ok/.test(txt), errs: /diag-boom/.test(txt) && /diag-rej/.test(txt) };
  rec('تقرير الفحص', link && first === 'diag' && !missing.length && Object.values(vals).every(Boolean) && Math.abs(1200 * Math.log2(hz / 147)) < 30, `رابط في الدروس ${link} · أول خطوة في الدرس الأول «${first}» · خانات ناقصة: ${missing.length ? missing : 'لا'} (${FIELDS.length} خانة) · قيم: ${JSON.stringify(vals)} · وسيط الطبقة ${hz} هرتز`);
  const done = await p.evaluate(() => ({ step: __S.done['voice:0'], vrms: __S.vrms, mic: __MIC.all.size }));
  rec('النسخ', clip === txt && /نُسخ التقرير/.test(msg) && done.step === true && done.mic === 0 && done.vrms > 0, `الحافظة = التقرير ${clip === txt} («${msg.trim().slice(0, 20)}») · الخطوة الأولى أُنجزت ${done.step} · الميكروفون أُغلق ${done.mic === 0} · مستوى صوتك ${done.vrms && (20 * Math.log10(done.vrms)).toFixed(1)} dB`);
  const ov = await p.evaluate(() => document.documentElement.scrollWidth <= 390 && document.querySelector('#pane').scrollWidth <= document.querySelector('#pane').clientWidth);
  await p.click('[data-close]'); await p.click('#qChip'); await p.click('#pane [data-diag]'); const fromSet = await p.isVisible('#dg [data-dg=tone]');
  rec('مدخل الإعدادات و٣٩٠', fromSet && ov && L.errs.filter(e => !/diag-(boom|rej)/.test(e)).length === 0, `من الإعدادات ${fromSet} · لا فيض ${ov} · أخطاء الصفحة ${L.errs.filter(e => !/diag-/.test(e)).join(' | ') || 'لا'}`);
  await L.b.close();

  // ٢) رفض إذن الميكروفون، والنسخ حين ترفض الحافظة: يُحدَّد النص في المربع
  L = await launch(null, BASE, { init: () => { navigator.mediaDevices.getUserMedia = () => Promise.reject(Object.assign(new Error('Permission denied'), { name: 'NotAllowedError' })); Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('no')) } }); document.execCommand = () => false; } });
  p = L.p; await p.goto(URL0 + '#lessons'); await p.waitForTimeout(400); await p.click('.diagLink');
  await p.click('[data-dg=tone]'); await p.waitForTimeout(300); await p.click('[data-dg=heard]'); await p.click('[data-dg=mic]'); await p.waitForTimeout(600);
  const den = await p.evaluate(() => ({ ok: __T.api.DG.r.mic.ok, body: document.querySelector('#dg').textContent, sheet: !!document.querySelector('#dg') }));
  await p.click('[data-dg=skip]'); await p.waitForTimeout(300); await p.click('[data-dg=copy]'); await p.waitForTimeout(400);
  const fb = await p.evaluate(() => { const t = document.querySelector('#dgReport'); return { sel: document.activeElement === t && t.selectionEnd - t.selectionStart === t.value.length, msg: document.querySelector('#dgCopyMsg').textContent, txt: t.value }; });
  rec('رفض الإذن والنسخ البديل', den.ok === false && den.sheet && /الإعدادات ← Safari ← الميكروفون/.test(den.body) && /mic\.permission: FAILED NotAllowedError/.test(fb.txt) && fb.sel && /المس المربع/.test(fb.msg), `الإذن مرفوض فيبقى الفحص ويُرشد إلى الإعدادات ${/Safari/.test(den.body)} · في التقرير ${/FAILED NotAllowedError/.test(fb.txt)} · النص محدَّد في المربع ${fb.sel}`);
  await L.b.close();

  // ٣) التلاوة من الموقع نفسه أولاً، ووسم القرّاء بلا نسخة محلية
  const urls = [];
  L = await launch(null, BASE); p = L.p; p.on('request', r => { if (/\.mp3/.test(r.url())) urls.push(r.url()); });
  await p.route('**/audio/basit/001001.mp3', r => r.fulfill({ status: 200, body: fs.readFileSync(path.join(WD, 'rec_cont.wav')), headers: { 'Content-Type': 'audio/wav' } }));
  await p.goto(URL0 + '#train'); await p.waitForTimeout(400); await p.click('[data-src=qari]');
  await p.waitForFunction(() => document.querySelector('#result').textContent.includes('تلاوة جاهزة'), null, { timeout: 20000 }).catch(() => { });
  const q = await p.evaluate(() => ({ url: __T.qari.url, ready: !!__T.qari.ref, labels: [...document.querySelectorAll('#qReciter option')].map(o => [o.value, o.textContent]) }));
  const mark = q.labels.filter(([, t]) => t.includes('(قد لا يعمل)')).map(x => x[0]);
  rec('التلاوة من الموقع نفسه', q.ready && /(^|\/)audio\/basit\/001001\.mp3$/.test(q.url) && /localhost:8123\/audio\/basit\/001001\.mp3$/.test(urls[0] || '') && !urls.some(u => /everyayah/.test(u)) && mark.join() === 'husary,mustafa,basitm', `أول طلب ${urls[0]} · حُلّلت ${q.ready} من ${q.url} · طلبات خارجية ${urls.filter(u => !/localhost/.test(u)).length} · «قد لا يعمل» على: ${mark}`);
  const mf = fs.readFileSync(path.join(__dirname, '../dist/audio_manifest.txt'), 'utf8').trim().split('\n'), wf = fs.readFileSync(path.join(__dirname, '../dist/.github/workflows/fetch-audio.yml'), 'utf8');
  const nAy = await p.evaluate(() => __T.api.QURAN.reduce((a, s) => a + s.count, 0)), okLines = mf.every(l => /^(basit|minshawi|husarym) \d{6} https:\/\/everyayah\.com\/data\/(Abdul_Basit_Mujawwad_128kbps|Minshawy_Mujawwad_64kbps|Husary_Muallim_128kbps)\/\d{6}\.mp3$/.test(l));
  rec('قائمة الملفات وسير العمل', mf.length === nAy * 3 && okLines && fs.readFileSync(path.join(__dirname, '../dist/audio/test.txt'), 'utf8') === 'ok' && /workflow_dispatch/.test(wf) && /push:/.test(wf) && /contents: write/.test(wf) && (/curl/.test(wf) || /curl/.test(fs.readFileSync(path.join(__dirname, '../dist/.github/scripts/fetch_audio.sh'), 'utf8'))) && /audio_manifest\.txt/.test(wf), `${mf.length} سطراً (${nAy} آية × ٣ قرّاء) بالصيغة الصحيحة ${okLines} · audio/test.txt · سير العمل بـ workflow_dispatch وpush وcontents: write`);
  await L.b.close();

  // ٤) معدّل العيّنة الفعلي: سياق ٢٤ ك هرتز (لا يُفترض ٤٨)، والطبقة صحيحة
  L = await launch(TONE, BASE, { loop: true, init: () => { const O = window.AudioContext; window.AudioContext = class extends O { constructor(o) { super({ ...(o || {}), sampleRate: 24000 }); } }; } });
  p = L.p; await p.goto(URL0 + '#train'); await p.waitForTimeout(400); await p.selectOption('#tEx', 'qarar'); await p.click('#bLive'); await p.waitForTimeout(4500);
  const sr = await p.evaluate(() => { const s = __T.sess, v = s.voice.filter(x => x.c != null && x.t >= 0).map(x => x.c).sort((a, b) => a - b); return { sr: s.sr, ctx: __AE.ctx.sampleRate, fac: s.fac, n: v.length, med: v[v.length >> 1] }; });
  await p.click('#bLive'); await L.b.close();
  rec('معدّل العيّنة', sr.sr === 24000 && sr.ctx === 24000 && sr.n > 40 && Math.abs(sr.med) < 15, `السياق ${sr.ctx} هرتز، والمحلّل ${sr.sr}، والتقسيم ${sr.fac} · نغمة ١٤٧ هرتز تُقرأ على القرار (${sr.med && sr.med.toFixed(1)}¢، ${sr.n} إطاراً)`);

  // ٥) «لا يصلني صوت» مع الصمت، و«أسمعك لكن لا أميّز النغمة» مع الضجيج
  const hint = async f => { const L = await launch(f, BASE); await L.p.goto(URL0 + '#train'); await L.p.waitForTimeout(400); await L.p.selectOption('#tEx', 'free'); await L.p.click('#bLive'); await L.p.waitForTimeout(8500); const r = await L.p.evaluate(() => ({ vis: !document.querySelector('#micMsg').hidden, t: document.querySelector('#micMsg').textContent })); await L.p.click('#bLive'); await L.p.waitForTimeout(300); const gone = await L.p.evaluate(() => document.querySelector('#micMsg').hidden); await L.b.close(); return { ...r, gone }; };
  const hs = await hint(SIL), hn = await hint(NOISE);
  rec('تنبيهات الميكروفون', hs.vis && hs.t.includes('لا يصلني صوت: تحقق من إذن الميكروفون (الإعدادات ← Safari ← الميكروفون)') && hn.vis && hn.t.includes('أسمعك لكن لا أميّز النغمة: اقترب واقرأ بصوت ممتد') && hs.gone && hn.gone, `صمت: «${hs.t}» · ضجيج: «${hn.t}» · يختفيان بعد الإيقاف ${hs.gone && hn.gone}`);

  // ٦) النغمة المرشدة مطفأة افتراضياً في «ابدأ»، والثابتة منخفضة، وصوتك على درجة النغمة الثابتة لا يُكتم
  L = await launch(QUIET, { ...BASE, vrms: 0.03 }); p = L.p; await p.goto(URL0 + '#train'); await p.waitForTimeout(400);
  await p.selectOption('#tMaqam', 'bayati'); await p.selectOption('#tEx', 'qarar'); await p.click('#bLive'); await p.waitForTimeout(1600);
  const g = await p.evaluate(() => ({ guide: __T.sess.guideOn, cues: __T.sess.cues.length, bus: !!__T.sess.bus, drone: __AE.droneBus && __AE.droneBus.gain.value, chk: document.querySelector('#oGuide').checked, session: navigator.audioSession.type, sil: __AE.sil.paused }));
  await p.waitForTimeout(9000);
  const k = await p.evaluate(() => { const s = __T.sess || window.__last, v = s.voice.filter(x => x.t >= 0.3 && x.t <= 11.5); return { n: v.length, ok: v.filter(x => x.c != null).length, leakN: s.leakN, hit: s.targets.filter(n => n.ok).length }; });
  await p.evaluate(() => { if (__T.sess) document.querySelector('#bLive').click(); }); await p.waitForTimeout(700);
  const after = await p.evaluate(() => ({ session: navigator.audioSession.type, sil: __AE.sil.paused, log: navigator.audioSession.log.join('>') }));
  rec('النغمة المرشدة والثابتة', g.guide === false && g.cues === 0 && !g.bus && !g.chk && g.drone > 0 && g.drone <= 0.051, `النغمة المرشدة في «ابدأ» ${g.guide ? 'تعمل' : 'مطفأة'} (مربّعها ${g.chk}، نغمات ${g.cues}) · مستوى الثابتة ${g.drone && g.drone.toFixed(3)} (منخفض ٠٫٠٥)`);
  rec('صوتك على درجة الثابتة', k.ok / k.n > 0.8 && k.hit >= 2, `صوت بمستوى −٣١ dB على القرار والثابتة تعزف: مصوَّت ${k.ok}/${k.n} إطاراً، أُهمل تسرّباً ${k.leakN}، درجات «انتظرني» المجتازة ${k.hit}`);
  rec('جلسة الصوت والحلقة الصامتة', g.session === 'play-and-record' && g.sil === true && after.session === 'playback' && after.sil === false, `أثناء الميكروفون: ${g.session}، والحلقة الصامتة متوقفة ${g.sil} · بعده: ${after.session}، والحلقة تعمل ${!after.sil} · (${after.log})`);
  // ٧) شاشة التدريب: المقام والتمرين واللوحة وزرّان كبيران، والباقي في «خيارات»
  const ui = await p.evaluate(() => { const vis = s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && e.checkVisibility(); }; return { sel: vis('#tMaqam') && vis('#tEx'), cv: vis('#cv'), L: document.querySelector('#bListen').textContent.trim(), V: document.querySelector('#bLive').textContent.trim(), hidden: ['#oGuide', '#oDrone', '#oFollow', '#speeds', '#trainNote', '#rvTrain'].filter(vis), big: document.querySelector('#bLive').getBoundingClientRect().height }; });
  await p.click('#trainOpts summary'); const open = await p.isVisible('#oGuide');
  rec('شاشة التدريب', ui.sel && ui.cv && ui.L === 'اسمع' && ui.V === 'ابدأ' && !ui.hidden.length && ui.big >= 60 && open, `المقام والتمرين ${ui.sel} واللوحة ${ui.cv} · الزرّان «${ui.L}» و«${ui.V}» بارتفاع ${Math.round(ui.big)} · ظاهر خارج «خيارات»: ${ui.hidden.length ? ui.hidden : 'لا شيء'} · تظهر عند فتحها ${open}`);
  rec('أخطاء', !L.errs.length, L.errs.join(' | ') || 'لا'); await L.b.close();

  // ٨) السياق المتوقف: يُستأنف مع لمسة، وإن تعذّر الاستئناف يُبنى سياق جديد
  L = await launch(null, BASE); p = L.p; await p.goto(URL0 + '#lib'); await p.waitForTimeout(300); await p.click('#libList [data-open="bayati"]'); await p.click('#pane .deg >> nth=1'); await p.waitForTimeout(300);
  await p.evaluate(() => __AE.ctx.suspend()); await p.waitForTimeout(200); await p.click('#pane .deg >> nth=2'); await p.waitForTimeout(400);
  const r1 = await p.evaluate(() => ({ st: __AE.ctx.state, gen: __AE.gen }));
  await p.evaluate(async () => { const c = __AE.ctx; c.resume = () => new Promise(() => { }); await c.suspend(); }); await p.waitForTimeout(200);
  await p.click('#pane .deg >> nth=3'); await p.waitForTimeout(1500); const bad = await p.evaluate(() => __AE.bad);
  await p.click('#pane .deg >> nth=4'); await p.waitForTimeout(500); const r2 = await p.evaluate(() => ({ st: __AE.ctx.state, gen: __AE.gen }));
  rec('استئناف السياق وإعادة بنائه', r1.st === 'running' && r1.gen === 1 && bad && r2.st === 'running' && r2.gen === 2 && !L.errs.length, `بعد إيقاف السياق ولمسة: ${r1.st} (السياق نفسه) · حين لا يستجيب الاستئناف: عُلّم ${bad}، وبُني سياق جديد عند اللمسة التالية (${r2.gen}) وحالته ${r2.st} · أخطاء ${L.errs.join('|') || 'لا'}`);
  await L.b.close();
  process.exit(fails ? 1 : 0);
})();
