{
/* ================= أدوات عامة ================= */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const D = window.MAQAM_DATA; const VERSION = '٨٫٤ — ٥ ديسمبر';
const IS_LOCAL = location.hostname === 'localhost';
const MQ = Object.fromEntries(D.maqamat.map(m => [m.id, m]));
const AR_DIG = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]).replace(/(\S)\.(?=[٠-٩])/g, '$1٫'); // والفاصلة العشرية العربية
const toast = (msg, ms = 3200) => { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), ms); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ================= الحالة والحفظ ================= */
const S = { follow: true, dvol: 'mid', days: [], qarar: 147, voice: '', tol: 'beg', inst: 'singer', done: {}, best: {}, quiz: { r: 0, n: 0 }, rangeHz: null, speed: 1,
  healthAck: false, micCheck: null, voiced: { day: '', sec: 0, cool: '' }, breathSet: null, maddCal: {}, vis: {}, rangeMax: null, guideLive: false, followQ: false, memo: 0, tj: true, dayMin: {}, vrms: 0, lv: 0, engine: 'basic' };
const TOL = { beg: 35, mid: 22, adv: 14 };
const Store = {
  ref: null, busy: false, t: 0,
  load() { try { const s = localStorage.getItem('maqam-trainer-v1'); if (s) Object.assign(S, JSON.parse(s)); } catch (e) { } if (!Array.isArray(S.days)) S.days = []; fixState(); },
  async remote() {
    try {
      if (!window.claude || typeof window.claude.use !== 'function') return;
      const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
      if (!db || !user) return;
      const id = await user.id(); if (!id) return;
      this.ref = db.doc('data/users/' + id + '/progress');
      const snap = await Promise.race([this.ref.get(), sleep(10000).then(() => null)]);
      if (snap && snap.exists) { const d = snap.data(); if (d && typeof d === 'object') { Object.assign(S, JSON.parse(JSON.stringify(d))); if (!d.lv) S.lv = 0; if (!d.instV) S.instV = 0; fixState(); renderAll(); } }
    } catch (e) { this.ref = null; }
  },
  save() {
    clearTimeout(this.t);
    this.t = setTimeout(async () => {
      const body = JSON.parse(JSON.stringify(S));
      try { localStorage.setItem('maqam-trainer-v1', JSON.stringify(body)); } catch (e) { }
      if (this.ref && !this.busy) { this.busy = true; try { await this.ref.set(body); } catch (e) { } this.busy = false; }
    }, 1200);
  }
};

function fixState() {
  // ٧٫٦: الصوت البشري الحقيقي (تسجيل مستورد، ليس من تلاوة) هو الأساسي للنغمات؛ يُنقل إليه مرة واحدة من كان على المركّب، ثم يُحترم اختياره
  if (S.inst === 'ney' || S.inst === 'reciter') S.inst = 'voice'; if (S.inst === 'oud') S.inst = 'singer'; /* حُذف العود في ٧٫٦ بطلب المستخدم */ if ((S.instV | 0) < 76) { if (S.inst === 'voice') S.inst = 'singer'; S.instV = 76; }
  if (S.memo === true) S.memo = 3; if (typeof S.memo !== 'number') S.memo = 0; if (!S.dayMin || typeof S.dayMin !== 'object') S.dayMin = {}; if (!S.dsLog || typeof S.dsLog !== 'object') S.dsLog = {};
  // ٦٫٣: أُضيفت «فحص جهازي» خطوةً أولى في الدرس الأول، فتُزاح خطوات تقدّمه المحفوظة بواحدة
  if (!S.lv) { const d = S.done && typeof S.done === 'object' ? S.done : (S.done = {}); const old = [0, 1, 2, 3].map(i => d['voice:' + i]); [0, 1, 2, 3].forEach(i => delete d['voice:' + i]); old.forEach((v, i) => { if (v) d['voice:' + (i + 1)] = v; }); S.lv = 2; }
  if (!S.voiced || typeof S.voiced !== 'object') S.voiced = { day: '', sec: 0, cool: '' }; if (!S.maddCal || typeof S.maddCal !== 'object') S.maddCal = {}; if (!S.vis || typeof S.vis !== 'object') S.vis = {};
  // ٧٫٨: حُذفت المقامات الفرعية وخطوات «فروعه» و«الأصل أم الفرع؟»: يُنظَّف ما بقي منها في الحالة المحفوظة فلا يُقرأ معرّف غير موجود
  const gone = k => { const i = String(k).indexOf(':'), id = i < 0 ? '' : k.slice(0, i); return i >= 0 && id !== 'qari' && !MQ[id]; };
  if (!S.best || typeof S.best !== 'object') S.best = {}; if (!S.done || typeof S.done !== 'object') S.done = {}; if (!S.quiz || typeof S.quiz !== 'object') S.quiz = { r: 0, n: 0 };
  for (const o of [S.best, S.vis]) for (const k of Object.keys(o)) if (gone(k)) delete o[k];
  for (const k of Object.keys(S.done)) { const i = k.lastIndexOf(':'), l = D.lessons.find(x => x.id === k.slice(0, i)); if (l && +k.slice(i + 1) >= l.steps.length) delete S.done[k]; }
  if (S.ds && !MQ[S.ds.m]) S.ds = null; }
const dayKey = (d = new Date()) => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
const GRADE = { 'ي': 'يقين', 'ط': 'اطمئنان', 'ظ': 'ظن' };
// وسم المصدر والدرجة بجانب كل دعوى (ب١٠)
const citeTag = c => c && c.src ? `<span class="src">المصدر: ${esc(c.src)}، ${esc(GRADE[c.grade] || c.grade)}</span>` : '';
// جدول المدود وعبارة المشافهة: في كل شاشة تذكر المدّ (ب١٠)
const maddNote = () => `<div class="note small madd" data-madd>${esc(D.madd.note)}${citeTag(D.madd.cite)}</div>`;
const fmt1 = x => AR_DIG((Math.round(x * 10) / 10).toFixed(1)).replace('.', '٫');
const fmt2 = x => AR_DIG((Math.round(x * 100) / 100).toFixed(2)).replace('.', '٫');
const sgn = x => (x > 0 ? '+' : x < 0 ? '−' : '') + AR_DIG(Math.abs(Math.round(x)));

/* ================= الأسماء والدرجات ================= */
function noteName(abs) { // abs: cents from راست
  const n = D.notes[String(Math.round(abs / 25) * 25)];
  return n || '';
}
function westName(abs) {
  const names = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  const r = Math.round(abs / 50) * 50; const oct = Math.floor(r / 1200) + 4; const w = ((r % 1200) + 1200) % 1200;
  if (w % 100 === 0) return names[w / 100] + oct;
  const up = names[((w + 50) / 100) % 12]; return up.replace('♭', '') + '½♭' + oct;
}
function degName(m, c) { return noteName(m.tonicAbs + Math.round(c / 50) * 50); } // ٨٫٠: الدرجة قد تكون بقيمة الأداء (٣٨٠)، واسمها من موضعها على شبكة الأرباع
function hzName(hz) { const abs = Math.round(1200 * Math.log2(hz / 261.6256) / 100) * 100; return westName(abs); }
const stepWord = c => ({ 50: '¼', 100: '½', 150: '¾', 200: '١', 250: '١¼', 300: '١½', 350: '١¾', 400: '٢' }[Math.round(c / 50) * 50] || AR_DIG((c / 200).toFixed(2)));

/* ٧٫٧: الدرجات بالصولفيج (دو ري مي…) مع علامات التحويل كما يسمّيها معلّمو المقامات. الحرف يتبع موضع الدرجة في السلّم، فلا يتكرر حرف ولا يُتخطّى.
   m.sol: درجة يُعلَّم عليها المقام إن خالفت قراره النظري (العجم يُعلَّم على دو). */
const SOL = ['دو', 'ري', 'مي', 'فا', 'صول', 'لا', 'سي'], SOLC = [0, 200, 400, 500, 700, 900, 1100];
const SOLACC = { '-100': ' بيمول', '-50': ' نصف بيمول', '0': '', '50': ' نصف دييز', '100': ' دييز' };
const solWrap = d => { d = ((d % 1200) + 1200) % 1200; return d > 600 ? d - 1200 : d; };
function solLetter(abs) { let best = -1, bc = 1e9; SOLC.forEach((c, k) => { const d = solWrap(abs - c), cost = Math.abs(d) + (d > 0 ? 1 : 0); if (Math.abs(d) <= 100 && cost < bc) { bc = cost; best = k; } }); return best; }
const solTonic = m => m.sol != null ? m.sol : m.tonicAbs;
function solOf(m, c, i) { const t0 = solTonic(m), l0 = solLetter(t0); if (l0 < 0 || i < 0) return ''; const k = (l0 + i) % 7, a = SOLACC[String(Math.round(solWrap(t0 + c - SOLC[k]) / 50) * 50)]; return a == null ? '' : SOL[k] + a; }
function solRow(m) { const a = [...m.asc, ...(m.ext || [])].map((c, i) => solOf(m, c, i)); return a.length && a.every(Boolean) ? a : null; }
const tonesWord = c => { const q = Math.round(c / 50), w = Math.floor(q / 4), f = ['', '¼', '½', '¾'][q % 4]; return ((w ? AR_DIG(w) : '') + f) || '٠'; };
const ytLink = (v, cls) => `<a class="${cls || 'chip'} yt" href="https://www.youtube.com/watch?v=${v.id}" target="_blank" rel="noopener" data-yt="${v.id}">${esc(v.t)}${v.k ? ` <span class="tag">${esc(v.k)}</span>` : ''} ↗</a>`;

/* ================= محرّك الصوت ================= */
const AE = {
  ctx: null, out: null, buses: new Set(), droneBus: null, gen: 0, bad: false, hold: false, log: [],
  // ٦٫٣: يُبنى السياق من جديد إن أوقفه iOS (interrupted/suspended) ولم يُستأنف
  build() {
    const C = window.AudioContext || window.webkitAudioContext;
    const ctx = new C({ latencyHint: 'interactive' }); this.ctx = ctx; this.gen++; this.bad = false;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3;
    this.out = ctx.createGain(); this.out.gain.value = 0.9; this.out.connect(comp); comp.connect(ctx.destination);
    this.outAn = ctx.createAnalyser(); this.outAn.fftSize = 1024; comp.connect(this.outAn); this.outBuf = new Float32Array(1024); // مستوى ما يُعزف الآن
    this.buses = new Set(); this.droneBus = null; this._noise = null; try { RV.cache.clear(); } catch (e) { }
    ctx.onstatechange = () => this.changed(ctx);
    this.note_('build ' + ctx.sampleRate);
  },
  note_(s) { this.log.push(Math.round(performance.now()) + 'ms ' + s); if (this.log.length > 30) this.log.shift(); },
  init() {
    if (!this.ctx) { this.build(); setSession(); this.unlock(); }
    else if (this.ctx.state === 'closed' || (this.bad && MIC.all.size === 0)) this.recreate();
    this.hold = false;
    if (this.ctx.state !== 'running') this.resume();
    if (MIC.all.size === 0) this.silOn();
    return this.ctx;
  },
  // استئناف؛ وإن لم يعمل خلال ١٫٢ ث والصفحة ظاهرة عُلِّم السياق «معطوباً» فيُبنى من جديد عند أول لمسة
  resume() {
    const c = this.ctx; if (!c || c.state === 'running' || c.state === 'closed') return;
    try { const p = c.resume(); if (p && p.catch) p.catch(() => { if (this.ctx === c) this.bad = true; }); } catch (e) { this.bad = true; }
    clearTimeout(this.rt); this.rt = setTimeout(() => { if (this.ctx === c && c.state !== 'running' && !document.hidden && !this.hold) { this.bad = true; this.note_('resume failed: ' + c.state); } }, 1200);
  },
  recreate() {
    const old = this.ctx; this.note_('recreate (was ' + (old && old.state) + ')');
    if (T.sess) stopSession(true);
    try { if (old && old.state !== 'closed') old.close(); } catch (e) { }
    this.build(); this.resume();
  },
  changed(c) {
    if (c !== this.ctx) return; this.note_('state ' + c.state);
    if (c.state === 'running') { this.bad = false; return; }
    if (c.state === 'closed' || this.hold || document.hidden) return;
    // iOS: «interrupted» (اتصال، Siri، تطبيق آخر) أو «suspended» بلا طلب منا
    if (T.sess && T.sess.mode !== 'replay') toast('انقطع الصوت من الجهاز. اضغط أي زر ليعود، ثم «ابدأ» من جديد.', 5000);
    this.resume();
  },
  // يُستدعى مع كل لمسة، وعند العودة إلى الصفحة
  wake() { if (!this.ctx || this.hold) return; if (this.ctx.state === 'closed' || (this.bad && MIC.all.size === 0 && !T.sess)) return this.recreate(); this.resume(); if (MIC.all.size === 0 && !document.hidden) this.silOn(); },
  unlock() {
    try {
      const n = 4000, b = new Uint8Array(44 + n), v = new DataView(b.buffer), w = (o, t) => { for (let i = 0; i < t.length; i++) b[o + i] = t.charCodeAt(i); };
      w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true); b.fill(128, 44);
      const a = new Audio(URL.createObjectURL(new Blob([b], { type: 'audio/wav' }))); a.loop = true; a.setAttribute('playsinline', ''); this.sil = a; this.silOn();
    } catch (e) { }
  },
  // حلقة <audio> الصامتة (تُبقي صوت iOS على «تشغيل» مع زر الصامت): تتوقف ما دام الميكروفون مفتوحاً
  silOn() { const a = this.sil; if (!a || MIC.all.size || this.hold) return; try { if (a.paused) a.play().catch(() => { }); } catch (e) { } },
  silOff() { try { if (this.sil) this.sil.pause(); } catch (e) { } },
  bus() { const g = this.ctx.createGain(); g.connect(this.out); this.buses.add(g); return g; },
  // ٨٫٤: مهلة مخرج الصوت (سماعة لاسلكية نحو ٠٫٢ ث): ما يُسمع يتأخر عن ساعة السياق بهذا القدر، فيُطرح من زمن العرض حيث يُشغَّل صوت
  lat() { const c = this.ctx, v = c ? +c.outputLatency : 0; return isFinite(v) && v > 0 ? Math.min(0.6, v) : 0; },
  kill(g, fade = 0.06) { if (!g) return; const t = this.ctx.currentTime; try { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + fade); } catch (e) { } setTimeout(() => { try { g.disconnect(); } catch (e) { } }, fade * 1000 + 120); this.buses.delete(g); },
  stopAll() { for (const g of [...this.buses]) this.kill(g); this.droneOff(); },
  noise() { if (this._noise) return this._noise; const n = this.ctx.sampleRate; const b = this.ctx.createBuffer(1, n, n); const d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return (this._noise = b); },
  // نغمة واحدة
  note(f, t0, dur, bus, vol = 0.22, inst = S.inst) {
    if (inst === 'singer') { // ٧٫٦: صوت بشري حقيقي (تسجيل إنسان يمدّ «آ»، ليس من تلاوة) يُنقل بـ TD-PSOLA؛ وحتى تجهز العيّنة: الصوت المركّب
      const b = RV.buffer(f, dur);
      if (b) { const c = this.ctx, src = c.createBufferSource(), g = c.createGain(), v = vol * 2.6, end = t0 + dur; src.buffer = b; g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(v, t0 + 0.03); g.gain.setValueAtTime(v, Math.max(t0 + 0.03, end - 0.06)); g.gain.linearRampToValueAtTime(0.0001, end + 0.02); src.connect(g); g.connect(bus); src.start(t0); src.stop(end + 0.05); return; }
      RV.auto(); inst = 'voice';
    }
    const c = this.ctx, g = c.createGain(), lp = c.createBiquadFilter();
    lp.type = 'lowpass'; g.connect(bus); lp.connect(g);
    const end = t0 + dur;
    const vib = (osc, depth) => { const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 5.3; lg.gain.setValueAtTime(0, t0); lg.gain.setValueAtTime(0, t0 + Math.min(0.25, dur * 0.3)); lg.gain.linearRampToValueAtTime(f * depth, t0 + Math.min(0.7, dur * 0.7)); lfo.connect(lg); lg.connect(osc.frequency); lfo.start(t0); lfo.stop(end + 0.1); };
    const env = v => { g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(v, t0 + 0.09); g.gain.setValueAtTime(v, Math.max(t0 + 0.09, end - 0.12)); g.gain.linearRampToValueAtTime(0.0001, end + 0.06); };
    if (inst === 'pure') {
      // نغمة نقية: أوضح للأذن في تمييز ربع التون
      const o1 = c.createOscillator(), o2 = c.createOscillator(), m2 = c.createGain(); o1.type = 'sine'; o2.type = 'sine'; o1.frequency.value = f; o2.frequency.value = f * 2; m2.gain.value = 0.15;
      o1.connect(lp); o2.connect(m2); m2.connect(lp); lp.frequency.value = 6000; vib(o1, 0.002); env(vol * 1.1);
      [o1, o2].forEach(o => { o.start(t0); o.stop(end + 0.1); }); return;
    }
    // صوت بشري «آ»: مصدر حنجري ومرشّحات الصيغ الصوتية (formants) مع اهتزاز طبيعي وانزلاق خفيف عند البدء
    const src = c.createOscillator(); src.type = 'sawtooth';
    src.frequency.setValueAtTime(f * Math.pow(2, -30 / 1200), t0); src.frequency.exponentialRampToValueAtTime(f, t0 + 0.09); vib(src, 0.005);
    const sc = f > 250 ? 1.17 : 1, pre = c.createGain(); src.connect(pre);
    [[730, 8, 1], [1090, 10, 0.5], [2440, 14, 0.2], [3300, 16, 0.08]].forEach(([fr, q, a]) => { const bp = c.createBiquadFilter(), ga = c.createGain(); bp.type = 'bandpass'; bp.frequency.value = fr * sc; bp.Q.value = q; ga.gain.value = a * 1.6; pre.connect(bp); bp.connect(ga); ga.connect(g); });
    lp.frequency.value = Math.min(1400, f * 3.2); const body = c.createGain(); body.gain.value = 0.32; pre.connect(lp); lp.disconnect(); lp.connect(body); body.connect(g);
    env(vol * 4); src.start(t0); src.stop(end + 0.1);
  },
  droneOn(f, at, live) {
    this.droneOff(); const c = this.ctx, t = at ?? c.currentTime;
    const L = { low: 0.05, mid: 0.09, high: 0.15, off: 0 }, lvl = Math.min(L[S.dvol] ?? 0.09, live ? L.low : 1); // ٦٫٣: منخفضة أثناء «ابدأ»
    const bus = c.createGain(); bus.gain.setValueAtTime(0.0001, t); bus.connect(this.out);
    const hb = S.inst === 'singer' && RV.loop(f); // ٧٫٦: القرار بالصوت البشري نفسه (مدّ ممتد بلا انقطاع)
    bus.gain.linearRampToValueAtTime(Math.max(0.0001, lvl), t + 0.8);
    if (hb) { const lp = c.createBiquadFilter(), mk = c.createGain(), sr = c.createBufferSource(); lp.type = 'lowpass'; lp.frequency.value = 1600; mk.gain.value = 1.6; sr.buffer = hb; sr.loop = true; sr.connect(lp); lp.connect(mk); mk.connect(bus); sr.start(t); bus._stop = at => sr.stop(at); this.droneBus = bus; return; }
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 750; lp.connect(bus);
    const os = []; [[f, 'triangle', 0.7], [f / 2, 'sine', 0.9], [f * 1.002, 'sine', 0.35], [f * 2, 'sine', 0.08]].forEach(([fr, ty, v]) => { const o = c.createOscillator(), g = c.createGain(); o.type = ty; o.frequency.value = fr; g.gain.value = v; o.connect(g); g.connect(lp); o.start(t); os.push(o); });
    bus._stop = at => os.forEach(o => o.stop(at)); this.droneBus = bus;
  },
  droneOff() { if (this.droneBus) { const b = this.droneBus; this.droneBus = null; const t = this.ctx.currentTime; try { b.gain.cancelScheduledValues(t); b.gain.setValueAtTime(b.gain.value, t); b.gain.linearRampToValueAtTime(0, t + 0.3); } catch (e) { } try { if (b._stop) b._stop(t + 0.4); } catch (e) { } /* ٧٫٦: إيقاف مصدر القرار نفسه فلا يبقى يعمل في الخلفية */ setTimeout(() => { try { b.disconnect(); } catch (e) { } }, 450); } },
  // تشغيل تسلسل: [{c,t0,t1}] بالنسبة لقرار hz
  seq(targets, hz, startAt, vol = 0.22) {
    const bus = this.bus();
    targets.forEach(n => { if (n.c != null) this.note(hz * Math.pow(2, n.c / 1200), startAt + n.t0, Math.max(0.12, n.t1 - n.t0 - 0.03), bus, vol); });
    return bus;
  },
  tick(at) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.frequency.value = 1400; g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.08, at + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.06); o.connect(g); g.connect(this.out); o.start(at); o.stop(at + 0.08); },
  ping(c, dur = 0.9) { this.init(); const bus = this.bus(); this.note(S.qarar * Math.pow(2, c / 1200), this.ctx.currentTime + 0.02, dur, bus); setTimeout(() => this.kill(bus, 0.2), dur * 1000 + 500); },
  // انزلاق للإحماء والتبريد (ليس تلاوة، فتجوز النغمة): من f0 إلى f1 ثم يعود إن طُلب
  glide(f0, f1, dur, back = true) {
    this.init(); const c = this.ctx, bus = this.bus(), t0 = c.currentTime + 0.05, mid = back ? t0 + dur / 2 : t0 + dur, end = t0 + dur;
    const hb = S.inst === 'singer' && RV.glideBuf(f0, f1, dur, back); // ٧٫٦: انزلاق بالصوت البشري
    if (hb) { const sr = c.createBufferSource(), g = c.createGain(); sr.buffer = hb; g.gain.value = 0.6; sr.connect(g); g.connect(bus); sr.start(t0); setTimeout(() => this.kill(bus, 0.1), dur * 1000 + 300); (T.glides = T.glides || []).push({ from: f0, to: f1, back, human: true }); return bus; }
    const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), g2 = c.createGain(), lp = c.createBiquadFilter();
    o.type = 'triangle'; o2.type = 'sine'; lp.type = 'lowpass'; lp.frequency.value = 1800; g2.gain.value = 0.3;
    [o, o2].forEach((x, i) => { const k = i ? 2 : 1; x.frequency.setValueAtTime(f0 * k, t0); x.frequency.exponentialRampToValueAtTime(f1 * k, mid); if (back) x.frequency.exponentialRampToValueAtTime(f0 * k, end); });
    o.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g); g.connect(bus);
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(0.28, t0 + 0.15); g.gain.setValueAtTime(0.28, end - 0.2); g.gain.linearRampToValueAtTime(0.0001, end);
    [o, o2].forEach(x => { x.start(t0); x.stop(end + 0.05); }); setTimeout(() => this.kill(bus, 0.1), dur * 1000 + 300);
    (T.glides = T.glides || []).push({ from: f0, to: f1, back }); return bus;
  }
};

/* ================= التمارين ================= */
const EX = [
  ['qarar', 'ثبّت القرار'], ['jins1', 'الجنس الأول'], ['jins2', 'الجنس الثاني'], ['scale', 'السلّم صعوداً ونزولاً'],
  ['sayr', 'جملة السير'], ['nuzul', 'النزول من الجواب إلى القرار'], ['holds', 'تثبيت الدرجات واحدة واحدة'], ['modul', 'الانتقال والمقارنة'], ['tabaqat', 'الطبقات: القرار والغمّاز والجواب'], ['tabaqatMY', 'سلّم الطبقات الماليزي'],
  ['qafla', 'قفلة المقام'], ['breath', 'طول النَّفَس: مُدّ القرار أطول ما تستطيع'], ['madd246', 'تمرين ٢:٤:٦ للمدّ (تمرين زمن)'], ['free', 'حرّ: مرآة صوتك (اقرأ آية)']
];
const EXN = Object.fromEntries(EX);
const SPEEDS = [[1.4, 'بطيء'], [1, 'متوسط'], [0.72, 'سريع']];
function descOf(m) { return (m.desc || m.asc).slice().sort((a, b) => b - a); }
function exNotes(m, kind) { // returns [[c|null, beats], ...]
  const A = m.asc, j1 = A.slice(0, (m.j1 ?? 3) + 1), g = m.ghammaz ?? 3;
  switch (kind) {
    case 'qarar': return [[0, 3], [null, 1], [0, 3], [null, 1], [0, 2]];
    case 'jins1': return [...j1.map(c => [c, 1]), ...j1.slice(0, -1).reverse().map(c => [c, 1]), [0, 2]];
    case 'jins2': { const up = A.slice(g, Math.min(A.length, g + 5)); const dn = descOf(m).filter(c => c >= A[g] && c <= up[up.length - 1]).reverse(); return [...up.map(c => [c, 1]), ...dn.slice(0, -1).reverse().map(c => [c, 1]), [A[g], 2]]; }
    case 'scale': { const up = [...A, ...(m.ext || [])], dn = [...(m.ext || []).slice().reverse(), ...descOf(m)]; return [...up.map(c => [c, 1]), [up[up.length - 1], 1], ...dn.slice(1).map(c => [c, 1]), [0, 1]]; }
    case 'sayr': return (m.sayr && m.sayr.length ? m.sayr : [...A.slice(0, 5).map(c => [c, 1]), ...A.slice(0, 4).reverse().map(c => [c, 1])]).map(x => [x[0], x[1]]);
    // ٧٫٨: نزول من آخر درجة في السلّم (الجواب) إلى القرار درجةً درجة — حلّ محلّ جملة المحيّر في درس الطبقات
    case 'nuzul': { const dn = descOf(m); return [[dn[0], 2], ...dn.slice(1, -1).map(c => [c, 1]), [0, 2]]; }
    // ثلاث طبقات من سلّم المقام: القرار، ثم الغمّاز، ثم الجواب (آخر درجة: ١١٠٠ في الصبا)
    case 'tabaqat': { const J = A[A.length - 1]; return [[0, 2], [A[g], 2], [J, 2], [A[g], 1], [0, 2]]; }
    // السلّم الماليزي: قرار، نوا، جواب، جواب الجواب (إن كان في المدى المقيس)، نزول، قرار
    case 'tabaqatMY': { const J = A[A.length - 1], jj = jjOK(m); return [[0, 2], [A[g], 2], [J, 2], ...(jj ? [[J + 1200, 2], [J, 1.5]] : [[A[g], 1.5]]), [0, 2]]; }
    case 'qafla': return m.qafla ? m.qafla.seq.flatMap((ph, i) => [...ph.map((c, k) => [c, k === ph.length - 1 ? 2 : 1]), ...(i < m.qafla.seq.length - 1 ? [[null, 1]] : [])]) : [];
    case 'holds': return [...A.flatMap(c => [[c, 2], [null, 0.6]]), [0, 2]];
    case 'modul': { const [a, b] = modPair(m); const run = x => [...x.asc.map(c => [c, 0.8]), ...descOf(x).slice(1).map(c => [c, 0.8])]; return [...run(a), [null, 1.2], ...run(b), [null, 1.2], [0, 2]]; }
    default: return [];
  }
}
function rangeTopHz() { return S.rangeMax ? S.rangeMax[1] : S.rangeHz ? S.rangeHz[2] : null; }
function jjOK(m) { const top = rangeTopHz(), J = m.asc[m.asc.length - 1]; return !!top && S.qarar * Math.pow(2, (J + 1200) / 1200) <= top; }
const MODP = { bayati: 'saba', rast: 'nahawand', sikah: 'bayati', saba: 'bayati', ajam: 'nahawand', nahawand: 'kurd', hijaz: 'bayati', kurd: 'bayati' };
function modPair(m) { return [m, MQ[MODP[m.id]] || m]; }
function buildTargets(m, kind, spb) {
  let t = 0; const out = [];
  for (const [c, b] of exNotes(m, kind)) { const d = b * spb; if (c != null) out.push({ c, t0: t, t1: t + d }); t += d; }
  return out;
}

/* ================= خط اللحن (٦٫٥): اللوحة الوحيدة — الهدف خطّ بأسهم الصعود والنزول، وصوتك يُرسم عليه مباشرة =================
   الزمن من اليمين إلى اليسار على «شريط» يتّسع لكل كلمة (أو اسم درجة) تحت الخط، والنافذة تتقدّم بنعومة مع مؤشر الآن */
const Chart = {
  cv: null, g: null, W: 0, H: 0, dpr: 1,
  m: null, targets: [], voice: [], now: 0, overview: false, dur: 0,
  lo: -200, hi: 1400, vlo: -150, vhi: 650, tol: 45, hint: '', hideVoice: false, ref: null, ct: null, rmap: null, rnow: 0, live: null,
  init() { this.cv = $('#cv'); this.g = this.cv.getContext('2d'); const ro = new ResizeObserver(() => this.resize()); ro.observe(this.cv); this.ro = ro; this.resize(); },
  resize() { const r = this.cv.getBoundingClientRect(); this.dpr = Math.min(3, window.devicePixelRatio || 1); this.W = r.width; this.H = r.height; this.cv.width = Math.max(1, Math.round(r.width * this.dpr)); this.cv.height = Math.max(1, Math.round(r.height * this.dpr)); this.strip = null; this.draw(); },
  setup(m, targets, ref, ct) {
    this.m = m; this.targets = targets || []; this.ref = ref || null; this.ct = ref ? ct || null : null; this.rmap = null; this.rnow = 0; this.voice = []; this.now = 0; this.overview = false; this.strip = null;
    // مدى طيّ الأوكتاف في التقييم المباشر (كما كان)
    const rc = (ref || []).filter(p => p.c != null).map(p => p.c).sort((a, b) => a - b);
    const cs = [...m.asc, ...(m.desc || []), ...(m.ext || []), ...this.targets.map(t => t.c), ...(rc.length ? [rc[Math.floor(rc.length * 0.02)], rc[Math.floor(rc.length * 0.98)]] : [])];
    this.lo = Math.min(-150, Math.min(...cs) - 120); this.hi = Math.max(1350, Math.max(...cs) + 120);
    // المدى الرأسي للعرض: ما يستعمله الهدف فقط (لا شبكة درجات)
    let a, b; if (this.ct) { a = this.ct.lo; b = this.ct.hi; } else if (this.targets.length) { a = Math.min(...this.targets.map(t => t.c)); b = Math.max(...this.targets.map(t => t.c)); } else { a = 0; b = Math.max(...m.asc); }
    a = Math.min(a, 0); const span = Math.max(450, b - a), mid = (a + b) / 2, pad = Math.max(110, span * 0.12);
    this.vlo = mid - span / 2 - pad; this.vhi = mid + span / 2 + pad;
    ctUI(); this.draw();
  },
  mode() { return this.ct ? 'qari' : this.targets.length ? 'ex' : 'free'; },
  // زمن المحور: زمن القارئ في «قلّد القارئ» (يقف مع «انتظرني»)، وزمن الجلسة فيما عداه
  axisNow() { return this.ct && this.rmap ? this.rnow : this.mapT(this.now); },
  tOfP(p) { return this.ct ? (p.rt != null ? p.rt : p.t) : this.mapT(p.t); },
  // التمارين مع «انتظرني»: تطول الدرجة الحالية في زمن الجلسة، أما على الخط فيقف المؤشر عند آخرها حتى تصيبها
  mapT(t) {
    const tg = this.targets; if (!tg.length || this.ct || tg[0].p0 == null) return t;
    let i = this._mi || 0; if (i >= tg.length || t < tg[i].t0 - 1e-9) i = 0;
    while (i < tg.length && t > tg[i].t1) i++; this._mi = Math.max(0, i - 1);
    if (i >= tg.length) { const l = tg[tg.length - 1]; return l.p1 + (t - l.t1); }
    const n = tg[i]; if (t >= n.t0) return n.p0 + Math.min(t - n.t0, Math.max(0, n.p1 - n.p0 - 0.02));
    return n.p0 - (n.t0 - t);
  },
  css(v) { return getComputedStyle(document.documentElement).getPropertyValue(v).trim(); },
  colors() { const th = document.documentElement.dataset.theme + '|' + (matchMedia && matchMedia('(prefers-color-scheme: dark)').matches); if (!this._c || this._ct !== th) { const probe = n => { this.cv.style.color = `var(${n})`; return getComputedStyle(this.cv).color; }; this._c = { bg: probe('--card'), ink: probe('--ink'), mute: probe('--mute'), rule: probe('--rule'), lap: probe('--lap'), lap2: probe('--lap2'), ver: probe('--ver'), wash: probe('--wash'), near: probe('--near'), good: probe('--good') }; this._ct = th; } return this._c; },
  // ===== الشريط: زمن ← موضع (بكسل) يتّسع لكل كلمة أو اسم درجة، خطّياً فيما بينها =====
  FS() { return this.W < 340 ? 20 : 22; },
  mkStrip(segs, pps, t0) {
    const A = [[t0, 0]]; let lt = t0, lx = 0;
    for (const s of segs) { const a = Math.max(s.a, lt); if (a > lt) { lx += (a - lt) * pps; A.push([a, lx]); } const b = Math.max(s.b, a + 0.01), w = Math.max(s.minW, (b - a) * pps); s.x0 = lx; lx += w; s.x1 = lx; A.push([b, lx]); lt = b; }
    const sx = t => { if (t <= A[0][0]) return A[0][1] - (A[0][0] - t) * pps; for (let i = 1; i < A.length; i++) if (t <= A[i][0]) { const p = A[i - 1], q = A[i]; return p[1] + (q[1] - p[1]) * (t - p[0]) / ((q[0] - p[0]) || 1e-9); } const l = A[A.length - 1]; return l[1] + (t - l[0]) * pps; };
    return { A, sx, segs, pps };
  },
  tw(txt, font) { const k = font + '|' + txt, M = this._tw || (this._tw = new Map()); if (!M.has(k)) { this.g.font = font; M.set(k, this.g.measureText(txt).width); } return M.get(k); },
  fontW() { return `${this.FS()}px Amiri, "Noto Naskh Arabic", serif`; },
  fontD: '600 15px "IBM Plex Sans Arabic", system-ui, sans-serif',
  buildStrip(PWd) {
    const md = this.mode();
    if (md === 'qari') {
      const q = T.qari, key = [this.ct && this.ct.dur, q && q.text, PWd, this.FS(), q && q.wseg ? q.wseg.length : 0, q && q.shift, q && q.ctx ? 1 : 0].join('|');
      if (this.strip && this.strip.key === key && this.strip.ct === this.ct) return this.strip;
      const ct = this.ct, words = CT.wordsFor(q, ct), f = this.fontW(), gap = this.FS() * 0.45;
      const segs = words.map(w => ({ a: w.a, b: w.b, w: w.w, ex: !!w.exact, i: w.i, a0: w.a0, pre: !!w.pre, minW: this.tw(w.w, f) + gap }));
      const S2 = this.mkStrip(segs, Math.max(44, PWd / 6), Math.min(0, ct.t0, words.length ? words[0].a : 0) - 0.3); S2.key = key; S2.ct = ct; S2.t0 = Math.min(ct.t0, words.length ? words[0].a : ct.t0); S2.t1 = Math.max(ct.dur, words.length ? words[words.length - 1].b : 0); S2.font = f; S2.exact = !!(q && q.exact);
      const anchors = S2.A.map(a => a[0]);
      S2.runs = ct.runs.map(r => ({ x0: S2.sx(r.t0), x1: S2.sx(r.t1), P: CT.slice(r, r.t0, r.t1, anchors).map(p => [S2.sx(p.t), p.c]) }));
      S2.moves = ct.moves.map(m => { const c = CT.at(ct, m.at); if (c == null) return null; const t1 = Math.max(m.a.t, m.at - 0.1), t2 = Math.min(m.b.t, m.at + 0.1); return { dir: m.dir > 0 ? 'up' : 'down', x: S2.sx(m.at), c, x1: S2.sx(t1), c1: CT.at(ct, t1) ?? c, x2: S2.sx(t2), c2: CT.at(ct, t2) ?? c }; }).filter(Boolean);
      S2.orns = ct.orns.map(o => ({ x0: S2.sx(o.t0), x1: S2.sx(o.t1), c: Math.max(CT.at(ct, o.t0) ?? -1e9, CT.at(ct, o.t1) ?? -1e9) })).filter(o => o.c > -1e8 && o.x1 - o.x0 >= 8);
      S2.peak = { x: S2.sx(ct.peak.t), c: ct.peak.c };
      S2.labels = segs.map((s, k) => ({ w: s.w, a: s.a, b: s.b, x: (s.x0 + s.x1) / 2, x0: s.x0, x1: s.x1, ex: s.ex, i: s.i ?? k, a0: s.a0 ?? s.a, pre: s.pre }));
      S2.degs = [...new Set(ct.runs.flatMap(r => r.pts.map(p => nearestDeg(this.m, p.c))))];
      return (this.strip = S2);
    }
    if (md === 'ex') { // يُبنى كل إطار: مع «انتظرني» تطول الدرجة الحالية وتتأخر ما بعدها
      const tg = this.targets, f = this.fontD;
      const segs = tg.map(n => ({ a: n.p0 ?? n.t0, b: n.p1 ?? n.t1, w: degName(this.m, n.c) || westName(this.m.tonicAbs + n.c), minW: 0, n }));
      segs.forEach(s => { s.minW = this.tw(s.w, f) + 12; });
      const ov = this.overview && this.dur > 0, pps = ov ? PWd / Math.max(1, this.dur) : Math.max(40, PWd / 7);
      if (ov) segs.forEach(s => { s.minW = 0; });
      const S2 = this.mkStrip(segs, pps, ov ? 0 : Math.min(0, tg[0].t0) - 0.6); S2.t0 = tg[0].p0 ?? tg[0].t0; S2.t1 = tg[tg.length - 1].p1 ?? tg[tg.length - 1].t1; S2.font = f;
      S2.labels = segs.map(s => ({ w: s.w, a: s.a, b: s.b, x: (s.x0 + s.x1) / 2, x0: s.x0, x1: s.x1, n: s.n, fit: s.x1 - s.x0 >= this.tw(s.w, f) + 4 }));
      S2.degs = [...new Set(tg.map(n => n.c))]; S2.ov = ov;
      return S2;
    }
    const ov = this.overview && this.dur > 0, S2 = this.mkStrip([], ov ? PWd / Math.max(1, this.dur) : Math.max(40, PWd / 7), 0); S2.t0 = 0; S2.t1 = ov ? this.dur : null; S2.labels = []; S2.degs = []; S2.ov = ov; return S2;
  },
  // الخطّ الأفقي: موضع الشاشة لموضع الشريط
  geom() {
    const side = !!S.sideDeg, gut = side ? 50 : 0, L = 8, R = this.W - 8 - gut, PWd = R - L;
    const st = this.buildStrip(PWd), md = this.mode(), hasLab = st.labels && st.labels.length;
    const band = md === 'qari' ? (hasLab ? Math.round(this.FS() * 1.75) : 6) : md === 'ex' ? 30 : 6, top = 30, bot = this.H - band - 8;
    const an = this.axisNow(), sxN = st.sx(an), sxS = st.sx(st.t0 ?? 0);
    let v;
    if (st.ov) v = st.sx(0) + PWd; // عرض كامل: من الصفر عند اليمين
    else if (st.t1 == null) v = Math.max(sxS - 10, sxN - 0.72 * PWd) + PWd; // حرّ: لا هدف، فالماضي فقط
    else { const sxE = st.sx(st.t1); v = clamp(sxN - 0.3 * PWd, sxS - 14, Math.max(sxS - 14, sxE + 14 - PWd)) + PWd; }
    // v: موضع الشريط عند الحافة اليسرى؛ x = L + (v - sx)
    const X = sx => L + (v - sx), Y = c => top + (this.vhi - clamp(c, this.vlo, this.vhi)) / (this.vhi - this.vlo) * (bot - top);
    return { st, L, R, PWd, gut, side, top, bot, band, X, Y, an, nowX: X(sxN), md };
  },
  nowX() { return this.geom().nowX; },
  arrow(g, x, y, ux, uy, L, W) { const H = CT.head(x, y, ux, uy, L, W); g.beginPath(); g.moveTo(H[0][0], H[0][1]); g.lineTo(H[1][0], H[1][1]); g.lineTo(H[2][0], H[2][1]); g.closePath(); g.fill(); g.stroke(); return H; },
  vcol(p, C) { if (p.d == null) return p.ok ? C.good : p.ok === false ? C.ver : C.mute; const a = Math.abs(p.d); return p.ok ? C.good : a <= 2 * (this.tol || 35) ? C.near : C.ver; },
  // مقاطع خط الصوت (تنقطع في صمت أطول من ١٥٠ م ث) بعد تنعيم خفيف للعرض؛ الزمن زمن المحور
  userRuns(voice, tMax = Infinity, keep) {
    const out = []; let cur = null, lt = -9, lst = -9;
    for (const p of voice) {
      if (p.t > tMax) break; if (p.c == null) continue; const t = this.tOfP(p);
      if (cur && p.t - lst <= CT.UGAP && t - lt < 0.002) { lst = p.t; continue; } // «انتظرني»: القارئ واقف، فلا تتكدّس النقاط في موضع واحد
      if (keep && !keep(t)) { cur = null; lt = -9; continue; }
      if (!cur || p.t - lst > CT.UGAP) { cur = []; out.push(cur); } cur.push({ t, c: p.c, p }); lt = t; lst = p.t;
    }
    return out.map(r => r.map((q, i) => { let s = 0, n = 0; for (let j = Math.max(0, i - 3); j <= Math.min(r.length - 1, i + 3); j++) { s += r[j].c; n++; } return { t: q.t, c: s / n, p: q.p }; }));
  },
  drawTarget(g, C, G) {
    const { st, X, Y, L, R, md } = G, vis = [], lw = 3, tolPx = Math.abs(Y(0) - Y(this.tol || 35)), halo = clamp(tolPx * 2, 8, 22);
    const inV = (a, b) => Math.max(a, b) >= L - 30 && Math.min(a, b) <= R + 30;
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    const stroke = (path, w, col, a, dash) => { g.strokeStyle = col; g.lineWidth = w; g.globalAlpha = a; g.setLineDash(dash || []); g.beginPath(); path(); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; };
    let peak = null; const arrows = [], occ = []; this.wordVis = [];
    if (md === 'qari') {
      // ٦٫٦: كلوح المعلّم: لكل كلمة ضربتها (صعودها ونزولها)، بفاصل دقيق عند حدود الكلمات، والخط متصل خفيفاً تحتها
      const labs = st.labels || [], an = G.an, playing = !!T.sess && !this.overview, RP = [];
      for (const r of st.runs) { const xa = X(r.x0), xb = X(r.x1); if (!inV(xa, xb)) continue; const P = r.P.map(p => [X(p[0]), Y(p[1])]); RP.push({ P, xa, xb }); stroke(() => CT.curve(g, P), halo, C.lap2, 0.7); stroke(() => CT.curve(g, P), labs.length ? 1.6 : lw, C.lap, labs.length ? 0.5 : 1); }
      for (const l of labs) {
        const xa = X(l.x1), xb = X(l.x0); if (!inV(xa, xb)) continue; const cur = playing && an >= l.a && an < l.b, ca = xa + 2.5, cb = xb - 2.5; this.wordVis.push({ w: l.w, xa, xb, cur });
        if (cb - ca < 2) continue; g.save(); g.beginPath(); g.rect(ca, 0, cb - ca, this.H); g.clip();
        for (const r of RP) if (Math.max(r.xa, r.xb) >= ca && Math.min(r.xa, r.xb) <= cb) stroke(() => CT.curve(g, r.P), cur ? lw + 1.6 : lw, C.lap, 1);
        g.restore();
      }
      // فاصل رفيع بين الكلمات في سطرها
      const yT = this.H - this.FS() * 1.5, yB = this.H - this.FS() * 0.35;
      g.strokeStyle = C.rule; g.lineWidth = 1; g.globalAlpha = 1;
      for (let i = 0; i + 1 < labs.length; i++) { const x = Math.round((X(labs[i].x1) + X(labs[i + 1].x0)) / 2) + 0.5; if (x < L || x > R) continue; g.beginPath(); g.moveTo(x, yT); g.lineTo(x, yB); g.stroke(); }
      for (const o of st.orns) { const xa = X(o.x0), xb = X(o.x1); if (!inV(xa, xb)) continue; const yy = Y(o.c) - 12, n = Math.max(2, Math.round(Math.abs(xa - xb) / 7)); occ.push([Math.min(xa, xb), yy - 6, Math.max(xa, xb), yy + 6]); stroke(() => { g.moveTo(xa, yy); for (let k = 1; k <= n; k++) g.quadraticCurveTo(xa + (xb - xa) * (k - 0.5) / n, yy + (k % 2 ? -4 : 4), xa + (xb - xa) * k / n, yy); }, 1.8, C.lap, 1); }
      for (const m of st.moves) { const x0 = X(m.x); if (x0 < L - 10 || x0 > R + 10) continue; arrows.push({ dir: m.dir, x: x0, y: Y(m.c), dx: X(m.x2) - X(m.x1), dy: Y(m.c2) - Y(m.c1) }); }
      peak = { x: X(st.peak.x), y: Y(st.peak.c) };
    } else if (md === 'ex') {
      const labs = st.labels, act = this.activeT();
      // مقاطع متصلة: درجة مسطّحة، وانتقال ناعم قصير إلى التالية
      let path = [], groups = [path];
      labs.forEach((l, i) => {
        const xR = X(l.x0), xL = X(l.x1), j = Math.min(7, (xR - xL) * 0.2), y = Y(l.n.c);
        l.xR = xR - j; l.xL = xL + j; l.y = y;
        const nx = labs[i + 1];
        if (path.length && path.gap) { groups.push(path = []); }
        path.push(l);
        if (nx && nx.a - l.b > 0.05) path.gap = true;
      });
      const draw = (w, col, a) => { for (const grp of groups) { if (!grp.length) continue; const first = grp[0], last = grp[grp.length - 1]; if (!inV(first.xR, last.xL)) continue;
        stroke(() => { g.moveTo(first.xR, first.y); grp.forEach((l, k) => { g.lineTo(l.xL, l.y); const nx = grp[k + 1]; if (nx) { const xm = (l.xL + nx.xR) / 2; g.bezierCurveTo(xm, l.y, xm, nx.y, nx.xR, nx.y); } }); }, w, col, a); } };
      draw(halo, C.lap2, 0.7); draw(lw, C.lap, 1);
      // الدرجة الحالية أعرض
      if (act) { const l = labs.find(x => x.n === act); if (l) stroke(() => { g.moveTo(l.xR, l.y); g.lineTo(l.xL, l.y); }, 6, C.lap, 1); }
      // أسهم الانتقال، ووصلة منقّطة عبر الوقفة القصيرة
      labs.forEach((l, i) => { const nx = labs[i + 1]; if (!nx || Math.abs(nx.n.c - l.n.c) < 20) return; const rest = nx.a - l.b > 0.05; if (rest && nx.a - l.b > 1.6) return;
        if (rest) stroke(() => { const xm = (l.xL + nx.xR) / 2; g.moveTo(l.xL, l.y); g.bezierCurveTo(xm, l.y, xm, nx.y, nx.xR, nx.y); }, 1.6, C.lap, 0.55, [3, 4]);
        const xm = (l.xL + nx.xR) / 2; if (xm < L - 10 || xm > R + 10) return; if (st.ov && Math.min(l.xR - l.xL, nx.xR - nx.xL) < 18) return; arrows.push({ dir: nx.n.c > l.n.c ? 'up' : 'down', x: xm, y: (l.y + nx.y) / 2, dx: nx.xR - l.xL, dy: nx.y - l.y, rest, i }); });
      // الدرجة المميِّزة: عقدة أكبر قليلاً، وأعلى نغمة: نقطة حمراء
      let pk = null; for (const l of labs) if (!pk || l.n.c > pk.n.c + 1) pk = l;
      for (const l of labs) { const x = (l.xR + l.xL) / 2; if (x < L - 6 || x > R + 6 || l === pk || (st.ov && l.xR - l.xL < 14)) continue; if (tolFor(this.m, l.n.c).alts.length) { g.fillStyle = C.bg; g.strokeStyle = C.lap; g.lineWidth = 2.2; g.beginPath(); g.arc(x, l.y, 4.8, 0, 7); g.fill(); g.stroke(); } }
      if (pk) peak = { x: (pk.xR + pk.xL) / 2, y: pk.y };
      // نسبة الإصابة بعد التقييم
      g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = '600 12px "IBM Plex Sans Arabic",sans-serif';
      for (const l of labs) { const n = l.n; if (n.hit == null || !(this.overview || !T.sess || this.now > n.t1)) continue; const x = (l.xR + l.xL) / 2; if (x < L || x > R || l.xR - l.xL < 28) continue; g.fillStyle = n.hit >= 0.6 ? C.good : C.ver; g.fillText(AR_DIG(Math.round(n.hit * 100)) + '٪', x, l.y - 13); occ.push([x - 18, l.y - 26, x + 18, l.y - 10]); }
    }
    g.fillStyle = C.lap; g.strokeStyle = C.lap; g.lineWidth = 1.2;
    for (const a of arrows) { const [ux, uy] = CT.dirv(a.dx || -1, a.dy, a.dir === 'up'), H = this.arrow(g, a.x + ux * 6, a.y + uy * 6, ux, uy, 13, 6.5); vis.push({ dir: a.dir, i: a.i, x: a.x, y: a.y, tipY: H[0][1], baseY: (H[1][1] + H[2][1]) / 2, tipX: H[0][0], baseX: (H[1][0] + H[2][0]) / 2 }); const xs = H.map(h => h[0]), ys = H.map(h => h[1]); occ.push([Math.min(...xs) - 2, Math.min(...ys) - 2, Math.max(...xs) + 2, Math.max(...ys) + 2]); }
    this.peakLab = null;
    if (peak && peak.x >= L - 6 && peak.x <= R + 6) { g.fillStyle = C.ver; g.strokeStyle = C.bg; g.lineWidth = 2; g.beginPath(); g.arc(peak.x, peak.y, 5.2, 0, 7); g.fill(); g.stroke(); this.peakVis = peak; this.peakLab = this.peakLabel(g, C, G, peak, occ); } else this.peakVis = null;
    g.restore(); this.ghostVis = vis;
  },
  // ٦٫٦: «أعلى نغمة» مكتوبة قرب النقطة الحمراء، في أول موضع لا يغطّي سهماً ولا تحلية ولا نسبة ولا سطر الكلمات
  peakLabel(g, C, G, pk, occ) {
    const txt = 'أعلى نغمة', font = '600 11px "IBM Plex Sans Arabic",sans-serif', tw = this.tw(txt, font), th = 12, { L, R, bot } = G;
    const boxes = occ.slice(); if (this.live && T.sess) boxes.push([this.W - 140, 0, this.W, 22]);
    const ov = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
    const cx = x => clamp(x, L + 1, R - tw - 1), cand = [[cx(pk.x - tw / 2), pk.y - 9 - th], [pk.x + 9, pk.y - 8 - th], [pk.x - 9 - tw, pk.y - 8 - th], [cx(pk.x - tw / 2), pk.y + 9], [cx(pk.x - tw / 2), pk.y - 22 - th]];
    let pick = null; for (const [x, y] of cand) { const b = [x, y, x + tw, y + th]; if (x < L || x + tw > R || y < 2 || y + th > bot + 4) continue; if (boxes.some(o => ov(o, b)) || ov(b, [pk.x - 6, pk.y - 6, pk.x + 6, pk.y + 6])) continue; pick = b; break; }
    if (!pick) return null;
    g.save(); g.font = font; g.textAlign = 'left'; g.textBaseline = 'top'; try { g.direction = 'rtl'; g.textAlign = 'right'; } catch (e) { }
    const xt = g.textAlign === 'right' ? pick[2] : pick[0]; g.lineJoin = 'round'; g.strokeStyle = C.bg; g.lineWidth = 3.5; g.strokeText(txt, xt, pick[1]); g.fillStyle = C.ver; g.fillText(txt, xt, pick[1]); g.restore();
    return { x0: pick[0], y0: pick[1], x1: pick[2], y1: pick[3], occ: boxes };
  },
  activeT() { if (this.mode() !== 'ex' || !T.sess || this.overview) return null; const s = T.sess; if (s.follow && s.mode === 'live') return s.targets[s.cur] && this.now >= s.targets[s.cur].t0 ? s.targets[s.cur] : null; return this.targets.find(n => this.now >= n.t0 && this.now <= n.t1) || null; },
  drawLabels(g, C, G) {
    const { st, X, L, R, md, an } = G, out = []; if (!st.labels || !st.labels.length) { this.labelVis = out; return; }
    if (st.ov && !st.labels.every(l => l.fit)) { this.labelVis = out; return; } // عرض كامل مزدحم: بلا أسماء خير من اسم واحد
    const playing = !!T.sess && !this.overview, y = this.H - (md === 'qari' ? Math.round(this.FS() * 0.6) : 10);
    g.save(); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; try { g.direction = 'rtl'; } catch (e) { }
    for (const l of st.labels) { const x = X(l.x); if (x < L - 60 || x > R + 60) continue; if (st.ov && !l.fit) continue; const cur = playing && an >= l.a && an < l.b;
      g.font = md === 'qari' ? (cur ? '700 ' : '') + st.font : st.font; const tw = g.measureText(l.w).width || 1, fr = (Math.min(this.W - 2, x + tw / 2) - Math.max(2, x - tw / 2)) / tw, fa = clamp((fr - 0.55) / 0.4, 0, 1); if (!fa) continue; // الكلمة عند حافة اللوحة تظهر تدريجياً لا مقطوعة
      if (l.pre) { g.fillStyle = cur ? C.lap : C.mute; g.globalAlpha = fa * 0.7; g.fillText(l.w, x, y); out.push({ w: l.w, x, y, cur, pre: true }); continue; } // ٨٫٤: ما يعيده القارئ من آية سابقة: باهت، بلا ألوان تجويد ولا إخفاء
      const mi = l.i ?? st.labels.indexOf(l); if (md === 'qari' && S.memo && !(playing && an >= (l.a0 ?? l.a)) && !(S.memo === 2 && mi % 2 === 0)) { if (S.memo === 1) { const h = memoHead(l.w); g.textAlign = 'right'; g.fillStyle = C.ink; g.globalAlpha = fa * 0.8; g.fillText(h, x + tw / 2, y); g.textAlign = 'center'; continue; } g.globalAlpha = fa * 0.5; g.strokeStyle = C.mute; g.lineWidth = 2; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - tw / 2 + 3, y - 4); g.lineTo(x + tw / 2 - 3, y - 4); g.stroke(); continue; } // ٧٫٠ وضع الحفظ: خط مكان الكلمة حتى ينطقها القارئ
      g.fillStyle = cur ? C.lap : C.ink; g.globalAlpha = fa * (md === 'ex' && playing && an > l.b ? 0.55 : 1); g.fillText(l.w, x, y); if (md === 'qari') TJ.paint(g, l.w, mi, x, y, tw, this.FS()); out.push({ w: l.w, x, y, cur }); }
    g.restore(); this.labelVis = out;
  },
  drawSide(g, C, G) {
    const { st, Y, R, top, bot } = G; if (!G.side) return; const degs = (st.degs || []).slice().sort((a, b) => b - a); let lastY = -99;
    g.save(); g.strokeStyle = C.rule; g.lineWidth = 1; g.beginPath(); g.moveTo(R + 6.5, top - 8); g.lineTo(R + 6.5, bot + 4); g.stroke();
    g.textAlign = 'right'; g.textBaseline = 'middle'; g.font = '500 12px "IBM Plex Sans Arabic",sans-serif';
    for (const c of degs) { const y = Y(c); if (Math.abs(y - lastY) < 13) continue; lastY = y; g.strokeStyle = C.mute; g.beginPath(); g.moveTo(R + 3, y); g.lineTo(R + 10, y); g.stroke(); g.fillStyle = c === 0 ? C.lap : C.mute; g.fillText(degName(this.m, c) || westName(this.m.tonicAbs + c), this.W - 4, y); }
    g.restore();
  },
  drawVoice(g, C, G) {
    const { X, Y, st, L, R } = G, sx = st.sx, runs = this.userRuns(this.voice, this.overview || !T.sess ? Infinity : this.now, t => { const x = X(sx(t)); return x >= L - 8 && x <= R + 8; }); let lastP = null; const arr = [];
    g.save(); g.lineWidth = 2.4; g.lineCap = 'round'; g.lineJoin = 'round';
    for (const r of runs) {
      let col = null, pts = [];
      const flush = () => { if (pts.length > 1) { g.strokeStyle = col; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.stroke(); } };
      for (const q of r) { const k = this.vcol(q.p, C), xy = [X(sx(q.t)), Y(q.c)]; if (k !== col) { flush(); const last = pts[pts.length - 1]; pts = last ? [last] : []; col = k; } pts.push(xy); }
      flush(); if (r.length === 1) { g.fillStyle = col; g.beginPath(); g.arc(X(sx(r[0].t)), Y(r[0].c), 1.6, 0, 7); g.fill(); }
      lastP = r[r.length - 1].p;
      // أسهم اتجاه صوتك (صغيرة): الحركة تُحسب بعد أن يبتعد صوتك ٨٠ سنتاً عن آخر قمة أو قاع
      for (const m of CT.turns(r, 80)) {
        if (m.b.t - m.a.t < 0.08) continue; const q = CT.steep(r, m), i = r.indexOf(q), q1 = r[Math.max(0, i - 5)], q2 = r[Math.min(r.length - 1, i + 5)], x0 = X(sx(q.t)), y0 = Y(q.c);
        const [ux, uy] = CT.dirv(X(sx(q2.t)) - X(sx(q1.t)) || -1, Y(q2.c) - Y(q1.c), m.dir > 0);
        g.fillStyle = g.strokeStyle = this.vcol(q.p, C); g.lineWidth = 1; this.arrow(g, x0 + ux * 4, y0 + uy * 4, ux, uy, 8, 4); g.lineWidth = 2.4; arr.push({ dir: m.dir > 0 ? 'up' : 'down', x: x0, y: y0 });
      }
    }
    g.restore(); this.voiceVis = { runs: runs.length, arrows: arr }; return lastP;
  },
  draw() {
    const g = this.g; if (!g || !this.W) return; const C = this.colors(), m = this.m, t0p = performance.now();
    if (T.sess) { const dt = t0p - (this._lf || 0); if (dt > 4 && dt < 200) this.fps = this.fps ? this.fps * 0.95 + 50 / dt : 1000 / dt; } this._lf = t0p;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.clearRect(0, 0, this.W, this.H);
    if (!m) return;
    const G = this.geom(), { X, Y, L, R, top, bot } = G; this.G = G;
    // سطر القرار الخفيف المتقطع وحده (لا شبكة درجات)
    const yq = Math.round(Y(0)) + 0.5; g.save(); g.strokeStyle = C.mute; g.globalAlpha = 0.45; g.lineWidth = 1.2; g.setLineDash([3, 5]); g.beginPath(); g.moveTo(L, yq); g.lineTo(R, yq); g.stroke(); g.setLineDash([]);
    g.restore();
    this.drawSide(g, C, G);
    if (G.md !== 'free') this.drawTarget(g, C, G); else { this.ghostVis = []; this.peakVis = null; }
    if (!G.side) { g.save(); g.font = '500 11px "IBM Plex Sans Arabic",sans-serif'; g.textAlign = 'left'; g.textBaseline = 'bottom'; g.lineJoin = 'round'; g.strokeStyle = C.bg; g.lineWidth = 4; g.strokeText('القرار', L + 2, yq - 3); g.fillStyle = C.mute; g.fillText('القرار', L + 2, yq - 3); g.restore(); }
    this.drawLabels(g, C, G);
    const lastP = this.hideVoice ? null : this.drawVoice(g, C, G);
    if (this.hideVoice) this.voiceVis = { runs: 0, arrows: [] };
    // مؤشر الآن: خط رأسي، ودائرة على الهدف، ونقطة صوتك
    const playing = !!T.sess && !this.overview, an = G.an; this.curVis = null;
    if (playing && an >= -0.05 && G.nowX >= L - 2 && G.nowX <= R + 2) {
      const nx = G.nowX; g.save(); g.strokeStyle = C.ink; g.globalAlpha = 0.4; g.lineWidth = 1.6; g.lineCap = 'round'; g.beginPath(); g.moveTo(nx, top - 18); g.lineTo(nx, bot + 6); g.stroke(); g.globalAlpha = 1;
      const act = this.activeT(), tc = G.md === 'qari' ? CT.at(this.ct, an) : act ? act.c : null;
      if (tc != null) { g.fillStyle = C.bg; g.strokeStyle = C.ink; g.lineWidth = 2.4; g.beginPath(); g.arc(nx, Y(tc), 5.8, 0, 7); g.fill(); g.stroke(); }
      if (lastP && this.now - lastP.t < 0.18) { const y = Y(lastP.c), col = this.vcol(lastP, C); g.fillStyle = col; g.globalAlpha = 0.2; g.beginPath(); g.arc(nx, y, 10, 0, 7); g.fill(); g.globalAlpha = 1; g.beginPath(); g.arc(nx, y, 4.6, 0, 7); g.fill(); }
      g.restore(); this.curVis = { t: an, x: nx };
      if (IS_LOCAL) T.ctCursor = { t: an, x: nx };
    }
    // نسبة الإصابة الحية ومستوى الميكروفون (أعلى اليمين، صغيرة)
    if (this.live && playing) {
      const Lv = this.live; g.save(); g.textAlign = 'right'; g.textBaseline = 'top';
      // مستوى الميكروفون: أربعة أعمدة صغيرة كإشارة الجوال
      const lv = clamp((20 * Math.log10(Lv.level + 1e-6) + 60) / 50, 0, 1), bx = this.W - 8 - 4 * 5;
      for (let k = 0; k < 4; k++) { const h = 4 + k * 3; g.fillStyle = lv > (k + 0.5) / 4.5 ? C.ink : C.rule; g.globalAlpha = lv > (k + 0.5) / 4.5 ? 0.7 : 1; g.fillRect(bx + k * 5, 18 - h, 3, h); } g.globalAlpha = 1;
      if (Lv.n > 10 && !this.hideVoice) { g.fillStyle = C.mute; g.font = '600 13px "IBM Plex Sans Arabic",sans-serif'; g.fillText('إصابتك ' + AR_DIG(Math.round(Lv.ok / Lv.n * 100)) + '٪', bx - 8, 4); }
      g.restore();
    }
    const ms = performance.now() - t0p; this.ms = this.ms == null ? ms : this.ms * 0.95 + ms * 0.05;
  }
};
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ================= خط اللحن (٦٫٤): لحن القارئ مبسّطاً بأسهم الصعود والنزول، كلوح المعلّم ================= */
// ٦٫٧: دوال اللحن الصِّرفة في contour.js؛ هنا ما يتعلّق بالواجهة فقط
Object.assign(CT, {
  hint() { const ap = document.querySelector('#ctCard [data-approx]'); if (!ap) return; const q = Chart.mode() === 'qari', ex = q && T.qari && T.qari.exact; ap.hidden = !q; ap.textContent = ex ? ' · المحاذاة دقيقة' + (T.qari.rep ? ' · القارئ يعيد هنا بعض ما سبق' : '') : q && T.qari && T.qari.segBad ? ' · المحاذاة تقريبية (توقيتات المصدر لا توافق صوت القارئ في هذه الآية)' : ' · المحاذاة تقريبية'; ap.dataset.segbad = q && T.qari && T.qari.segBad ? '1' : '0'; ap.dataset.exact = ex ? '1' : '0'; },
  // رأس سهم: الرأس عند (x,y) باتجاه (ux,uy)
  head(x, y, ux, uy, L = 11, W = 5.5) { const bx = x - ux * L, by = y - uy * L, px = -uy * W, py = ux * W; return [[x, y], [bx + px, by + py], [bx - px, by - py]]; },
  // اتجاه السهم على الشاشة: من الوتر، بزاوية بين ٣٥° و٧٠° ليُقرأ الصعود والنزول بوضوح
  dirv(dx, dy, up) { const th = clamp(Math.atan2(Math.abs(dy), Math.abs(dx) || 1e-6), 0.61, 1.22); return [(dx > 0 ? 1 : -1) * Math.cos(th), (up ? -1 : 1) * Math.sin(th)]; },
  // منحنى ناعم يمرّ بالنقاط (Catmull–Rom)
  pathD(P) {
    if (!P.length) return ''; const f = v => Math.round(v * 10) / 10; let d = `M${f(P[0][0])} ${f(P[0][1])}`;
    for (let i = 1; i < P.length; i++) { const p0 = P[Math.max(0, i - 2)], p1 = P[i - 1], p2 = P[i], p3 = P[Math.min(P.length - 1, i + 1)];
      d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`; }
    return d;
  },
  curve(g, P) { if (!P.length) return; g.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) { const p0 = P[Math.max(0, i - 2)], p1 = P[i - 1], p2 = P[i], p3 = P[Math.min(P.length - 1, i + 1)]; g.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]); } },
  // نقاط الخط في المجال [ta,tb] مع نقاط إضافية عند أزمنة الربط (حدود الكلمات)
  slice(run, ta, tb, extra) {
    const P = run.pts, ts = new Set(); if (run.t1 < ta || run.t0 > tb) return [];
    for (const p of P) if (p.t >= ta && p.t <= tb) ts.add(p.t);
    ts.add(Math.max(ta, run.t0)); ts.add(Math.min(tb, run.t1)); for (const e of extra || []) if (e > Math.max(ta, run.t0) && e < Math.min(tb, run.t1)) ts.add(e);
    return [...ts].sort((a, b) => a - b).map(t => ({ t, c: CT.at({ runs: [run] }, t) }));
  },
  // ===== بطاقة خط اللحن (٦٫٥: هي اللوحة الوحيدة، ترسمها Chart على اللوحة) =====
  state(txt, warn) { const s = $('#ctState'); if (s) s.textContent = txt || ''; const b = $('#ctMsg'); if (b && warn != null) { b.innerHTML = warn ? `<p data-cterr>${esc(warn)}</p>` : ''; b.hidden = !warn; } const c = $('#ctCard'); if (c) c.classList.toggle('err', !!warn); },
  measure(words, px) { const cv = CT._cv || (CT._cv = document.createElement('canvas')), g = cv.getContext('2d'); g.font = `${px}px Amiri, "Noto Naskh Arabic", serif`; return words.map(w => g.measureText(w.w).width); },
  render() {
    const q = T.qari, ct = q && q.ct; if (!ct) return;
    const words = q.text ? CT.words(q.text) : [];
    Chart.strip = null; Chart.draw(); CT.hint(); $('#ayahText').hidden = !!words.length; CT.state(words.length ? 'المس لتسمع القارئ' : 'المس لتسمع القارئ (نص الآية لم يُحمَّل)');
    if (IS_LOCAL) T.ctLayout = { words: (Chart.strip && Chart.strip.labels) || [] };
  },
  // المؤشر ترسمه اللوحة نفسها؛ هنا تُعلَّم البطاقة أثناء التشغيل فقط
  cursor(t) { const card = $('#ctCard'); if (card) card.classList.toggle('play', t != null); }
});
// ٦٫٥: عنوان البطاقة ومفتاحها بحسب الوضع (قلّد القارئ / تمارين المقام)
function ctUI() {
  { const ca = $('#ctAuth'); if (ca) { const k = T.src !== 'qari' ? T.kind : ''; ca.hidden = !(k === 'sayr' || k === 'qafla'); ca.textContent = k === 'sayr' ? 'تنبيه: هذه جملة تدريبية من تأليف الأداة. درجاتها من المقام، لكن ترتيبها وأزمنتها ليست منقولة عن قارئ ولا عن شيخ.' : k === 'qafla' ? 'تنبيه: هذه القفلة مأخوذة من الموسيقى لا من نصّ في التلاوة، والقارئ قد يقفل بغيرها.' : ''; } } // ٧٫٩: تنبيه ظاهر فوق الرسم على ما هو مؤلَّف
  { const cm = $('#ctMaqam'); if (cm && T.src !== 'qari') cm.hidden = true; }
  const md = Chart.mode(), q = md === 'qari', card = $('#ctCard'), leg = $('#ctLeg'); if (!card || !leg) return;
  card.classList.toggle('q', T.src === 'qari'); CT.hint();
  const key = md + '|' + (T.src === 'qari'); if (leg.dataset.k === key) return; leg.dataset.k = key;
  const up = '<span><svg viewBox="0 0 12 12"><path d="M2 10 10 2M10 2H5M10 2v5"/></svg>صعود</span>', dn = '<span><svg viewBox="0 0 12 12"><path d="M2 2l8 8M10 10H5M10 10V5"/></svg>نزول</span>';
  const orn = '<span><svg viewBox="0 0 16 12"><path d="M1 6q2-5 4 0t4 0 4 0 2-2"/></svg>تحلية</span>', pk = '<span><i class="pk"></i>أعلى نغمة</span>', dist = '<span><i class="ds"></i>درجة مميِّزة</span>';
  const you = '<span>صوتك: <b style="color:var(--good)">مصيب</b>·<b style="color:var(--near)">قريب</b>·<b style="color:var(--ver)">بعيد</b></span>';
  leg.innerHTML = q ? up + dn + orn + pk + you : md === 'ex' ? up + dn + pk + dist + you : you;
  if (!q && T.src !== 'qari') CT.state(md === 'ex' ? 'المس لتسمع التمرين' : '');
}
// يُحفظ تحليل الطبقة لكل قارئ وآية (في الذاكرة وفي IndexedDB) فلا يُعاد
// ٦٫٧: الإصدار ٢ يحفظ المستوى النسبي وعدد تصحيحات الأوكتاف (ومفتاحه tr2: فلا يُستعمل تحليل ٦٫٦ القديم)
const trPack = (tr, sr) => ({ v: 2, sr, t: Float32Array.from(tr, p => p.t), f: Float32Array.from(tr, p => p.f || 0), r: Float32Array.from(tr, p => p.r || 0), e: Float32Array.from(tr, p => p.e || 0), oct: tr.octFixed || 0 });
const trUnpack = o => { if (!(o && o.v === 2 && o.t && o.t.length)) return null; const tr = Array.from(o.t, (t, i) => ({ t, f: o.f[i] || null, r: o.r[i] || null, e: o.e[i] })); tr.octFixed = o.oct || 0; return tr; };

/* ================= التقييم ================= */
const cOf = (hz, ref) => 1200 * Math.log2(hz / ref);
function foldNear(c, ref) { while (c - ref > 600) c -= 1200; while (ref - c > 600) c += 1200; return c; }
/* السماحية بحسب الدرجة (أ٣): الدرجة المميِّزة (لها بديل على ٥٠ سنتاً أو أقل في مقام آخر) سماحيتها min(TOL,25) */
const TOL_DIST = 25;
function tolFor(m, c) {
  const r = Math.round(c), dist = (m && m.dist) || {}; let alts = dist[r];
  if (!alts) { let k = ((r % 1200) + 1200) % 1200; if (k === 0 && r !== 0 && dist[1200]) k = 1200; alts = (dist[k] || []).map(a => a + r - k); }
  return { tol: alts.length ? Math.min(TOL[S.tol], TOL_DIST) : TOL[S.tol], alts };
}
// صواب إن وقع ضمن سماحية الهدف وكان أقرب إلى الهدف منه إلى كل بديل
function okAt(m, tgt, v) { const { tol, alts } = tolFor(m, tgt); const d = Math.abs(v - tgt); return d <= tol && alts.every(a => Math.abs(v - a) > d); }
// يُحكم على وسيط نافذة ٣٠٠ م ث لا على إطار واحد
function scoreTargets(targets, voice, m) {
  let tot = 0, hitSum = 0; const per = [];
  for (const n of targets) {
    const a = n.t0 + Math.min(0.22, (n.t1 - n.t0) * 0.3), fr = voice.filter(p => p.c != null && p.t >= a && p.t <= n.t1);
    const devs = fr.map(p => foldNear(p.c, n.c) - n.c); let good = 0;
    for (let j = 0, k = 0; j < fr.length; j++) { while (fr[k].t < fr[j].t - 0.3) k++; if (okAt(m, n.c, n.c + median(devs.slice(k, j + 1)))) good++; }
    const hit = fr.length ? good / Math.max(fr.length, Math.round((n.t1 - a) / 0.02 * 0.5)) : 0;
    n.hit = Math.min(1, hit); n.dev = devs.length ? median(devs) : null; n.okd = n.hit >= 0.5;
    const w = n.t1 - n.t0; tot += w; hitSum += n.hit * w; per.push(n);
  }
  return { score: tot ? hitSum / tot : 0, per };
}
// محاذاة أشرطة المقام على مقاطع التسجيل بالبرمجة الديناميكية
function alignTargets(tg, sg) {
  const n = tg.length, m = sg.length, INF = 1e9; const Dm = []; const B = [];
  for (let i = 0; i <= n; i++) { Dm.push(new Float64Array(m + 1).fill(INF)); B.push(new Int8Array(m + 1)); }
  Dm[0][0] = 0;
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
    const v = Dm[i][j]; if (v >= INF) continue;
    if (i < n && j < m) { const c = Math.min(Math.abs(foldNear(sg[j].c, tg[i].c) - tg[i].c), 400) / 100; if (v + c < Dm[i + 1][j + 1]) { Dm[i + 1][j + 1] = v + c; B[i + 1][j + 1] = 1; } }
    if (j < m && v + 1.1 < Dm[i][j + 1]) { Dm[i][j + 1] = v + 1.1; B[i][j + 1] = 2; } // مقطع زائد
    if (i < n && v + 1.6 < Dm[i + 1][j]) { Dm[i + 1][j] = v + 1.6; B[i + 1][j] = 3; } // نغمة فائتة
  }
  const map = new Array(n).fill(null); let i = n, j = m;
  while (i > 0 || j > 0) { const b = B[i][j]; if (b === 1) { map[i - 1] = j - 1; i--; j--; } else if (b === 2) j--; else if (b === 3) i--; else break; }
  return map;
}
/* ================= تحليلات مقيسة (الصوت والنغم) ================= */
function biquadLP(fc, fs, Q) { const w = 2 * Math.PI * fc / fs, cs = Math.cos(w), al = Math.sin(w) / (2 * Q), a0 = 1 + al; return { b0: (1 - cs) / 2 / a0, b1: (1 - cs) / a0, b2: (1 - cs) / 2 / a0, a1: -2 * cs / a0, a2: (1 - al) / a0 }; }
function biq(x, f) { const y = new Float64Array(x.length); let x1 = x[0], x2 = x[0], y1 = x[0], y2 = x[0]; for (let i = 0; i < x.length; i++) { const v = f.b0 * x[i] + f.b1 * x1 + f.b2 * x2 - f.a1 * y1 - f.a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y; }
function filtfilt(x, fl) { const P = 60, n = x.length; let y = new Float64Array(n + 2 * P); for (let i = 0; i < y.length; i++) y[i] = x[clamp(i - P, 0, n - 1)]; for (let pass = 0; pass < 2; pass++) { for (const f of fl) y = biq(y, f); y.reverse(); } return y.subarray(P, P + n); }
const AN = {
  // تثبيت: فترة ≥ dur ث يبقى فيها الصوت ضمن span سنت (لطرفي المدى والطبقات)
  holds(voice, dur = 0.5, span = 50, gap = 0.07) {
    const v = voice.filter(p => p.c != null), out = []; let i = 0;
    while (i < v.length) {
      let j = i, lo = v[i].c, hi = v[i].c;
      while (j + 1 < v.length && v[j + 1].t - v[j].t <= gap && Math.max(hi, v[j + 1].c) - Math.min(lo, v[j + 1].c) <= span) { j++; lo = Math.min(lo, v[j].c); hi = Math.max(hi, v[j].c); }
      if (v[j].t - v[i].t >= dur) { out.push({ t0: v[i].t, t1: v[j].t, c: median(v.slice(i, j + 1).map(p => p.c)) }); i = j + 1; } else i++;
    }
    return out;
  },
  // الختام (أ٤): وسيط آخر ٥٠٠ م ث مستقرة
  finale(voice) { const sg = segments(voice, 0.25); if (!sg.length) return null; const L = sg[sg.length - 1]; const fr = voice.filter(p => p.c != null && p.t >= Math.max(L.t0, L.t1 - 0.5) && p.t <= L.t1); return fr.length ? median(fr.map(p => p.c)) : L.c; },
  finaleHtml(fc) {
    if (fc == null) return '';
    if (Math.abs(fc) <= 25) return '<p class="small" data-fin="ok">✓ ختام صحيح: على القرار.</p>';
    if (Math.abs(fc - 1200) <= 25) return '<p class="small" data-fin="jawab" style="color:var(--ver)"><b>اختم على القرار لا الجواب.</b> انتهيتَ على الجواب.</p>';
    return `<p class="small" data-fin="off">الختام على ${sgn(fc)} سنت من القرار، لا عليه.</p>`;
  },
  // النشاز (أ٧): نغمة مستقرة ٢٥٠ م ث فأكثر خارج سماحية أقرب درجة
  offEvents(voice, m) {
    const v = voice.filter(p => p.c != null), ev = [], md = []; let run = null;
    const close = () => { if (run && run.t1 - run.t0 >= 0.25) ev.push({ t: run.t0, dur: run.t1 - run.t0, deg: run.deg, dev: median(run.d) }); run = null; };
    for (let j = 0, k = 0, b = 0; j < v.length; j++) {
      while (v[k].t < v[j].t - 0.3) k++; md[j] = median(v.slice(k, j + 1).map(p => p.c));
      while (v[b].t < v[j].t - 0.15) b++; const stable = v[j].t - v[k].t >= 0.2 && Math.abs(md[j] - md[b]) <= 20;
      const deg = nearestDeg(m, md[j]), off = stable && !okAt(m, deg, md[j]);
      if (run && (v[j].t - run.t1 > 0.07 || !off || deg !== run.deg)) close();
      if (off) { if (!run) run = { t0: v[j].t, t1: v[j].t, deg, d: [] }; run.t1 = v[j].t; run.d.push(md[j] - deg); }
    }
    close(); return ev;
  },
  // مقاطع مجهورة من مسار الطبقة (للقارئ): تُسدّ الفجوات الأقصر من gap
  runs(track, gap = 0.06) { const out = []; let r = null; for (const p of track) { if (p.c == null) continue; if (r && p.t - r.t1 <= gap + 0.025) r.t1 = p.t; else { if (r) out.push(r); r = { t0: p.t, t1: p.t }; } } if (r) out.push(r); return out.filter(x => x.t1 - x.t0 >= 0.06); },
  pauses(runs, minGap) { const out = []; for (let i = 1; i < runs.length; i++) if (runs[i].t0 - runs[i - 1].t1 >= minGap) out.push({ t0: runs[i - 1].t1, t1: runs[i].t0 }); return out; },
  // الاتساق (ب٣): الوسيط ومعامل الاختلاف، ويُعلَّم ما يحيد عن الوسيط أكثر من ١٥٪
  consistency(ds) {
    const vals = ds.map(x => x.d), med = median(vals), mean = vals.reduce((a, b) => a + b, 0) / vals.length, sd = Math.sqrt(vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length);
    return { med, cv: mean ? sd / mean : 0, items: ds.map(x => ({ ...x, r: x.d / med, flag: Math.abs(x.d - med) / med > 0.15 })) };
  },
  // الاهتزاز (ب٥): من المسار الخام، مرشح ١٠ هرتز، القمم والقيعان، وتُسقط الدورة الأولى
  vib(track) {
    const pts = (track || []).filter(p => p.c != null); if (pts.length < 20) return null;
    const runs = []; let cur = [pts[0]]; for (let i = 1; i < pts.length; i++) { if (pts[i].t - pts[i - 1].t > 0.07) { runs.push(cur); cur = []; } cur.push(pts[i]); } runs.push(cur);
    const fs = 100, L10 = [biquadLP(10, fs, 0.5412), biquadLP(10, fs, 1.3066)], LT = [biquadLP(1.5, fs, 0.7071)], per = [], ext = []; let sustained = 0;
    for (const r of runs) {
      if (r[r.length - 1].t - r[0].t < 0.8) continue;
      const mdn = median(r.map(p => p.c)), rr = r.filter(p => Math.abs(p.c - mdn) < 600); if (rr.length < 10) continue;
      const t0 = rr[0].t, n = Math.floor((rr[rr.length - 1].t - t0) * fs) + 1, x = new Float64Array(n);
      // إعادة العيّنات إلى ١٠٠ هرتز باستيفاء تكعيبي (Catmull-Rom) كي لا تُقصّ القمم
      for (let i = 0, j = 0; i < n; i++) { const t = t0 + i / fs; while (j < rr.length - 2 && rr[j + 1].t < t) j++; const a = rr[j], b = rr[j + 1] || a, p0 = (rr[j - 1] || a).c, p3 = (rr[j + 2] || b).c, u = b.t > a.t ? clamp((t - a.t) / (b.t - a.t), 0, 1) : 0;
        x[i] = 0.5 * (2 * a.c + (b.c - p0) * u + (2 * p0 - 5 * a.c + 4 * b.c - p3) * u * u + (3 * a.c - p0 - 3 * b.c + p3) * u * u * u); }
      const x10 = filtfilt(x, L10), tr = filtfilt(x10, LT), y = x10.map((v, i) => v - tr[i]);
      for (let a = 0, i = 1; i <= n; i++) {
        if (i < n && Math.abs(tr[i] - tr[i - 1]) * fs < 200) continue;
        if ((i - a) / fs >= 0.8) {
          sustained++; const ex = peakdet(y, a, i, 4).slice(2).map(e => { // تُسقط الدورة الأولى، ويُدقَّق موضع كل قمة وقاع بقطع مكافئ
            const y0 = y[e.i - 1], y2 = y[e.i + 1]; if (y0 == null || y2 == null) return e; const den = y0 - 2 * e.v + y2; if (!den) return e; const dl = clamp(0.5 * (y0 - y2) / den, -0.5, 0.5); return { i: e.i + dl, v: e.v - 0.25 * (y0 - y2) * dl }; });
          for (let k = 1; k < ex.length; k++) { per.push((ex[k].i - ex[k - 1].i) / fs); ext.push(Math.abs(ex[k].v - ex[k - 1].v) / 2); } // أنصاف الدورات
        }
        a = i;
      }
    }
    if (!sustained) return null;
    const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
    if (per.length < 3 || mean(ext) < 10) return { n: sustained, label: 'لا اهتزاز' };
    const mp = mean(per), cv = Math.sqrt(mean(per.map(p => (p - mp) ** 2))) / mp, rate = 1 / (2 * mp); let e = mean(ext);
    // تصحيح تخميد نافذة YIN: تقدير الطبقة متوسط على نافذة طولها win + دورة واحدة، فيُضعف المدى بعامل sinc
    if (track.win) { const f0 = track.tonicHz ? track.tonicHz * Math.pow(2, median(pts.map(p => p.c)) / 1200) : 0, x = Math.PI * rate * (track.win + (f0 ? 1 / f0 : 0)), k = Math.sin(x) / x; if (k > 0.6) e /= k; }
    return { n: sustained, rate, ext: e, cv, label: rate < 4 ? 'بطيء' : cv > 0.12 ? 'غير منتظم' : 'منتظم' };
  },
  vibText(v) { return !v ? 'لا مدود ثابتة (٠٫٨ ث فأكثر) لقياسه' : v.rate == null ? `<b>${v.label}</b>` : `<b>${v.label}</b>، المعدل ${fmt1(v.rate)} هرتز، المدى ±${AR_DIG(Math.round(v.ext))} سنت`; },
  // الإجهاد (ب٩): نسبة الصوت في أعلى ٢٠٠ سنت من المدى المقيس
  strain(absC, hiHz) { if (!hiHz) return null; const top = 1200 * Math.log2(hiHz / 55) - 200, v = absC.filter(c => c != null); if (v.length < 30) return null; return v.filter(c => c >= top).length / v.length; },
  // المساحة بسلّم اللائحة الإيرانية (ب١): round(سنت/1200×7)+1
  rangeGrade(loHz, hiHz) { const cents = 1200 * Math.log2(hiHz / loHz), deg = Math.round(cents / 1200 * 7) + 1, tb = [[15, 4], [14, 3.5], [13, 3], [12, 2.5], [11, 2], [8, 1]]; return { cents, deg, grade: (tb.find(([d]) => deg >= d) || [0, 0])[1] }; },
  // ركوز الافتتاح: أكثر النغمات المنخفضة الثابتة مكثاً في أول ٢٠ ث
  rukuz(voice) { const v = voice.filter(p => p.c != null); if (!v.length) return null; const sg = segments(voice.filter(p => p.t <= v[0].t + 20), 0.25); if (!sg.length) return null; const lo = Math.min(...sg.map(x => x.c)), cand = sg.filter(x => x.c <= lo + 350), bins = {}; cand.forEach(x => { const k = Math.round(x.c / 50) * 50; bins[k] = (bins[k] || 0) + (x.t1 - x.t0); }); const k = +Object.keys(bins).sort((a, b) => bins[b] - bins[a])[0]; return median(cand.filter(x => Math.abs(x.c - k) <= 50).map(x => x.c)); },
  // الافتتاح والختام (ب٧): المقام المقدَّر لأول ٢٠ ث ولآخر ١٥ ث
  openClose(voice, tonicHz) {
    const v = voice.filter(p => p.c != null); if (v.length < 80) return null; const ta = v[0].t, tb = v[v.length - 1].t, ab = p => ({ ...p, cAbs: p.c + 1200 * Math.log2(tonicHz / 55) });
    const g1 = guessMaqam(v.filter(p => p.t <= ta + 20).map(ab), tonicHz)[0], g2 = guessMaqam(v.filter(p => p.t >= tb - 15).map(ab), tonicHz)[0];
    return g1 && g2 ? { a: g1.m, b: g2.m, same: g1.m.id === g2.m.id } : null;
  }
};

/* ================= جلسة التدريب ================= */
const T = { m: null, kind: 'scale', sess: null, raf: 0, att: {}, maddSess: {}, qflSess: [], glides: [] };
function curTargets() { return buildTargets(T.m, T.kind, S.speed); }
function setTrain(id, kind) {
  if (id && MQ[id]) T.m = MQ[id]; if (kind) T.kind = kind;
  $('#tMaqam').value = T.m.id; $('#tEx').value = T.kind;
  stopSession(); Chart.tol = TOL[S.tol]; Chart.setup(T.m, curTargets()); $('#result').innerHTML = ''; trainNote();
}
function trainNote() {
  const live = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  const mp = modPair(T.m);
  $('#trainNote').innerHTML = T.kind === 'modul' ? `تبدأ بـ<b>${esc(mp[0].name)}</b> صعوداً ونزولاً، ثم تنتقل على القرار نفسه إلى <b>${esc(mp[1].name)}</b>. انتبه للدرجات التي تتغيّر: هي سرّ الفرق بينهما.`
    : T.kind === 'tabaqat' ? `ثلاث طبقات من سلّم ${esc(T.m.name)}: القرار، ثم الغمّاز (${dname(T.m.asc[T.m.ghammaz ?? 3])})، ثم الجواب (${dname(T.m.asc[T.m.asc.length - 1])})، ثم العودة. ثبّت كل طبقة نصف ثانية فأكثر. القرار صوتك الصدري الطبيعي، ولا تصعد بالصوت المستعار (الرفيع) فهو لا يُستعمل في التلاوة.` + (S.rangeHz && S.qarar * 2 > S.rangeHz[2] ? ' <b style="color:var(--ver)">الجواب فوق مداك المريح الآن: اخفض القرار من زر «القرار».</b>' : '') + citeTag({ src: 'م٦، م٧ (ثلاث طبقات)', grade: 'ط' })
    : T.kind === 'tabaqatMY' ? 'سلّم الطبقات الماليزي: قرار، ثم نوا (الطبقة الوسطى)، ثم جواب، ثم جواب الجواب إن كان في مداك المقيس، ثم نزول، ثم قرار. ' + (jjOK(T.m) ? '' : '<b>جواب الجواب أُسقط هنا</b> لأنه فوق مداك المقيس أو لم يُقَس مداك بعد (اختياري). ') + citeTag({ src: 'M2، M3', grade: 'ط' })
    : T.kind === 'qafla' ? (T.m.qafla ? `<span class="tag">${esc(T.m.qafla.label)}</span> ثلاث جمل نازلة تنتهي إلى القرار: ${T.m.qafla.seq.map(ph => ph.map(c => dname(c)).join(' ← ')).join(' ثم ')}. ليست نصّاً في التلاوة؛ والقارئ قد يقفل بغيرها.${citeTag(T.m.qafla.cite)}` : '<b data-noqafla>لا قفلة منصوصة؛ خذها من القارئ.</b> لم نجد في مراجعنا قفلة مكتوبة لهذا المقام. افتح «قلّد القارئ» واستمع إلى ختام الآية، ثم قلّده.')
    : T.kind === 'madd246' ? `<span class="tag">تمرين زمن</span> قل «قَا» معزولة بحركتين، ثم توقّف، ثم بأربع، ثم توقّف، ثم بستّ. كرّره بثلاث سرعات من شريط «السرعة». تعرض الأداة النسبة بين مدّاتك فقط، ولا زمن ثابت للحركة.${maddOK() ? '' : ` <b style="color:var(--ver)">معطّل: ${maddOffWhy()}.</b>`}` + maddNote()
    : T.kind === 'breath' ? 'خذ نفَساً عميقاً من البطن، ثم مُدّ «آ» على القرار بصوت هادئ ثابت أطول ما تستطيع دون إجهاد. تنتهي المحاولة إذا انقطع صوتك ٠٫٣ ثانية، وتُجرى ثلاث محاولات بينها دقيقة وتُعتمد أطولها.'
    : T.kind === 'nuzul' ? `يبدأ من الجواب (${dname(descOf(T.m)[0])}) وينزل درجةً درجة إلى القرار. خذ الجواب بهدوء دون صوت مستعار، وإن ضاق صوتك عنده فاخفض القرار.`
    : T.kind === 'holds' ? 'مُدّ كل درجة ثانيتين حتى يصير خطّك أخضر ثابتاً، ثم انتقل. هذا أهم تمرين لضبط ربع التون.'
    : T.kind === 'free'
    ? 'لا تُعزف نغمة أثناء تلاوتك، بل تُسمَع نغمة القرار مرة قبل البدء فقط. التمرين الحرّ: اقرأ آية بالمقام الذي اخترته، والأداة ترسم خطّك على اللوحة، ثم تقدّر أقرب مقام لتسجيلك، ومقام افتتاحك وختامك.'
    : 'اضغط <b>ابدأ</b>: بعد العدّ يتحرك مؤشر على «خط اللحن»، وتحته أسماء الدرجات. السهم الصاعد: ارفع صوتك، والنازل: اخفضه. خطّك الرفيع يصير <b style="color:var(--good)">أخضر</b> حين تصيب الدرجة، و<b style="color:var(--near)">برتقالياً</b> حين تقترب، و<b style="color:var(--ver)">أحمر</b> حين تبتعد. مع «انتظرني» لا ينتقل المقام إلى الدرجة التالية حتى تصيب الحالية. استعمل سماعة أذن ليسمع الميكروفون صوتك وحده.';
}
function setBtns(mode) {
  const L = $('#bListen'), V = $('#bLive');
  L.lastChild.textContent = mode === 'listen' ? 'إيقاف' : 'اسمع';
  V.lastChild.textContent = mode === 'live' ? 'إيقاف' : 'ابدأ';
  L.disabled = mode === 'live' || mode === 'busy'; V.disabled = mode === 'listen' || mode === 'busy';
}
function stopSession(keep) {
  cancelAnimationFrame(T.raf); const s = T.sess; T.sess = null;
  if (s) {
    [s.bus, s.gbus].forEach(b => b && AE.kill(b));
    if (s.src) try { s.src.stop(); } catch (e) { }
    if (s.audio) try { s.audio.pause(); } catch (e) { }
    if (s.rec && s.rec.state !== 'inactive') saveRec(s);
    if (s.stream) { s.stream.getTracks().forEach(t => t.stop()); MIC.all.delete(s.stream); }
    if (s.micNode) try { s.micNode.disconnect(); } catch (e) { }
    if (s.wl) try { s.wl.release(); } catch (e) { }
    if (s.stream) micClosed();
  }
  Chart.live = null; Chart.hideVoice = false; CT.cursor(null); Chart.draw(); if (AE.ctx) AE.droneOff(); const en = $('#earNote'); if (en) en.hidden = true; const mm = $('#micMsg'); if (mm) mm.hidden = true; const tu = $('#tuner'); if (tu) tu.hidden = true; $('#count').textContent = ''; $('#hint').hidden = true; setBtns('');
  if (s && s.mode === 'live' && !keep) finishLive(s);
}
function startPlayback(mode, opts = {}) { // mode: listen | live
  const ctx = AE.init(); stopSession(true);
  const qari = T.src === 'qari' && T.qari && T.qari.ref ? T.qari : null;
  const madd = T.kind === 'madd246' && !qari;
  const targets = qari || T.kind === 'free' ? [] : curTargets();
  targets.forEach(n => { n.d = n.t1 - n.t0; n.ext = 0; n.p0 = n.t0; n.p1 = n.t1; }); // p0/p1: الزمن المرسوم على خط اللحن (لا يطول بالانتظار)
  Chart.tol = TOL[S.tol]; Chart.setup(T.m, targets, qari ? qari.ref : null, qari ? qari.ct : null);
  const lead = 2.2, t0 = ctx.currentTime + lead, follow = mode === 'live' && S.follow && targets.length > 0;
  // ٦٫٤: «انتظرني» مع القارئ: لا يتقدّم لحنه إلا حين يوافقه صوتك
  const followQ = mode === 'live' && !!qari && !!S.followQ && !!qari.ct;
  const s = { mode, t0, targets, voice: [], breath: T.kind === 'breath' && !qari, madd, end: qari ? qari.dur + 0.8 : targets.length ? targets[targets.length - 1].t1 + 0.8 : 300, ref: qari ? qari.ref : null, ct: qari ? qari.ct : null, follow, followQ, rt: -lead, rmap: followQ ? [] : null, wait: 0, cur: 0, hold: 0, ok: 0, n: 0, raw: [], rawTr: [], win: [], longs: [], vsec: 0, ...opts };
  // ب٨: بعد كل ثلاث محاولات محاولة بلا خط صوت
  if (mode === 'live' && (targets.length || qari)) { const key = qari ? 'qari:' + qari.key : T.m.id + ':' + T.kind; T.att[key] = (T.att[key] || 0) + 1; s.visKey = key; s.hidden = T.att[key] % 3 === 0; }
  Chart.hideVoice = !!s.hidden;
  const quran = !!qari || T.kind === 'free'; // ضابط: لا تُصاحَب تلاوة القرآن بنغمة
  // ٦٫٣: النغمة الثابتة منخفضة أثناء «ابدأ»، والنغمة المرشدة مطفأة فيه ما لم يفعّلها المستخدم من «خيارات»
  if ($('#oDrone').checked && !quran && !madd && S.dvol !== 'off') { AE.droneOn(S.qarar, ctx.currentTime + 0.05, mode === 'live'); s.drone = true; }
  const guide = mode === 'listen' || !!S.guideLive;
  s.cues = []; s.leakN = 0; s.cleanR = []; s.lvH = []; s.hv = 0; s.hl = 0; s.sr = s.sr || ctx.sampleRate;
  s.vrms = clamp(S.vrms > 0 ? S.vrms : 0.05, 0.003, 0.3); // صوتك المصوَّت الجاري: يبدأ من آخر قياس لصوتك (أو قيمة نموذجية)
  if (quran && !(T.seq && T.seq.pinged)) { AE.ping(0, 1.2); if (T.seq) T.seq.pinged = true; } // نغمة القرار مرة قبل التلاوة فقط (وقبل المقطع كله في الآيات المتتابعة)
  if (!quran && !follow && guide) s.bus = AE.seq(targets, S.qarar, t0, mode === 'listen' ? 0.24 : 0.12);
  if (follow) s.gbus = AE.bus();
  s.guideOn = guide;
  s.guard = mode === 'live' && !quran && (s.drone || (targets.length > 0 && guide));
  const en = $('#earNote'); if (en) en.hidden = !s.guard;
  const mm = $('#micMsg'); if (mm) { mm.hidden = true; mm.textContent = ''; }
  if (s.guard && !S.earHinted) { S.earHinted = true; Store.save(); toast('نصيحة: استعمل سماعة أذن، فصوت النغمة من مكبّر الجوال يدخل الميكروفون ويصعّب المطابقة.', 7000); }
  if (!quran) for (let k = 0; k < 3; k++) AE.tick(t0 - 2 + k);
  if (mode === 'live') { T.lastRec = null; Chart.live = { ok: 0, n: 0, level: 0 }; if (s.rec) { try { s.rec.start(); s.recAt = ctx.currentTime; s.recLat = AE.lat(); } catch (e) { s.rec = null; } } }
  s.latOn = !quran; T.sess = s; setBtns(mode); ctView();
  const loop = () => {
    if (T.sess !== s) return;
    const t = Math.max(s.lastT ?? -1e9, ctx.currentTime - s.t0 - (s.latOn ? AE.lat() : 0)), dt = Math.min(0.1, Math.max(0, t - (s.lastT ?? t))); s.lastT = t; Chart.now = t; // ٨٫٤: في غير القرآن يتبع المستخدم دقّات العدّ والنغمات كما يسمعها
    $('#count').textContent = t < 0 ? AR_DIG(Math.ceil(-t)) : '';
    if (s.mode === 'live') liveFrame(s, t, dt);
    if (s.ref) { if (!s.followQ) s.rt = t; Chart.rmap = s.rmap; Chart.rnow = s.rt; CT.cursor(s.rt >= 0 ? s.rt : null); }
    Chart.voice = s.voice; Chart.draw();
    if (t > s.end) { s.natural = true; stopSession(); return; }
    T.raf = requestAnimationFrame(loop);
  };
  T.raf = requestAnimationFrame(loop);
}
// حفظ تسجيل الجلسة المباشرة لتسمع أداءك مع اللوحة
function saveRec(s) {
  const meta = { targets: s.targets, voice: s.voice, off: (s.recAt || s.t0) - s.t0 - (s.latOn ? (s.recLat ?? AE.lat()) : 0), m: T.m, kind: T.kind };
  s.rec.onstop = async () => {
    try {
      const blob = new Blob(s.chunks, { type: s.rec.mimeType || 'audio/mp4' }); const ab = await blob.arrayBuffer();
      const buf = await new Promise((res, rej) => { const p = AE.ctx.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); });
      T.lastRec = { buf, ...meta }; const b = document.getElementById('bHearMe'); if (b) b.hidden = false;
    } catch (e) { }
  };
  try { s.rec.stop(); } catch (e) { }
}
function replayLive() {
  const L = T.lastRec; if (!L) return; const ctx = AE.init(); stopSession(true);
  Chart.overview = false; Chart.targets = L.targets; Chart.voice = L.voice;
  const src = ctx.createBufferSource(); src.buffer = L.buf; const bus = AE.bus(); src.connect(bus); const st = ctx.currentTime + 0.1; src.start(st);
  const s = { mode: 'replay', src, bus, end: L.buf.duration + 0.2 }; T.sess = s; setBtns('busy');
  const loop = () => { if (T.sess !== s) return; const el = ctx.currentTime - st - AE.lat(); Chart.now = el + L.off; Chart.draw(); if (el > s.end) { stopSession(true); return; } T.raf = requestAnimationFrame(loop); };
  T.raf = requestAnimationFrame(loop);
}
const MIC = { all: new Set(), gen: 0, err: null };
// ٦٫٣: جلسة الصوت في iOS: «تشغيل وتسجيل» ما دام الميكروفون مفتوحاً، و«تشغيل» فيما عدا ذلك
function setSession() { try { if (navigator.audioSession) navigator.audioSession.type = MIC.all.size ? 'play-and-record' : 'playback'; } catch (e) { } }
function micClosed() { if (MIC.all.size) return; setSession(); AE.silOn(); setTimeout(() => AE.wake(), 250); }
// سطر النصيحة تحت خيار «ميكروفون ضعيف»: يظهر إن كان المستوى المقيس منخفضاً أو الخيار مفعّلاً
function lowMicTip() { const el = $('#lowMicTip'); if (!el) return; const v = DG.r && DG.r.voice, low = S.lowMic || (v && v.vDb != null && v.vDb < -36) || (S.vrms && S.vrms < DB40); el.hidden = !low; el.textContent = LOWMIC_TIP; }
function stopMic(mic) { if (!mic) return; try { mic.stream.getTracks().forEach(t => t.stop()); } catch (e) { } MIC.all.delete(mic.stream); try { mic.micNode.disconnect(); } catch (e) { } if (mic.ls) T.lastLive = { gain: mic.ls.gain, snr: mic.ls.snr, nf: mic.ls.nf, low: mic.ls.low }; micClosed(); }
function badges() { const a = $('#bApprox'), u = $('#bUnrel'); if (a) a.hidden = !T.micApprox; if (u) u.hidden = !(S.micCheck && S.micCheck.reliable === false); }
const logErr = (where, e) => { try { (window.__errs = window.__errs || []).push((where + ': ' + (e && e.name ? e.name + ' ' : '') + (e && e.message || e || '')).slice(0, 240)); if (window.__errs.length > 40) window.__errs.shift(); } catch (x) { } };
async function openMic(opt = {}) {
  let ctx = AE.init();
  if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) { MIC.err = { name: 'NoMediaDevices' }; if (!opt.quiet) noMic(); return null; }
  let stream;
  AE.silOff(); try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch (e) { }
  // خ٨ وأ١: صوت خام: لا إلغاء صدى ولا كبت ضجيج ولا ضبط تلقائي للكسب
  // ٦٫٧: قناة واحدة أيضاً؛ وإن رفض الجهاز القيود (OverconstrainedError/TypeError) يُعاد الطلب بأقلّ منها. iOS يتجاهل بعضها: يُسجَّل ما مُنح فعلاً
  const REQS = [{ echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: { ideal: 1 } }, { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, true];
  let lastErr = null, used = -1;
  for (let k = 0; k < REQS.length && !stream; k++) {
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: REQS[k] }); used = k; }
    catch (e) { lastErr = e; if (!/Overconstrained|TypeError|NotSupported/i.test((e && (e.name || '')) + ' ' + (e && e.message || ''))) break; }
  }
  if (!stream) { const e = lastErr; MIC.err = e; logErr('getUserMedia', e); micClosed(); if (!opt.quiet) noMic(e); return null; }
  T.micReq = { level: used, req: used === 2 ? 'audio:true' : JSON.stringify(REQS[used]) };
  MIC.err = null; MIC.all.add(stream); setSession();
  // iOS قد يوقف السياق عند فتح الميكروفون: يُستأنف، وإن تعذّر يُبنى من جديد (الالتقاط يرفع قيد التشغيل التلقائي)
  if (ctx.state !== 'running') { try { await Promise.race([ctx.resume(), sleep(700)]); } catch (e) { } if (ctx.state !== 'running' && ctx.state !== 'closed') { AE.recreate(); ctx = AE.ctx; try { await Promise.race([ctx.resume(), sleep(700)]); } catch (e) { } } }
  if (ctx.state === 'closed') { AE.recreate(); ctx = AE.ctx; }
  // إن أعاد المتصفح أياً من الخصائص الثلاث مفعّلة فالقياس تقريبي
  let st = {}, tr = null; try { tr = stream.getAudioTracks()[0]; st = (tr && tr.getSettings && tr.getSettings()) || {}; } catch (e) { }
  T.micSettings = st; T.micApprox = ['echoCancellation', 'noiseSuppression', 'autoGainControl'].some(k => st[k] === true); badges();
  try { const c = tr && tr.getConstraints && tr.getConstraints(); T.micReq.applied = c ? JSON.stringify(c) : 'n/a'; } catch (e) { }
  // ٦٫٧: مسار الطبقة: مرشّح عالٍ ٦٥ هرتز (إزاحة مستمرة وهدير) ← منخفض ١٤٠٠ هرتز (صفير وحروف صفيرية) ← كسب برمجي (في «ميكروفون ضعيف») ← المحلّل
  // ومسار خام (anRaw) لقياس المستوى وفحص الميكروفون، وan2 الخام للمدود والوقفات كما كان
  const src = ctx.createMediaStreamSource(stream), an = ctx.createAnalyser(); an.fftSize = 2048; an.smoothingTimeConstant = 0;
  let gainNode = null;
  try { const hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 65; hp.Q.value = Math.SQRT1_2; lp.type = 'lowpass'; lp.frequency.value = 1400; lp.Q.value = Math.SQRT1_2; gainNode = ctx.createGain(); src.connect(hp); hp.connect(lp); lp.connect(gainNode); gainNode.connect(an); }
  catch (e) { gainNode = null; src.connect(an); }
  const anRaw = ctx.createAnalyser(); anRaw.fftSize = 2048; anRaw.smoothingTimeConstant = 0; src.connect(anRaw);
  const an2 = ctx.createAnalyser(); an2.fftSize = 8192; an2.smoothingTimeConstant = 0; src.connect(an2);
  let rec = null; const chunks = [];
  try { if (window.MediaRecorder) { rec = new MediaRecorder(stream); rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); }; } } catch (e) { rec = null; }
  // المحلّل يعمل بمعدّل السياق الفعلي (لا يُفترض ٤٨ ك هرتز)
  const sr = ctx.sampleRate;
  // iOS يوقف الميكروفون حين تُترك الصفحة أو يأتي اتصال
  if (tr) tr.onended = () => { if (T.sess && T.sess.stream === stream) { stopSession(); toast('توقّف الميكروفون من الجهاز. اضغط «ابدأ» من جديد.', 5000); } };
  const ls = Pitch.liveState({ low: !!S.lowMic, lowVoice: (S.voiceHz && S.voiceHz < 140) || S.qarar < 140 });
  return { stream, micNode: src, an, anRaw, gainNode, ls, bufRaw: new Float32Array(2048), an2, buf2: new Float32Array(8192), rec, chunks, sr, trackSr: st.sampleRate || null, fac: Math.max(1, Math.round(sr / 16000)), buf: new Float32Array(2048), dec: null, hist: [], nf: 0.002, folded: 0 };
}
async function startLive() {
  if (needHealth(startLive)) return; // أ٢: لا جلسة قبل الإقرار
  if (S.micCheck == null) return micCheckSheet(startLive); // أ١: فحص الموثوقية في أول تشغيل
  if (T.src !== 'qari') {
    if (T.kind === 'qafla' && !T.m.qafla) return toast('لا قفلة منصوصة؛ خذها من القارئ.');
    if (T.kind === 'madd246' && !maddOK()) { if (S.micCheck && S.micCheck.reliable === false) return toast('القياس غير موثوق في هذا الجهاز، فعُطّل تمرين ٢:٤:٦. أعد فحص الميكروفون من الإعدادات.'); toast('تمرين ٢:٤:٦ يحتاج فحص الميكروفون أولاً.'); return micCheckSheet(startLive, true); }
    if (T.kind === 'breath') { const B = S.breathSet, w = B && B.list.length < 3 ? 60 - (Date.now() - B.last) / 1000 : 0; if (w > 0) return toast('استرح دقيقة بين المحاولات: بقي ' + AR_DIG(Math.ceil(w)) + ' ثانية'); }
  }
  const mic = await openMic(); if (!mic) { seqStop(); return; } try { if (navigator.wakeLock) mic.wl = await navigator.wakeLock.request('screen'); } catch (e) { }
  if (T.src === 'qari' && T.qari && T.qari.ref && !T.seq && seqStart('live')) seqProgress('قلّد الآن: الآية ' + AR_DIG(T.seq.i));
  startPlayback('live', mic);
}
// اختبار المدى مباشرة: ١٥ ثانية
async function rangeLive() {
  if (needHealth(() => { openLesson(0); rangeLive(); })) return;
  const out = $('#rangeOut'); const mic = await openMic(); if (!mic) return; const gen = MIC.gen;
  const pts = [], t0 = performance.now(), DUR = 15000; let last = t0;
  const step = () => {
    if (gen !== MIC.gen) { stopMic(mic); return; }
    const now = performance.now(), el = now - t0, dt = Math.min(0.1, (now - last) / 1000); last = now;
    mic.an.getFloatTimeDomainData(mic.buf); mic.dec = Pitch.decimate(mic.buf, mic.fac, mic.dec);
    const r = Pitch.rms(mic.dec); let f = null;
    if (r > Math.max(0.004, mic.nf * 2)) { const y = Pitch.yin(mic.dec, mic.sr / mic.fac, 60, 1100, 0.15); if (y && y.conf > 0.8) f = y.f; } // ثقة كشف عالية
    if (f == null) mic.nf = mic.nf * 0.95 + Math.min(r, 0.05) * 0.05; else { pts.push({ t: el / 1000, cAbs: 1200 * Math.log2(f / 55) }); addVoiced(dt); }
    if (out) out.innerHTML = `<div class="card"><b>${f ? 'النغمة الآن: ' + AR_DIG(Math.round(f)) + ' هرتز' : 'اقرأ أو مُدّ «آآآ»…'}</b><p class="small mute" style="margin:4px 0">ثبّت نصف ثانية على أخفض نغمة مريحة، ثم انزلق، وثبّت نصف ثانية على أعلاها.</p><div class="bar" style="margin-top:8px"><i style="width:${Math.min(100, el / DUR * 100)}%"></i></div></div>`;
    if (el < DUR && document.getElementById('rangeOut')) requestAnimationFrame(step);
    else { stopMic(mic); if (document.getElementById('rangeOut')) rangeResult(pts); }
  };
  requestAnimationFrame(step);
}
/* ===== كشف الإجهار بدقة العيّنة (للمدود والوقفات): تُسدّ الفجوات < ٦٠ م ث ===== */
// يُقرأ من محلّل ثانٍ بذاكرة أطول (٨١٩٢ عيّنة) فلا تضيع عيّنات إن تأخّر إطار. والعيّنات الصفرية تماماً انقطاعٌ في نقل الصوت لا صمت، فتُطرح من مدة المقطع
function vadStep(s, t) {
  const sr = s.sr || AE.ctx.sampleRate, x = s.buf2 || s.buf, N = x.length, B = 128;
  if (s.an2) s.an2.getFloatTimeDomainData(x);
  const v = s.vad || (s.vad = { on: false, t0: 0, last: -9, scan: -1e9, pk: 0, nf: 0.0015, runs: [], z: 0, zp: 0, zEnd: -9 });
  for (let k = 0; k + B <= N; k += B) {
    const b1 = t - (N - k - B) / sr, b0 = b1 - B / sr; if (b1 <= v.scan) continue;
    let mx = 0; for (let i = k; i < k + B; i++) { const a = x[i] < 0 ? -x[i] : x[i]; if (a > mx) mx = a; }
    if (b1 < 0) { v.nf = v.nf * 0.95 + Math.min(mx, 0.05) * 0.05; continue; } // العدّ التنازلي: يُتعلَّم فيه ضجيج الخلفية فقط
    const thr = Math.max(0.006, v.nf * 4, v.pk * 0.08);
    // العيّنات الصفرية تماماً انقطاع في النقل لا صمت: لا تُنهي المقطع، وتُطرح مدتها إن استمر الصوت بعدها
    if (mx === 0) { if (v.on && b0 >= v.zEnd - 1e-6) { v.zp += B / sr; v.zEnd = b1; } continue; }
    if (mx > thr) { if (!v.on) { v.on = true; v.t0 = Math.max(0, b0); v.z = 0; v.zp = 0; } v.z += v.zp; v.zp = 0; v.last = b1; v.pk = Math.max(v.pk * 0.9999, mx); }
    else if (!v.on) v.nf = v.nf * 0.98 + Math.min(mx, 0.05) * 0.02;
    else if (b1 - v.last - v.zp > SEG.bridge) { v.on = false; v.zp = 0; vadPush(v); }
  }
  v.scan = t;
}
function vadPush(v) { const z = Math.min(v.z, Math.max(0, v.last - v.t0)); if (v.last - v.t0 - z >= 0.04) v.runs.push({ t0: v.t0, t1: v.last, z }); }
function vadFlush(s) { const v = s.vad; if (v && v.on) { v.on = false; vadPush(v); } }
const rdur = r => r.t1 - r.t0 - (r.z || 0); // مدة المقطع بلا انقطاعات النقل
function isVoiced(s, r) { for (let i = s.voice.length - 1; i >= 0; i--) { const p = s.voice[i]; if (p.t < r.t0) break; if (p.c != null && p.t <= r.t1 + 0.05) return true; } return false; }
// ثوابت التقطيع (من الخطة): لا يُقارَن بها مدّ المستخدم، بل تفصل المقاطع بعضها عن بعض
const SEG = { bridge: 0.06, pause: 0.25, min: 0.08 };
function validRuns(s) { const v = s.vad; return v ? v.runs.filter(r => r.t1 > 0 && rdur(r) >= SEG.min && isVoiced(s, r)) : []; }
// آخر مقطع قبل كل وقفة (صمت ٢٥٠ م ث فأكثر)
function pauseRuns(s, tNow, ended) { const rs = validRuns(s), v = s.vad; return rs.filter((r, i) => { const nx = rs[i + 1]; if (nx) return nx.t0 - r.t1 >= SEG.pause; return ended || (!v.on && tNow - r.t1 >= SEG.pause); }); }
// قياس المدود يعمل بعد فحص ميكروفون موثوق فقط (فحص متخطّى ⇒ معطّل)
function maddOK() { return !!(S.micCheck && S.micCheck.reliable === true); }
function maddOffWhy() { return S.micCheck && S.micCheck.reliable === false ? 'القياس غير موثوق في هذا الجهاز (فحص الميكروفون)' : 'لم يُجرَ فحص الميكروفون بعد (الإعدادات ← فحص الميكروفون)، وقياس المدود يحتاج صوتاً خاماً ثابت المستوى'; }
function maxD6() { const v = Object.values(S.maddCal || {}).map(x => x && x.d6).filter(x => x > 0); return v.length ? Math.max(...v) : null; }
function playingNow(s, t) { const out = []; if (s.drone) out.push(0); if (s.bus) for (const n of s.targets) if (t >= n.t0 - 0.05 && t <= n.t1 + 0.15) out.push(n.c); for (const n of s.cues) if (t >= n.t - 0.05 && t <= n.t + n.d + 0.15) out.push(n.c); return out; }
function addVoiced(dt) { const k = dayKey(); if (S.voiced.day !== k) S.voiced = { day: k, sec: 0, cool: '' }; S.voiced.sec += dt; S.dayMin[k] = (S.dayMin[k] || 0) + dt; const ks = Object.keys(S.dayMin); if (ks.length > 60) delete S.dayMin[ks[0]]; }
function reward(s, t) { if (!s.hidden) s.flash = { txt: '✓ أحسنت', until: t + 0.7 }; }
function nearestDeg(m, c) { let best = null; for (const d of [...m.asc, ...(m.desc || []), ...(m.ext || [])]) for (const o of [-1200, 0, 1200]) { const v = d + o; if (best == null || Math.abs(c - v) < Math.abs(c - best)) best = v; } return best; }
// ٦٫٣: «أسمعك لكن…» / «لا يصلني صوت»: بعد ٤ ثوانٍ بلا إطار مصوَّت
const DB50 = Math.pow(10, -50 / 20), DB60 = Math.pow(10, -60 / 20), DB40 = Math.pow(10, -40 / 20);
const LOWMIC_TIP = 'صوتك يصل ضعيفاً: قرّب الجوال من فمك (١٥–٢٠ سم)، أو استعمل ميكروفون سماعة سلكية أو AirPods، في غرفة هادئة.';
function micHints(s, t, r, voiced) {
  if (t < 0) { s.hv = 0; s.hl = 0; return; }
  if (voiced) s.hv = t; if (r >= DB60) s.hl = t;
  s.lvH.push({ t, r }); while (s.lvH.length && s.lvH[0].t < t - 4) s.lvH.shift();
  const el = $('#micMsg'); if (!el) return; let msg = '';
  if (t - s.hl >= 4) msg = 'لا يصلني صوت: تحقق من إذن الميكروفون (الإعدادات ← Safari ← الميكروفون)';
  else if (t - s.hv >= 4 && median(s.lvH.map(x => x.r)) > DB50) msg = 'أسمعك لكن لا أميّز النغمة: اقترب واقرأ بصوت ممتد';
  // ٦٫٧: صوت مصوَّت يصل ضعيفاً (وسيطه دون −٤٠ ديسيبل خاماً)
  else if (voiced && s.vLv && s.vLv.length >= 60 && median(s.vLv) < DB40) msg = LOWMIC_TIP + (S.lowMic ? '' : ' وفعّل «ميكروفون ضعيف» من «خيارات».');
  if (msg) s.hintSeen = msg;
  if (el.textContent !== msg) el.textContent = msg; el.hidden = !msg;
}
function liveFrame(s, t, dt) {
  s.an.getFloatTimeDomainData(s.buf); vadStep(s, t); s.dec = Pitch.decimate(s.buf, s.fac, s.dec);
  let c = null, raw = null;
  // ٦٫٧: Pitch.liveStep: ضجيج الخلفية يُتعلَّم في الثانية الصامتة قبل البدء، وعتبة YIN بحسب نسبة الإشارة إلى الضجيج،
  // وفحص تسطّح الطيف، وتخلّف (يبقى الخط متصلاً إن انخفضت الثقة قليلاً على النغمة نفسها). r مستوى الإطار الخام (قبل الكسب البرمجي)
  const L = s.ls || (s.ls = Pitch.liveState({ low: !!S.lowMic })), o = Pitch.liveStep(L, s.dec, s.sr / s.fac, t > -1.0 && t < -0.05), g = L.gain || 1, r = o.r / g;
  if (o.f) raw = c = cOf(o.f, S.qarar);
  if (s.gainNode && L.gmax > 1) { const ng = Pitch.agc(L, r, o.f != null); if (Math.abs(ng - g) / g > 0.01) try { s.gainNode.gain.setTargetAtTime(ng, AE.ctx.currentTime, 0.05); } catch (e) { } }
  if (t >= 0) { s.lvR = s.lvR || []; s.lvR.push(r); if (s.lvR.length > 400) s.lvR.shift(); }
  const pitched = raw != null;
  // ٦٫٣: لا «تعلّم تسرّب» تلقائياً. يُهمل الإطار تسرّباً من المكبّر فقط إن طابقت طبقته نغمةً تُعزف الآن
  // وكان مستواه دون نصف مستوى صوتك المصوَّت الجاري (s.vrms: من فحص الميكروفون أو جلساتك، ويتحدّث مع كل إطار مقبول)
  let match = false;
  if (s.guard && raw != null) {
    const pl = playingNow(s, t); match = pl.some(p => Math.abs(foldNear(raw, p) - p) <= 30);
    if (match && r < 0.5 * s.vrms) { c = raw = null; s.leakN++; }
  }
  if (raw != null && t >= 0) { s.vLv = s.vLv || []; s.vLv.push(r); if (s.vLv.length > 300) s.vLv.shift(); }
  if (raw != null) { s.lastPitchT = t; s.vrms = s.vrms * 0.95 + r * 0.05; if (!match && t >= 0) s.cleanR.push(r); }
  if (s.mode === 'live') micHints(s, t, r, raw != null);
  if (Chart.live) Chart.live.level = r;
  let cr = null; // بعد تصحيح الأوكتاف وقبل الوسيط (المسار الخام للاهتزاز)
  if (c != null) {
    const prev = s.hist.length ? s.hist[s.hist.length - 1] : null;
    if (prev != null) { if (Math.abs(c - prev - 1200) < 150) c -= 1200; else if (Math.abs(c - prev + 1200) < 150) c += 1200; }
    if (c > Chart.hi + 300 || c < Chart.lo - 300) { const f = foldNear(c, (Chart.hi + Chart.lo) / 2); s.folded++; c = f; }
    cr = c; s.hist.push(c); if (s.hist.length > 5) s.hist.shift(); c = median(s.hist);
  } else s.hist.length = 0;
  const qa = 1200 * Math.log2(S.qarar / 55), cAbs = c == null ? null : c + qa;
  // أ٥: يُعدّ زمن الإطارات المصوَّتة وحده
  if (t >= 0) { s.rawTr.push({ t, c: cr }); if (c != null) { s.vsec += dt; addVoiced(dt); } }
  const h = $('#hint');
  // ب٤: تمرين ٢:٤:٦ — ثلاثة مقاطع «قَا» تفصلها وقفات
  if (s.madd) {
    if (t >= -0.3) s.voice.push({ t, c, cAbs, ok: c != null });
    if (t < 0) return;
    const done = pauseRuns(s, t).length;
    h.hidden = false; h.style.color = 'var(--lap)';
    h.textContent = s.vad.on ? 'أسمعك…' : ['١) قل «قَا» بحركتين', '٢) الآن «قَا» بأربع حركات', '٣) الآن «قَا» بستّ حركات', 'تمّ'][Math.min(3, done)];
    if (done >= 3) s.end = Math.min(s.end, t); // مرة واحدة؛ فلا يُؤجَّل الإنهاء كل إطار
    return;
  }
  // طول النفس: صوت متصل، والانقطاع ٠٫٣ ث ينهي المحاولة (خ٩)
  if (s.breath && t >= 0) {
    if (c != null && !s.bDone) { if (s.bStart == null) s.bStart = t; s.bLast = t; }
    h.hidden = false; h.style.color = 'var(--lap)';
    h.textContent = s.bStart == null ? 'خذ نفَساً عميقاً ثم مُدّ «آ» على القرار' : fmt1((s.bLast || t) - s.bStart) + ' ثانية';
    if (s.bStart != null && !s.bDone && t - s.bLast > 0.3) { s.bDone = true; s.end = t; }
    s.voice.push({ t, c, cAbs, ok: c != null && Math.abs(foldNear(c, 0)) <= TOL[S.tol] * 2 }); return;
  }
  // نافذة ٣٠٠ م ث: يُحكم على وسيطها لا على إطار واحد (أ٣)
  if (c != null) s.win.push({ t, c });
  while (s.win.length && s.win[0].t < t - 0.3) s.win.shift();
  const wmed = X => median(s.win.map(p => foldNear(p.c, X)));
  // ٦٫٤: زمن القارئ rt. مع «انتظرني» يتقدّم فقط حين يوافق صوتك موضع اللحن الحالي (أو في صمت القارئ)، وبعد ٦ ثوانٍ انتظار يتقدّم على أي حال
  let rt = t;
  if (s.ref && s.followQ) {
    if (t < 0) s.rt = t;
    else {
      const gc = CT.at(s.ct, s.rt); let adv = gc == null;
      if (!adv && c != null) { // يوافقه الآن، أو سبقتَه قليلاً في المقطع نفسه (حتى ١٫٢ ث) فيلحق بك
        const k = s.kcur || 0, tl = TOL[S.tol] + 25, okc = g => Math.abs(foldNear(c - k, g) - g) <= tl;
        if (okc(gc)) adv = true; else for (let u = s.rt + 0.04; u <= s.rt + 1.2; u += 0.04) { const g2 = CT.at(s.ct, u); if (g2 == null) break; if (okc(g2)) { s.rt = u; adv = true; break; } }
      }
      if (adv) s.wait = 0; else if ((s.wait += dt) > 6) adv = true;
      if (adv) s.rt += dt;
      s.rmap.push([t, s.rt]); s.end = Math.max(s.end, t + (T.qari ? T.qari.dur : 0) - s.rt + 0.8);
    }
    rt = s.rt;
  }
  // الدرجة المطلوبة الآن
  let act = null;
  if (s.follow) {
    const tg = s.targets[s.cur];
    if (tg && t >= tg.t0) {
      act = tg;
      if (!tg.cued && s.guideOn) { tg.cued = true; s.cues.push({ t, c: tg.c, d: Math.min(0.9, tg.d), pre: t - (s.lastPitchT ?? -9) > 0.15 }); AE.note(S.qarar * Math.pow(2, tg.c / 1200), AE.ctx.currentTime + 0.01, Math.min(0.9, tg.d), s.gbus, 0.14); }
      if (c != null && s.win.length && okAt(T.m, tg.c, wmed(tg.c))) s.hold += dt;
      const need = clamp(tg.d * 0.4, 0.35, 1.4);
      if (s.hold >= need) { tg.ok = true; s.cur++; s.hold = 0; reward(s, t); }
      else if (t > tg.t1 - 0.05) {
        const sh = t - (tg.t1 - 0.05); tg.ext += sh;
        if (tg.ext > 8) { tg.skip = true; s.cur++; s.hold = 0; }
        else { tg.t1 += sh; for (let j = s.cur + 1; j < s.targets.length; j++) { s.targets[j].t0 += sh; s.targets[j].t1 += sh; } s.end += sh; }
      }
    }
  } else {
    act = s.targets.find(n => t >= n.t0 && t <= n.t1) || null;
    if (s.pAct && s.pAct !== act && s.pAct._n > 5 && s.pAct._ok / s.pAct._n >= 0.6) reward(s, t); // إعلام فوري مع مكافأة
    s.pAct = act;
  }
  // التقييم اللحظي
  let ok, d = null, name = '';
  if (c != null) {
    if (act) { const md = wmed(act.c); d = md - act.c; ok = okAt(T.m, act.c, md); name = degName(T.m, act.c); s.raw.push(raw - act.c); if (s.raw.length > 4000) s.raw.shift(); act._n = (act._n || 0) + 1; if (ok) act._ok = (act._ok || 0) + 1; }
    else if (s.ref) { const r = refNear(s.ref, rt, c, 0.7); if (r != null) { const raw0 = foldNear(c, r) - r; s.kd = s.kd || []; s.kd.push(raw0); if (s.kd.length > 150) s.kd.shift(); const k = clamp(median(s.kd), -300, 300); s.kcur = k; d = raw0 - k; ok = Math.abs(d) <= TOL[S.tol]; const nd = nearestDeg(T.m, r); name = degName(T.m, nd) || 'مع القارئ'; } }
    else if (!s.targets.length) { const md = median(s.win.map(p => p.c)), nd = nearestDeg(T.m, md); d = md - nd; ok = okAt(T.m, nd, md); name = degName(T.m, nd) || westName(T.m.tonicAbs + nd); }
  }
  if (t >= 0 && (act || !s.targets.length) && c != null && Chart.live) { Chart.live.n++; if (ok) Chart.live.ok++; }
  if (t >= -0.3) s.voice.push({ t, c: s.ref && c != null ? c - (s.kcur || 0) : c, ok, cAbs, d, ...(s.ref ? { rt } : {}) });
  tune(s, act, c, d, ok, name);
  if (s.flash && t < s.flash.until) { h.hidden = false; h.textContent = s.flash.txt; h.style.color = s.flash.warn ? 'var(--ver)' : 'var(--lap)'; return; }
  if (s.hidden) { h.hidden = false; h.textContent = 'محاولة بلا خط: اعتمد على أذنك'; h.style.color = 'var(--mute)'; return; }
  if (d != null) {
    h.hidden = false; const cents = '\u2066' + (d > 0 ? '+' : d < 0 ? '−' : '') + AR_DIG(Math.abs(Math.round(d))) + '¢\u2069'; // عزل اتجاه الرقم وإشارته
    h.textContent = s.ref ? (ok ? 'مع القارئ ✓' : (d > 0 ? 'اخفض ↓ ' : 'ارفع ↑ ') + cents) : !s.targets.length ? `${name} ${cents}` : ok ? `${name} ✓` : `${name}: ${d > 0 ? 'اخفض ↓' : 'ارفع ↑'} ${cents}`;
    h.style.color = ok ? 'var(--lap)' : 'var(--ver)';
  } else if (act && s.follow) { h.hidden = false; h.textContent = 'أنتظرك على ' + degName(T.m, act.c); h.style.color = 'var(--mute)'; }
  else if (s.followQ && t >= 0 && s.wait > 0.3) { h.hidden = false; h.textContent = 'أنتظرك: اقرأ مع خط القارئ'; h.style.color = 'var(--mute)'; }
  else h.hidden = true;
}
// «موالف» كبير: الدرجة المطلوبة، ودرجتك، والفرق بالسنت، وإبرة
function tune(s, act, c, d, ok, name) {
  const el = $('#tuner'); if (!el) return; if (s.madd || s.breath || t0hidden(s)) { el.hidden = true; return; } el.hidden = false;
  if (s.hidden) { $('#tuT').textContent = act ? degName(T.m, act.c) : '—'; $('#tuU').textContent = '—'; $('#tuC').textContent = 'بلا خط'; $('#tuN').style.opacity = 0; return; }
  const tgt = act ? degName(T.m, act.c) : s.ref ? 'القارئ' : name || '—', cur = c == null ? '—' : dname(nearestDeg(T.m, s.ref ? c - (s.kcur || 0) : c));
  $('#tuT').textContent = tgt; $('#tuU').textContent = cur; $('#tuC').textContent = d == null ? '—' : (d > 0 ? '+' : d < 0 ? '−' : '') + AR_DIG(Math.abs(Math.round(d))) + '¢ ' + (ok ? '✓' : d > 0 ? '↓' : '↑');
  const n = $('#tuN'); n.style.opacity = d == null ? 0.25 : 1; n.style.left = `calc(${50 + clamp(d || 0, -100, 100) / 2}% - 3px)`; n.style.background = ok ? 'var(--lap)' : 'var(--ver)';
}
const t0hidden = s => s.mode !== 'live';
function finishLive(s) {
  if (IS_LOCAL) window.__last = s;
  vadFlush(s); T.lastVoiced = s.vsec; if (s.cleanR && s.cleanR.length >= 30) S.vrms = clamp(median(s.cleanR), 0.003, 0.3); Store.save(); s.rawTr.win = s.buf.length / 2 / (s.sr || AE.ctx.sampleRate); s.rawTr.tonicHz = S.qarar;
  if (s.breath) breathResult(s);
  else if (s.madd) maddResult(s);
  else if (s.ref) qariResult(s);
  else if (!s.targets.length) { showFreeResult(s.voice.map(p => ({ ...p, cAbs: p.c == null ? null : p.cAbs ?? p.c + 1200 * Math.log2(S.qarar / 55) })), S.qarar, null, { raw: s.rawTr, s }); }
  else {
    // في وضع «انتظرني» يُقاس ضبطك بعد وصولك إلى الدرجة، لا وقت الانتظار
    if (s.follow) s.targets.forEach(n => { const a = s.voice.find(p => p.c != null && p.t >= n.t0 && p.t <= n.t1 && Math.abs(foldNear(p.c, n.c) - n.c) < 60); if (a) n.s0 = Math.max(n.t0, a.t - 0.22); });
    const sc = s.targets.map(n => ({ c: n.c, t0: n.s0 ?? n.t0, t1: n.t1 }));
    const r = scoreTargets(sc, s.voice, T.m);
    s.targets.forEach((n, i) => { n.hit = n.skip ? Math.min(sc[i].hit, 0.3) : sc[i].hit; n.dev = sc[i].dev; n.okd = n.hit >= 0.5; }); r.per = s.targets;
    Chart.targets = s.targets; Chart.draw(); showScore(r, { voice: s.voice, raw: s.rawTr, s });
  }
  let extra = `<div class="row" style="margin-top:8px"><button class="btn voice" data-again>أعد التمرين</button>${s.rec ? '<button class="btn" id="bHearMe" hidden>اسمع أداءك مع اللوحة</button>' : ''}</div>`;
  if (s.raw.length > 40) {
    const md = median(s.raw);
    if (Math.abs(md) > 900) { const f = md > 0 ? 2 : 0.5; extra += `<div class="note" style="margin-top:8px">صوتك كان ${md > 0 ? 'أعلى' : 'أخفض'} من القرار بأوكتاف تقريباً، فالقرار لا يناسب طبقتك. <button class="chip" data-octfix="${f}">اجعل القرار ${AR_DIG(Math.round(S.qarar * f))} هرتز</button></div>`; }
  }
  const card = $('#result .card'); if (card && !s.breath && !s.ref && !s.madd) card.insertAdjacentHTML('beforeend', extra);
  coolCheck();
}
function noMic(e) {
  openSheet(`<div class="grab"></div><div class="between"><h2>الميكروفون غير متاح هنا</h2><button class="x" data-close aria-label="إغلاق">×</button></div>
  <p>داخل تطبيق Claude لا يُسمح للصفحات بفتح الميكروفون. التدريب المباشر يعمل حين تفتح الأداة من أيقونتها على الشاشة الرئيسية أو من رابطها: https://wry4rtw97r-web.github.io/Maqam/ — وإن رفض الجوال الإذن فافتح إعدادات Safari ← الميكروفون ← اسمح.</p>
  <p class="small mute">${e && e.name ? 'سبب المتصفح: ' + esc(e.name) : ''}</p>
  <div class="row"><button class="btn pri" data-diag>فحص جهازي</button></div>
  <details><summary>بديل مؤقت: تحليل مقطع مسجّل</summary><p class="small">إن احتجت الآن فقط: اختر مقطعاً صوتياً لك، فيتحرك خطّك فوق المقام أثناء إعادة تشغيله.</p><label class="btn" for="fUp">اختر مقطعاً</label></details>`);
}
// ٧٫٠ وضع الحفظ: نص الآية المكتوب يُطمس، ويُكشف بلمسه
// مستويات الحفظ: ١ أول حرف من كل كلمة، ٢ إخفاء كلمة وإظهار كلمة، ٣ إخفاء الكل
const MEMO = [[0, 'بلا إخفاء'], [1, 'أول حرف'], [2, 'كلمة وكلمة'], [3, 'إخفاء الكل']];
function memoHead(w) { const M = '[\\u064B-\\u065F\\u0670\\u06D6-\\u06ED]*', m = String(w).match(new RegExp('^([اٱ]' + M + 'ل' + M + ')?[^\\u064B-\\u065F\\u0670\\u06D6-\\u06ED]' + M)); const h = m ? m[0] : String(w).slice(0, 1); return /[اأإآٱءدذرزوؤة][\u064B-\u065F\u0670\u06D6-\u06ED]*$/.test(h) || h === w ? h : h + 'ـ'; } // أول حرف (ومعه «ال» إن وُجدت)
function memoAyah() { tjUI(); const e = $('#ayahText'); if (!e) return; const on = !!S.memo && T.src === 'qari'; const r = $('#memoLv'); if (r) r.innerHTML = MEMO.map(([v, l]) => `<button class="chip ${S.memo === v ? 'on' : ''}" data-memo="${v}">${l}</button>`).join(''); e.classList.toggle('memo', on); e.classList.remove('peek'); }
// ٧٫٠ تقويم آخر ٣٠ يوماً: الخانة الملوّنة يوم تدرّبت فيه، والرقم دقائق التصويت
function renderCal() { const box = $('#calBox'); if (!box) return; const d = new Date(); d.setDate(d.getDate() - 29); const cells = []; let days = 0, mins = 0;
  for (let i = 0; i < 30; i++) { const k = dayKey(d), on = S.days.includes(k), m = Math.round((S.dayMin[k] || 0) / 60), ds = !!(S.dsLog && S.dsLog[k]); if (on) days++; mins += m; cells.push(`<i class="${on ? 'on' : ''}${ds ? ' ds' : ''}${i === 29 ? ' today' : ''}" title="${AR_DIG(d.getDate())}/${AR_DIG(d.getMonth() + 1)}${m ? '، ' + AR_DIG(m) + ' دقيقة' : ''}${ds ? '، جلسة اليوم' : ''}">${m ? AR_DIG(m) : AR_DIG(d.getDate())}</i>`); d.setDate(d.getDate() + 1); }
  box.innerHTML = `<summary>أيام تدريبك (آخر ٣٠ يوماً): ${AR_DIG(days)} ${days === 1 ? 'يوم' : 'أيام'}، ${AR_DIG(mins)} دقيقة تصويت</summary><div class="cal">${cells.join('')}</div><p class="small mute" style="margin:6px 0 0">الخانة الملوّنة يوم تدرّبت فيه، والرقم فيها دقائق التصويت، وإلا فرقم اليوم من الشهر. والخط تحت الخانة: أتممت فيه جلسة اليوم.</p>`; }
function markDay() { const d = new Date(); const k = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); if (!S.days.includes(k)) { S.days.push(k); if (S.days.length > 90) S.days.shift(); Store.save(); renderLessons(); } }
function streak() { let n = 0; const d = new Date(); const key = x => x.getFullYear() + '-' + (x.getMonth() + 1) + '-' + x.getDate(); if (!S.days.includes(key(d))) d.setDate(d.getDate() - 1); while (S.days.includes(key(d))) { n++; d.setDate(d.getDate() - 1); } return n; }
/* ===== التقرير: محوران مقيسان (الصوت والنغم) ومحور غير مقيس (أ٨) ===== */
const UNMEASURED = 'النص (التجويد والوقف، ٥٠–٦٠٪ من الدرجة في اللوائح): غير مقيس، يُعرض على شيخ.';
function report(parts) { return `<div class="axes"><h3>الصوت والنغم: المقيس</h3>${parts.filter(Boolean).join('')}<p class="small unm" data-unmeasured>${UNMEASURED}</p></div>`; }
const dname = c => esc(degName(T.m, c) || westName(T.m.tonicAbs + c));
function offHtml(voice) {
  const ev = AN.offEvents(voice, T.m); T.lastOff = ev;
  return ev.length ? `<p class="small" data-off="${ev.length}"><b>النشاز:</b> ${AR_DIG(ev.length)} (نغمة مستقرة ربع ثانية فأكثر خارج سماحية أقرب درجة)</p><ul class="small evs">${ev.slice(0, 8).map(e => `<li>عند ${fmt1(e.t)} ث: ${sgn(e.dev)} سنت عن ${dname(e.deg)}</li>`).join('')}</ul>`
    : '<p class="small" data-off="0"><b>النشاز:</b> لا شيء؛ لم تثبت نغمة ربع ثانية خارج سماحية الدرجات.</p>';
}
function vibHtml(raw, refRaw) { const v = AN.vib(raw); T.lastVib = v; let x = ''; if (refRaw !== undefined) { const rv = AN.vib(refRaw); T.lastVibRef = rv; x = `، وعند القارئ: ${AN.vibText(rv)}`; } return `<p class="small" data-vib><b>الاهتزاز على المدود:</b> ${AN.vibText(v)}${x}</p>`; }
function strainHtml(voice) { const f = AN.strain(voice.map(p => p.cAbs), rangeTopHz()); T.lastStrain = f; return f != null && f > 0.2 ? `<p class="note v small" data-strain><b>اخفض القرار:</b> ${AR_DIG(Math.round(f * 100))}٪ من صوتك كان في أعلى ٢٠٠ سنت من مداك المقيس، والتكلّف يُخصم عند الحكّام.</p>` : ''; }
function visHtml(s, pct) {
  const V = S.vis[s.visKey] = S.vis[s.visKey] || {}; if (s.hidden) V.wo = pct; else V.w = pct; T.lastVis = { w: V.w, wo: V.wo, hidden: !!s.hidden };
  return `<p class="small" data-vis>${s.hidden ? '<b>كانت هذه محاولة بلا خط صوت</b> لتثبيت التعلّم. ' : ''}الدقة مع خط الصوت: <b>${V.w == null ? '—' : AR_DIG(V.w) + '٪'}</b>، بلا خط: <b>${V.wo == null ? '—' : AR_DIG(V.wo) + '٪'}</b>${V.wo == null ? ' (تأتي في المحاولة الثالثة)' : ''}</p>`;
}
function layersHtml(per, voice) {
  const m = T.m, A = m.asc, g = m.ghammaz ?? 3, J = A[A.length - 1];
  if (T.kind === 'tabaqat') {
    const hl = AN.holds(voice, 0.5, 60), tol = TOL[S.tol];
    const L = [[0, 'القرار'], [A[g], 'الغمّاز'], [J, 'الجواب']].map(([c, nm]) => ({ c, nm, ok: hl.some(h => Math.abs(h.c - c) <= tol) }));
    const n = L.filter(x => x.ok).length; T.lastLayers = { n, all: n === 3, L };
    return `<p data-layers="${n}">الطبقات المُصابة: <b>${AR_DIG(n)} ${n === 3 ? '✓' : '✗'}</b> — ${L.map(x => `${x.nm} ${dname(x.c)} (${sgn(x.c)}) ${x.ok ? '✓' : '✗'}`).join('، ')}</p>`;
  }
  const meds = per.map(n => { const a = (n.s0 ?? n.t0) + 0.15, fr = voice.filter(p => p.c != null && p.t >= a && p.t <= n.t1).map(p => p.c); return fr.length ? median(fr) : null; });
  const vals = meds.filter(x => x != null), k = vals.length ? meds.indexOf(Math.max(...vals)) : 0;
  const rising = meds.slice(0, k + 1).every((v, i, a) => v != null && (i === 0 || v > a[i - 1])), falling = meds.slice(k).every((v, i, a) => v != null && (i === 0 || v < a[i - 1]));
  const last = meds[meds.length - 1], lastOK = last != null && Math.abs(last) <= 25; T.lastStages = { meds, rising, falling, lastOK, peak: k };
  const lab = (n, i) => i === per.length - 1 ? 'القرار' : i > k ? 'النزول' : n.c === 0 ? 'القرار' : n.c === A[g] ? 'النوا' : n.c === J ? 'الجواب' : n.c === J + 1200 ? 'جواب الجواب' : '';
  return `<p data-stages>مراحل السلّم: ${per.map((n, i) => `${lab(n, i)} ${meds[i] == null ? '—' : sgn(meds[i]) + '¢'}`).join(' ← ')}</p><p class="small">${rising && falling ? 'يصعد ثم ينزل ✓' : 'لم يصعد ثم ينزل بانتظام ✗'}، ${lastOK ? 'الأخيرة على القرار ✓' : 'الأخيرة بعيدة عن القرار ✗'}</p>${jjOK(m) ? '' : '<p class="small mute">أُسقط جواب الجواب لأنه فوق مداك المقيس أو لم يُقَس مداك بعد (اختياري).</p>'}`;
}
function showScore(r, ctx = {}) {
  markDay();
  const pct = Math.round(r.score * 100), voice = ctx.voice || [];
  const verdict = pct >= 80 ? 'أداء متقن' : pct >= 60 ? 'جيد، أعد مرة لتثبيته' : pct >= 35 ? 'بداية طيبة؛ ركّز على الدرجات المعلَّمة' : 'استمع مرة أخرى ثم قلّد ببطء';
  const byDeg = {};
  r.per.forEach(n => { if (n.dev == null) return; (byDeg[n.c] = byDeg[n.c] || []).push(n.dev); });
  const rows = Object.keys(byDeg).map(Number).sort((a, b) => a - b).map(c => {
    const dv = Math.round(median(byDeg[c])); const pos = clamp(50 + dv / 2, 3, 97);
    const word = okAt(T.m, c, c + dv) ? 'مضبوطة' : dv > 0 ? 'أعلى' : 'أخفض';
    return `<div class="dev"><span>${dname(c)}</span><span class="track" style="direction:ltr"><i style="left:calc(${pos}% - 5px);transform:none"></i></span><span class="v">${dv > 0 ? '+' : ''}${dv}¢ ${word}</span></div>`;
  }).join('');
  const key = T.m.id + ':' + T.kind; const best = Math.max(S.best[key] || 0, pct); S.best[key] = best;
  T.lastScore = { pct, per: r.per.map(n => ({ c: n.c, hit: n.hit, dev: n.dev, ok: n.hit >= 0.5 })) };
  const parts = [];
  if (T.kind === 'tabaqat' || T.kind === 'tabaqatMY') parts.push(layersHtml(r.per, voice));
  if (r.per.length && r.per[r.per.length - 1].c === 0) { const fc = AN.finale(voice); T.lastFinale = fc; parts.push(AN.finaleHtml(fc)); }
  parts.push(offHtml(voice), vibHtml(ctx.raw), strainHtml(voice));
  if (ctx.s && ctx.s.visKey) parts.push(visHtml(ctx.s, pct));
  if (T.kind === 'qafla' && T.m.qafla) parts.push(`<p class="small"><span class="tag">${esc(T.m.qafla.label)}</span></p>`);
  $('#result').innerHTML = `<div class="card"><div class="score"><b>${AR_DIG(pct)}٪</b><div><div style="font-weight:600">${verdict}</div><div class="small mute">${esc(T.m.name)}، ${esc(EXN[T.kind])}، أفضل نتيجة ${AR_DIG(best)}٪</div></div></div>
   ${rows ? `<p class="small mute" style="margin-top:10px">انحرافك عن كل درجة (بالسنت؛ ١٠٠ سنت = نصف تون، ٥٠ = ربع تون). اليسار أخفض واليمين أعلى. والدرجة المميِّزة سماحيتها ±${AR_DIG(Math.min(TOL[S.tol], TOL_DIST))}:</p><div class="devs">${rows}</div>` : '<p class="small mute">لم أسمع صوتاً واضحاً. اقترب من الميكروفون وقلّل الضجيج.</p>'}
   ${report(parts)}</div>`;
  if (DS.on && DS_ST[DS.st][0] === 'scale' && T.m.id === DS.m && T.kind === 'scale') DS.res.scale = Math.max(DS.res.scale || 0, pct);
  lessonProgress(pct); Store.save();
}

/* ================= قلّد القارئ ================= */
function refNear(ref, t, c, win = 0.3) {
  let lo = 0, hi = ref.length - 1; while (lo < hi) { const md = (lo + hi) >> 1; if (ref[md].t < t) lo = md + 1; else hi = md; }
  let best = null, bd = 1e9; const span = Math.ceil(win / 0.02) + 2; for (let i = Math.max(0, lo - span); i <= Math.min(ref.length - 1, lo + span); i++) { const p = ref[i]; if (p.c == null || Math.abs(p.t - t) > win) continue; const dv = Math.abs(foldNear(c, p.c) - p.c); if (dv < bd) { bd = dv; best = p.c; } }
  return best;
}
function breathResult(s) {
  markDay(); const sec = s.bStart == null ? 0 : Math.max(0, s.bLast - s.bStart);
  // خ٩: ثلاث محاولات بينها دقيقة، وتُعتمد أطولها
  const now = Date.now(); let B = S.breathSet; if (!B || !Array.isArray(B.list) || B.list.length >= 3 || now - B.last > 30 * 60000) B = { list: [], last: 0 };
  B.list.push(Math.round(sec * 100) / 100); B.last = now; S.breathSet = B;
  const best = Math.max(...B.list), n = B.list.length; S.best.breath = Math.max(S.best.breath || 0, best); Store.save();
  T.lastBreath = { sec, list: B.list.slice(), best, n };
  $('#result').innerHTML = `<div class="card"><div class="score"><b>${fmt1(best)}</b><div><div style="font-weight:600">ثانية: تُعتمد أطول المحاولات الثلاث</div><div class="small mute">هذه المحاولة ${fmt1(sec)} ث، المحاولة ${AR_DIG(n)} من ٣، محاولاتك: ${B.list.map(fmt1).join('، ')}</div></div></div>
   ${report(['<p class="small">يُحسب الصوت المتصل وحده: انقطاع ٠٫٣ ث ينهي المحاولة، فلا يُحسب الشهيق الخاطف.</p>'])}
   <p class="small" style="margin-top:8px">النفَس الطويل يمكّنك من إتمام الآية دون قطع في غير موضع الوقف. زد المدة تدريجياً، ولا تُجهد صوتك.</p>
   <div class="row">${n < 3 ? '<button class="btn voice" data-again id="bBreathNext" disabled>المحاولة التالية بعد دقيقة</button>' : '<button class="btn voice" data-again>ابدأ مجموعة جديدة</button>'}</div></div>`;
  if (n < 3) { clearInterval(breathResult.h); breathResult.h = setInterval(() => { const b = $('#bBreathNext'); if (!b) return clearInterval(breathResult.h); const w = Math.ceil(60 - (Date.now() - B.last) / 1000); if (w <= 0) { b.disabled = false; b.textContent = 'المحاولة ' + AR_DIG(n + 1) + ' من ٣'; clearInterval(breathResult.h); } else b.textContent = 'استرح: المحاولة التالية بعد ' + AR_DIG(w) + ' ث'; }, 1000); }
  lessonProgress(Math.min(100, best * 10));
}
// ب٤: تمرين ٢:٤:٦ — النسبة وحدها، بلا ثابت زمني
function maddResult(s) {
  markDay(); const rs = pauseRuns(s, Infinity, true).slice(0, 3), sp = SPEEDS.find(x => x[0] === S.speed) || SPEEDS[1]; let body; T.lastMadd = null;
  if (rs.length < 3) body = `<p><b>سمعت ${AR_DIG(rs.length)} من ثلاثة مقاطع.</b> قل «قَا» ثلاث مرات تفصل بينها وقفة واضحة.</p>`;
  else {
    const [d2, d4, d6] = rs.map(rdur), r4 = d4 / d2, r6 = d6 / d2, ok4 = Math.abs(r4 / 2 - 1) <= 0.15, ok6 = Math.abs(r6 / 3 - 1) <= 0.15, ok = ok4 && ok6;
    S.maddCal[String(S.speed)] = { d2, d4, d6, r4, r6, ok, at: Date.now() }; T.lastMadd = { d2, d4, d6, r4, r6, ok };
    body = `<div class="score"><b>${ok ? '✓' : '✗'}</b><div><div style="font-weight:600">${ok ? 'النسبتان ضمن ±١٥٪' : 'خارج ±١٥٪: أعد ببطء وعُدّ الحركات بأصابعك'}</div><div class="small mute"><span class="tag">تمرين زمن</span> السرعة: ${sp[1]}</div></div></div>
     <p data-madd246>القصر في معايرتك d٢ = ${fmt2(d2)} ث (مقياسك أنت لا معيار)، d٤/d٢ = <b>${fmt2(r4)}</b> ${ok4 ? '✓' : '✗'} (المطلوب ٢)، d٦/d٢ = <b>${fmt2(r6)}</b> ${ok6 ? '✓' : '✗'} (المطلوب ٣)</p>`;
  }
  const cal = SPEEDS.map(([v, l]) => { const c = S.maddCal[String(v)]; return `${l}: ${c ? (c.ok ? '✓ ' : '✗ ') + fmt2(c.r4) + ' و' + fmt2(c.r6) : '—'}`; }).join('، ');
  $('#result').innerHTML = `<div class="card">${body}${report([`<p class="small">معايرتك بالسرعات الثلاث: ${cal}</p>`, '<p class="small mute">يُستعمل أطول d٦ في معايرتك للتنبيه عند الوقف في التلاوة: «أطول من أقصى مدّ في معايرتك» إن زاد المقطع على ١٫٣ منه.</p>'])}${maddNote()}<div class="row" style="margin-top:8px"><button class="btn voice" data-again>أعد التمرين</button></div></div>`;
  Store.save(); lessonProgress(T.lastMadd && T.lastMadd.ok ? 100 : 0);
}
function renderPauses() {
  const b = $('#pauseBox'); if (!b) return; const W = T.pauseWarn || [], I = T.pauseInfo || {};
  b.innerHTML = `<p class="small" data-pauses>وقفاتك داخل الآية: ${AR_DIG(I.user || 0)}، وقفات القارئ: ${AR_DIG(I.ref || 0)}</p>` + (W.length
    ? `<ul class="small evs">${W.map(w => `<li data-pwarn style="color:var(--ver)">وقفة داخل آية: راجع الوقف — عند ${fmt1(w.t)} ث (${fmt1(w.d)} ث)</li>`).join('')}</ul><button class="chip" data-cough>سعال: ألغِ آخر تنبيه</button><p class="small mute">يُعفى عن الوقف الاضطراري لضيق نفَس أو سعال.</p>`
    : '<p class="small" data-pwarn-none>لا وقفة داخل الآية في غير موضع وقف القارئ.</p>');
}
function qariResult(s) { if (IS_LOCAL) window.__last = s;
  markDay(); const tol = TOL[S.tol]; let n = 0, ok = 0, rv = 0, cov = 0;
  // نبحث عن أفضل تأخّر زمني (من يقلّد يتأخر عادة) وأفضل فرق طبقة، ثم نقيس المطابقة
  const tv = p => s.followQ && p.rt != null ? p.rt : p.t;
  const vv = s.voice.filter(p => p.c != null && p.t >= 0).map(p => ({ ...p, t: tv(p) })); let best = { sc: -1, devs: [], koff: 0, lag: 0 };
  for (let lag = -1.5; lag <= 1.51; lag += 0.1) {
    const devs = []; for (const p of vv) { const r = refNear(s.ref, p.t - lag, p.c); if (r != null) devs.push(foldNear(p.c, r) - r); }
    if (devs.length < 10) continue; const k = clamp(median(devs), -300, 300); const sc = devs.filter(v => Math.abs(v - k) <= tol).length;
    if (sc > best.sc) best = { sc, devs, koff: k, lag };
  }
  const koff = best.koff; n = best.devs.length; ok = Math.max(0, best.sc);
  const uv = s.voice.filter(p => p.c != null).map(tv);
  for (const p of s.ref) { if (p.c == null) continue; rv++; let lo = 0, hi = uv.length - 1; while (lo < hi) { const md = (lo + hi) >> 1; if (uv[md] < p.t) lo = md + 1; else hi = md; } if (uv.length && (Math.abs(uv[lo] - p.t) < 0.3 || (lo > 0 && Math.abs(uv[lo - 1] - p.t) < 0.3))) cov++; }
  const acc = n ? Math.round(ok / n * 100) : 0, cv = rv ? Math.round(cov / rv * 100) : 0;
  const verdict = acc >= 75 ? 'تقليد متقن' : acc >= 55 ? 'قريب من القارئ، أعد لتثبيته' : acc >= 30 ? 'بداية طيبة: استمع مرة أخرى وركّز على مواضع المدّ' : 'استمع للقارئ عدة مرات، ثم قلّد مقطعاً قصيراً';
  const q = T.qari || {}, [, suN, ayN] = String(q.key || '').split(':').map(Number), su = QURAN.find(x => x.n === suN);
  const runs = validRuns(s), pr = pauseRuns(s, Infinity, true);
  // ب٦: الوقفة صمت ٣٠٠ م ث فأكثر، تُقارن بوقفات القارئ في الآية نفسها
  const uP = AN.pauses(runs, 0.3), rRuns = AN.runs(s.ref, 0.06), rP = AN.pauses(rRuns, 0.3); let warns = [];
  if (runs.length && rRuns.length) {
    const u0 = runs[0].t0, u1 = runs[runs.length - 1].t1, r0 = rRuns[0].t0, r1 = rRuns[rRuns.length - 1].t1, k = (r1 - r0) / Math.max(0.2, u1 - u0);
    warns = uP.filter(p => { const rm = r0 + ((p.t0 + p.t1) / 2 - u0) * k; return !rP.some(x => rm >= x.t0 - 0.7 && rm <= x.t1 + 0.7); }).map(p => ({ t: p.t0, d: p.t1 - p.t0 }));
  }
  T.pauseWarn = warns; T.pauseInfo = { user: uP.length, ref: rP.length };
  // ب٣: اتساق المدود في رؤوس الآي (الفاتحة والناس) عبر آيات الجلسة
  let consist = ''; T.lastConsist = null;
  if (suN === 1 || suN === 114) {
    if (!maddOK()) consist = `<p class="small" data-consist="off"><b>اتساق المدود في رؤوس الآي:</b> معطّل، لأن ${maddOffWhy()}.</p>`;
    else if (pr.length) {
      const head = pr[pr.length - 1], L = (T.maddSess[suN] = (T.maddSess[suN] || []).filter(x => x.k !== ayN)); L.push({ k: ayN, d: rdur(head) }); L.sort((a, b) => a.k - b.k);
      if (L.length >= 3) { const C = AN.consistency(L); T.lastConsist = C;
        consist = `<div data-consist="on"><p class="small"><b>اتساق المدود في رؤوس الآي (${esc(su ? su.name : '')})</b>: تسوية العوارض بينها، لا مقدار، معامل الاختلاف ${AR_DIG(Math.round(C.cv * 100))}٪</p><ul class="small evs">${C.items.map(x => `<li ${x.flag ? 'data-flag style="color:var(--ver)"' : ''}>رأس الآية ${AR_DIG(x.k)}: ${fmt2(x.r)} من الوسيط${x.flag ? ' — <b>يحيد عن الوسيط أكثر من ١٥٪</b>' : ''}</li>`).join('')}</ul></div>`; }
      else consist = `<p class="small" data-consist="wait"><b>اتساق المدود في رؤوس الآي:</b> سجّلتَ ${AR_DIG(L.length)} من رؤوس الآي في هذه الجلسة، ويظهر الاتساق بعد ثلاثة.</p>`;
    }
    consist += '<p class="small mute">الروم يردّ العارض إلى حركتين.</p>';
    // ب٤ (م٢ المراجعة): تنبيه التمطيط في رأس الآية فقط، بالنسبة إلى أقصى مدّ في معايرتك وإلى مدّ القارئ في الرأس نفسه
    if (maddOK() && pr.length) {
      const head = pr[pr.length - 1], d = rdur(head), d6 = maxD6(), rr = AN.runs(s.ref, 0.06), rh = rr.length ? rr[rr.length - 1].t1 - rr[rr.length - 1].t0 : null;
      if (d6) { const lng = d / d6 > 1.3 && (!rh || d / rh > 1.3); if (lng) s.longs.push({ t: head.t0, d }); T.lastLong = { d, d6, rh, lng };
        consist += `<p class="small" data-long="${lng ? 1 : 0}"${lng ? ' style="color:var(--ver)"' : ''}>${lng ? '<b>أطول من أقصى مدّ في معايرتك</b> في رأس هذه الآية، وأطول من مدّ القارئ فيه' : 'مدّ رأس الآية لم يتجاوز أقصى مدّ في معايرتك'}${rh ? `، ونسبته إلى مدّ القارئ ${fmt2(d / rh)}` : ''}.</p>`; }
      else consist += '<p class="small mute" data-long="none">لم تُعاير مدّاتك بعد بتمرين ٢:٤:٦، فلا تنبيه على التمطيط.</p>';
    }
  }
  // ج٣: آخر درجة مستقرة عند القارئ وعندك، والفرق بالسنت
  const lastMode = q.mode === 'last', rFin = q.segs && q.segs.length ? (lastMode ? 0 : q.segs[q.segs.length - 1].c - q.tonicAbs) : null, uFin = AN.finale(s.voice); let qfl = ''; T.lastQafla = null;
  if (rFin != null && uFin != null) {
    const diff = uFin - rFin, nm = c => dname(nearestDeg(T.m, c)); T.lastQafla = { r: rFin, u: uFin, diff, mode: q.mode };
    T.qflSess = T.qflSess.filter(x => x.key !== q.key); T.qflSess.push({ key: q.key, k: ayN, r: rFin, u: uFin, diff });
    qfl = (lastMode ? `<p class="small" data-qafla="last"><b>القفلة:</b> القرار المعتمد هنا آخر نغمة القارئ، فقفلته هي قراره نفسه. فنقارن قفلتك بقراره: آخر درجة مستقرة عندك ${nm(uFin)} (${sgn(uFin)}¢ من قرار القارئ المنقول إلى قرارك، بعد فرق الطبقة) — الفرق <b>${sgn(diff)} سنت</b></p>`
      : `<p class="small" data-qafla="${q.mode}"><b>القفلة:</b> آخر درجة مستقرة عند القارئ ${nm(rFin)} (${sgn(rFin)}¢ من ${q.mode === 'est' ? 'القرار المقدَّر لتلاوته' : 'قراره'}) — وعندك ${nm(uFin)} (${sgn(uFin)}¢ من قرارك بعد فرق الطبقة) — الفرق <b>${sgn(diff)} سنت</b></p>`)
      + (T.qflSess.length > 1 ? `<p class="small mute">قفلات هذه الجلسة: ${T.qflSess.map(x => `الآية ${AR_DIG(x.k)}: ${sgn(x.diff)}`).join('، ')}</p>` : '');
  }
  const parts = [qfl, '<div id="pauseBox"></div>', consist, vibHtml(s.rawTr, q.rawRef || null), strainHtml(s.voice), s.visKey ? visHtml(s, acc) : '', /مدّ/.test(verdict) || consist ? maddNote() : ''];
  $('#result').innerHTML = `<div class="card"><div class="score"><b>${AR_DIG(acc)}٪</b><div><div style="font-weight:600">${verdict}</div><div class="small mute">مطابقة خطّك لخط القارئ، غطّيت ${AR_DIG(cv)}٪ من تلاوته</div></div></div>
   ${Math.abs(koff) > 40 ? `<p class="small" style="margin-top:6px">قرأتَ ${koff > 0 ? 'أعلى' : 'أخفض'} من قرارك بنحو ${AR_DIG(Math.round(Math.abs(koff)))} سنت، فقارنتُ شكل لحنك بلحن القارئ بعد هذا الفرق.</p>` : ''}
   <p class="small mute" style="margin-top:8px">الخط الأزرق ذو الأسهم لحن القارئ منقولاً إلى قرارك، وخطّك الرفيع عليه: أخضر حيث وافقته، وبرتقالي حيث قاربته، وأحمر حيث خالفته.</p>
   ${report(parts)}
   <div class="row" style="margin-top:8px"><button class="btn voice" data-again>أعد التقليد</button><button class="btn" data-qlisten>▶ استمع للقارئ مرة أخرى</button>${s.rec ? '<button class="btn" id="bHearMe" hidden>اسمع أداءك مع اللوحة</button>' : ''}</div></div>`;
  renderPauses();
  S.best['qari:' + (T.qari && T.qari.key)] = Math.max(S.best['qari:' + (T.qari && T.qari.key)] || 0, acc); Store.save();
  if (pending) { const l = lessonList()[pending.i], st = l.steps[pending.k]; if (st.a === 'qari' && acc >= (st.pass || 45)) { S.done[l.id + ':' + pending.k] = true; toast('أحسنت! أُنجزت خطوة «' + st.t + '»'); pending = null; renderLessons(); Store.save(); } }
  if (DS.on && DS_ST[DS.st][0] === 'ayah') DS.res.ayah = Math.max(DS.res.ayah || 0, acc);
  if (T.seq && T.seq.mode === 'live') seqStep({ acc, cv }, !!s.natural);
}
const pad3 = n => String(n).padStart(3, '0');
const QURAN = [
  { n: 1, name: 'الفاتحة', count: 7, off: 0 }, { n: 19, name: 'مريم (١–٣)', count: 3, off: 2250 }, { n: 56, name: 'الواقعة (١–٣)', count: 3, off: 4979 }, { n: 88, name: 'الغاشية', count: 26, off: 5967 },
  { n: 103, name: 'العصر', count: 3, off: 6176 }, { n: 108, name: 'الكوثر', count: 3, off: 6204 }, { n: 112, name: 'الإخلاص', count: 4, off: 6221 },
  { n: 113, name: 'الفلق', count: 5, off: 6225 }, { n: 114, name: 'الناس', count: 6, off: 6230 }];
const RECITERS = [
  { id: 'basit', name: 'عبد الباسط عبد الصمد (مجوّد)', ea: 'Abdul_Basit_Mujawwad_128kbps', qc: ['Abdul ?Bas[ie]t', 'Mujawwad'] },
  { id: 'minshawi', name: 'محمد صديق المنشاوي (مجوّد)', ea: 'Minshawy_Mujawwad_64kbps', isl: ['64', 'ar.minshawimujawwad'], qc: ['Minsh[ae]wi', 'Mujawwad'] },
  { id: 'husary', name: 'محمود خليل الحصري (مجوّد)', ea: 'Husary_Mujawwad_64kbps', isl: ['64', 'ar.husarymujawwad'] },
  { id: 'mustafa', name: 'مصطفى إسماعيل (بعض الآيات قد لا تتوفر)', ea: 'Mustafa_Ismail_48kbps' },
  { id: 'basitm', name: 'عبد الباسط (مرتّل)', ea: 'Abdul_Basit_Murattal_64kbps' },
  { id: 'husarym', name: 'الحصري (المصحف المعلّم، للمبتدئ)', ea: 'Husary_Muallim_128kbps', qc: ['Hus[ae]ry', 'Mu.?allim'] }];
// ٦٫٣: نسخة من الملفات على الموقع نفسه أولاً (لا تحتاج CORS؛ يجلبها سير عمل GitHub من audio_manifest.txt)، ثم المصادر الخارجية
const LOCAL_AUDIO = new Set(['basit', 'minshawi', 'husarym']);
const localUrl = (rc, su, a) => `audio/${rc.id}/${pad3(su.n)}${pad3(a)}.mp3`;
function extUrls(rc, su, a) { const u = [`https://everyayah.com/data/${rc.ea}/${pad3(su.n)}${pad3(a)}.mp3`]; if (rc.isl) u.push(`https://cdn.islamic.network/quran/audio/${rc.isl[0]}/${rc.isl[1]}/${su.off + a}.mp3`); return u; }
function ayahUrls(rc, su, a) { return [localUrl(rc, su, a), ...extUrls(rc, su, a)]; }
// ٦٫٦: audio/{id}/segments_{SSS}.json من سير العمل: {"SSSAAA": [[رقم الكلمة، بداية م ث، نهاية م ث], ...]}
const WSEG = new Map();
function loadSegs(rc, su) {
  const k = rc.id + ':' + su.n;
  if (!WSEG.has(k)) WSEG.set(k, !LOCAL_AUDIO.has(rc.id) ? Promise.resolve(null) : Promise.all(['words', 'segments'].map(n => fetch(`audio/${rc.id}/${n}_${pad3(su.n)}.json`).then(r => r.ok ? r.json() : r.status === 404 ? null : Promise.reject(r.status)).then(j => j && typeof j === 'object' && !Array.isArray(j) ? j : null).catch(() => undefined))).then(([w, g]) => { if (w === undefined || g === undefined || (!w && !g)) WSEG.delete(k); return w || g ? { w: w || {}, g: g || {} } : null; })); // ٨٫٤: words_ (محاذاة آلية لكل كلمة) تغلب segments_ (توقيتات المصدر)
  return WSEG.get(k);
}
const rcLabel = r => r.name + (LOCAL_AUDIO.has(r.id) ? '' : ' (قد لا يعمل)');
// تحميل الآية وفكّ ترميزها: يجرّب المصادر بالترتيب ويسجّل نتيجة كل محاولة؛ وما يصلح للتشغيل بلا تحليل: الملف المحلي إن وُجد، وإلا الخارجي
async function fetchAyah(urls, ms, onStep) {
  const tries = []; let buf = null, url = null, play = null;
  for (const u of urls) {
    const t0 = performance.now(), ctl = new AbortController(); let to = setTimeout(() => ctl.abort(), ms);
    try {
      const res = await fetch(u, { mode: 'cors', signal: ctl.signal }); if (!res.ok) throw new Error('http ' + res.status);
      clearTimeout(to); to = setTimeout(() => ctl.abort(), 90000); // مهلة أطول لتنزيل الملف نفسه على شبكة بطيئة
      const ab = await res.arrayBuffer(); clearTimeout(to); if (!play) play = u; onStep && onStep();
      buf = await new Promise((ok, no) => { const p = AE.init().decodeAudioData(ab, ok, no); if (p && p.then) p.then(ok, no); });
      url = u; tries.push({ u, ok: true, ms: Math.round(performance.now() - t0) }); break;
    } catch (e) { clearTimeout(to); tries.push({ u, ok: false, err: (e && (e.message || e.name)) || 'error' }); if (!/^audio\//.test(u)) logErr('ayah ' + u.replace(/^https:\/\/([^/]+).*/, '$1'), e); }
  }
  return { buf, url, tries, play: play || urls.find(u => !/^audio\//.test(u)) || urls[0] };
}
// نص الآية من مصدره (رواية حفص، الرسم العثماني من Tanzil عبر alquran.cloud) — لا يُكتب النص من الذاكرة
async function ayahText(su, a) {
  const k = 'ayah:' + (su.off + a); try { const c = localStorage.getItem(k); if (c) return a === 1 && su.n !== 1 && su.n !== 9 ? noBasmala(c) : c; } catch (e) { }
  try {
    const r = await fetch(`https://api.alquran.cloud/v1/ayah/${su.off + a}/quran-uthmani`); const j = await r.json(); let t = (j.data && j.data.text || '').replace(/﻿/g, '');
    if (a === 1 && su.n !== 1 && su.n !== 9) t = noBasmala(t);
    if (t) { try { localStorage.setItem(k, t); } catch (e) { } return t; }
  } catch (e) { }
  return '';
}
// ٧٫٢: تُحذف البسملة من أول السورة كما يحذفها مصدر ألوان التجويد: الكلمة الأولى بهيكلها (قد تحمل شدة أو تنويناً من وصل ما قبلها، كما في ٩٥:١) والبقية حرفاً بحرف
const BASM = '\u0628\u0650\u0633\u0652\u0645\u0650 \u0671\u0644\u0644\u0651\u064E\u0647\u0650 \u0671\u0644\u0631\u0651\u064E\u062D\u0652\u0645\u064E\u0670\u0646\u0650 \u0671\u0644\u0631\u0651\u064E\u062D\u0650\u064A\u0645\u0650' /* بسملة الفاتحة كما في نص تنزيل (الشدة قبل الفتحة) */, skel = w => w.replace(/[ً-ْ]/g, '');
function noBasmala(t) { const i = t.indexOf(' '), rest = BASM.slice(BASM.indexOf(' ') + 1); return i > 0 && skel(t.slice(0, i)) === skel(BASM.slice(0, BASM.indexOf(' '))) && t.startsWith(rest + ' ', i + 1) ? t.slice(i + 1 + rest.length + 1) : t; }

// ===== ٧٫٢: نص الآية ملوّناً بأحكام التجويد =====
// البيانات من مستودع Quran-Lab/quran-g2p (رخصة NPL-1.3: مجانية ولا تُباع)، مثبّتة على إيداع بعينه لتثبت مواضع الحروف. تُنزَّل من مصدرها عند أول استعمال
// وتُحفظ على الجهاز وحده، ولا تُرفع إلى مستودع التطبيق. المواضع بالحرف في نص تنزيل العثماني ١٫١ (ويتحقق التطبيق من بصمته)؛ يُطابق نصّه بنص الآية المعروض،
// وتُنقل المواضع إن اختلف النصان اختلافاً يسيراً، ولا يُلوَّن إن كثر الاختلاف.
const TJ_SRC = 'https://raw.githubusercontent.com/Quran-Lab/quran-g2p/61d88584bfae933c788bd26de4494421933a6c07/', TJ_SHA = 'bf4f57b968d03f4131c070b1e285da9be0e0a108a21c910e872801ca273312c8';
const TJ_CATS = [ // بترتيب الغلبة عند التداخل: اللاحق يغلب السابق (المد اللازم آخراً: في «الٓمٓ» يغلب الإدغامَ والغنةَ على الحرف نفسه)
  ['mj', 'مد جائز وفرعي', 'المنفصل، والعارض للسكون، واللين، والبدل، والعوض، والصلة الكبرى', ['R186_MUNFASIL', 'R189_AARED', 'R190_LEEN', 'R181_BADAL', 'R121_MADD_EWAD', 'R184_SILAH_KUBRA']],
  ['mw', 'المد المتصل', '', ['R185_MUTTASIL', 'R185_MUTTASIL_WAQF']],
  ['qa', 'القلقلة', '', ['R200_QALQALAH_SUGHRA', 'R201_QALQALAH_KUBRA', 'R202_QALQALAH_AKBAR']],
  ['gh', 'الغنة', 'النون والميم المشددتان', ['R170_GHUNNA_MUSHADDADAH']],
  ['id', 'الإدغام', 'بغنة وبلا غنة، والمثلين والشمسي', ['R141_IDGHAM_GHUNNA', 'R141_IDGHAM_GHUNNA_NAQIS', 'R142_IDGHAM_BILA_GHUNNA', 'R133_R160_IDGHAM_KAMIL', 'R160_MUTAMATHILAYN']],
  ['ik', 'الإخفاء', 'الحقيقي والشفوي', ['R144_IKHFA', 'R150_IKHFA_SHAFAWI']],
  ['iq', 'الإقلاب', '', ['R143_IQLAB']],
  ['ml', 'المد اللازم', '', ['R187_LAZIM_MUTHAQQAL', 'R187_R188_LAZIM', 'R188_AIN_LEEN_LAZIM']],
];
const TJ_MARK = /[ً-ٰٟۖ-ۭ]/;
// مطابقة نصين متقاربين: لكل حرف من a موضعه في b (أو ‎-1)؛ null إن كثر الاختلاف
function tjAlign(a, b) {
  const n = a.length, m = b.length, lim = Math.max(3, Math.round(n * 0.05)); if (Math.abs(n - m) > lim) return null;
  const D = new Uint16Array((n + 1) * (m + 1)), at = (i, j) => i * (m + 1) + j;
  for (let i = 0; i <= n; i++) D[at(i, 0)] = i; for (let j = 0; j <= m; j++) D[at(0, j)] = j;
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) D[at(i, j)] = Math.min(D[at(i - 1, j)] + 1, D[at(i, j - 1)] + 1, D[at(i - 1, j - 1)] + (a[i - 1] === b[j - 1] ? 0 : 1));
  if (D[at(n, m)] > lim) return null;
  const mp = new Int32Array(n).fill(-1); let i = n, j = m;
  while (i > 0 && j > 0) { const d = D[at(i, j)]; if (d === D[at(i - 1, j - 1)] + (a[i - 1] === b[j - 1] ? 0 : 1)) { mp[i - 1] = j - 1; i--; j--; } else if (d === D[at(i - 1, j)] + 1) i--; else j--; }
  return mp;
}
const TJ = {
  d: null, st: 'idle', p: null, err: '', _c: null, _ct: '', _wk: '', _w: null,
  ok() { return !!this.d; },
  need() {
    if (this.d || this.p || !S.tj) return this.p;
    this.st = 'load'; tjUI();
    return (this.p = this.load().then(d => { this.d = d; this.st = 'ok'; this._wk = ''; tjRefresh(); }, e => { this.st = 'err'; this.err = (e && e.message) || 'خطأ'; logErr('tajweed', e); }).finally(() => { this.p = null; tjUI(); }));
  },
  async load() {
    const c = await KV.get('tj1').catch(() => null); if (c && c.sha === TJ_SHA && c.spans && c.text) return c;
    const get = async (f, bin) => { const r = await fetch(TJ_SRC + f); if (!r.ok) throw new Error('HTTP ' + r.status); return bin ? r.arrayBuffer() : r.text(); };
    const [sp, tb] = await Promise.all([get('artifacts/spans/spans-tanzil.jsonl'), get('data/tanzil-uthmani.txt', true)]);
    // بصمة النص الذي حُسبت عليه المواضع
    if (crypto.subtle) { const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', tb))].map(x => x.toString(16).padStart(2, '0')).join(''); if (h !== TJ_SHA) throw new Error('بصمة النص لا تطابق'); }
    const text = {}; for (const ln of new TextDecoder().decode(tb).replace(/^﻿/, '').split('\n')) { const l = ln.trim(); if (!l || l[0] === '#') continue; const a = l.indexOf('|'), b = l.indexOf('|', a + 1); const su = +l.slice(0, a), ay = +l.slice(a + 1, b); let t = l.slice(b + 1); if (ay === 1 && su !== 1 && su !== 9) t = noBasmala(t); text[su + ':' + ay] = t; }
    const R = {}; TJ_CATS.forEach((c, i) => c[3].forEach(r => R[r] = i));
    const spans = {}; let man = null;
    for (const ln of sp.split('\n')) { if (!ln.trim()) continue; const o = JSON.parse(ln); if (o.manifest) { man = o.manifest; continue; } const a = []; for (const x of o.spans) if (R[x.rule] != null) a.push(R[x.rule], x.start, x.end); spans[o.surah + ':' + o.ayah] = a; }
    if (!man || man.edition_sha256 !== TJ_SHA || Object.keys(spans).length !== 6236) throw new Error('ملف المواضع غير المتوقع');
    const d = { sha: TJ_SHA, spans, text }; KV.set('tj1', d).catch(() => { }); return d;
  },
  // فئة كل حرف من النص المعروض (‎-1 بلا حكم)، والحرف وحركاته فئة واحدة؛ null إن لم يطابق نصُّ المصدر
  map(su, ay, t) {
    if (!this.d) return null; const k = su + ':' + ay, ref = this.d.text[k], sp = this.d.spans[k]; if (ref == null || !sp) return null;
    const mp = ref === t ? null : tjAlign(ref, t); if (ref !== t && !mp) return null;
    const cat = new Int8Array(t.length).fill(-1);
    for (let i = 0; i < sp.length; i += 3) for (let j = sp[i + 1]; j < sp[i + 2]; j++) { const x = mp ? mp[j] : j; if (x >= 0 && x < t.length && /\S/.test(t[x]) && sp[i] > cat[x]) cat[x] = sp[i]; }
    for (let i = 0; i < t.length;) { let j = i + 1; while (j < t.length && TJ_MARK.test(t[j])) j++; let c = -1; for (let x = i; x < j; x++) c = Math.max(c, cat[x]); cat.fill(c, i, j); i = j; }
    return cat;
  },
  html(su, ay, t) {
    const cat = S.tj ? this.map(su, ay, t) : null; if (!cat) return esc(t);
    let h = ''; for (let i = 0; i < t.length;) { const c = cat[i]; let j = i + 1; while (j < t.length && cat[j] === c) j++; const s = esc(t.slice(i, j)); h += c < 0 ? s : `<span class="tj tj-${TJ_CATS[c][0]}">${s}</span>`; i = j; }
    return h;
  },
  // مقاطع كل كلمة على اللوحة: [فئة، بداية، نهاية] بمواضع داخل الكلمة
  words(q) {
    if (!q || !q.text || !this.d) return null; const k = q.key + '|' + q.text; if (this._wk === k) return this._w;
    const [, s, a] = q.key.split(':'), cat = this.map(+s, +a, q.text); let out = null;
    if (cat) { out = []; let o = 0; for (const w of CT.words(q.text)) { let i = q.text.indexOf(w.w, o); if (i < 0) i = q.text.indexOf(w.w.split(' ')[0], o); const R = []; if (i >= 0) { for (let j = 0; j < w.w.length;) { const c = cat[i + j]; let e = j + 1; while (e < w.w.length && cat[i + e] === c) e++; if (c >= 0) R.push([c, j, e]); j = e; } o = i + w.w.length; } out.push(R); } }
    this._wk = k; this._w = out; return out;
  },
  cols() { const th = document.documentElement.dataset.theme + '|' + (matchMedia && matchMedia('(prefers-color-scheme: dark)').matches); if (!this._c || this._ct !== th) { const cv = Chart.cv, o = cv.style.color; this._c = TJ_CATS.map(c => { cv.style.color = `var(--tj-${c[0]})`; return getComputedStyle(cv).color; }); cv.style.color = o; this._ct = th; } return this._c; },
  // يُرسم الحكم فوق الكلمة المرسومة: الكلمة كاملة بلونه مقصوصة على موضع حروفه، فلا ينكسر وصل الحروف
  paint(g, w, i, x, y, tw, fs) {
    if (!S.tj) return; const W = this.words(T.qari), R = W && W[i]; if (!R || !R.length) return; const C = this.cols(), xr = x + tw / 2;
    const pw = n => n <= 0 ? 0 : n >= w.length ? tw : g.measureText(w.slice(0, n) + '‍').width;
    for (const [c, s, e] of R) { const a = pw(s), b = Math.min(tw, pw(e)); if (b - a < 0.5) continue; g.save(); g.beginPath(); g.rect(xr - b, y - fs * 1.8, b - a, fs * 2.8); g.clip(); g.fillStyle = C[c]; g.fillText(w, x, y); g.restore(); }
  },
};
function curAyah() { const q = T.qari; if (!q || !q.key) return null; const [, s, a] = q.key.split(':'); return { su: QURAN.find(x => x.n === +s), ay: +a, q }; }
function ayahHTML(su, ay, t) { return t ? TJ.html(su.n, ay, t) + ' ﴿' + AR_DIG(ay) + '﴾' : esc(`سورة ${su.name.replace(/ \(.*\)/, '')}، الآية ${AR_DIG(ay)}`); }
function tjRefresh() { const c = curAyah(); if (c && c.su && c.q.text) $('#ayahText').innerHTML = ayahHTML(c.su, c.ay, c.q.text); Chart.draw(); tjUI(); }
function tjUI() {
  const k = $('#tjKey'); if (!k) return; const on = T.src === 'qari' && !!S.tj; k.hidden = !on; const o = $('#oTj'); if (o) o.checked = !!S.tj; if (!on) return;
  const c = curAyah(), miss = TJ.ok() && c && c.q.text && !TJ.map(c.su.n, c.ay, c.q.text);
  const st = TJ.st === 'load' ? 'تُنزَّل بيانات التلوين مرة واحدة (نحو ١ ميغابايت)…' : TJ.st === 'err' ? 'تعذّر تنزيل بيانات التلوين، وتُعاد المحاولة عند الآية التالية.' : miss ? 'نص هذه الآية يختلف عن النص الذي حُسبت عليه الألوان، فلم تُلوَّن.' : '';
  $('#tjKeyB').innerHTML = `<div class="tjSw">${TJ_CATS.slice().reverse().map(c => `<span><i style="background:var(--tj-${c[0]})"></i>${c[1]}${c[2] ? `<small> (${c[2]})</small>` : ''}</span>`).join('')}</div>
    ${st ? `<p class="small" style="margin:6px 0 0;color:var(--ver)">${st}</p>` : ''}
    <p class="small mute" style="margin:6px 0 0">المد الطبيعي لا يُلوَّن. الألوان من بيانات مشروع «quran-g2p» لمختبر القرآن، ويذكر المصدر أنها لرواية حفص عن عاصم على نص تنزيل العثماني. التلوين يقرّب موضع الحكم في الحروف ولا يغني عن شيخ متقن، وفي وضع الحفظ لا تُلوَّن الكلمة المخفية.</p>
    <button class="chip" data-tjoff style="margin-top:6px">أطفئ التلوين</button>`;
}
// ٧٫١: تحضير آية (تحميل وفكّ ترميز وتحليل) منفصل عن عرضها، فيصلح للتحميل المسبق للآية التالية في المقطع.
// fg(): هل هذه الآية المعروضة الآن (لتحديث شريط التقدم والحالة)؛ في الخلفية يُقسَّم التحليل شرائح قصيرة فلا يتقطّع الرسم الحيّ
const PREP = new Map();
function prepAyah(rc, su, ay, bg) {
  const k = rc.id + ':' + su.n + ':' + ay + ':' + (S.engine === 'ess' ? 'e' : 'y');
  if (!PREP.has(k)) { const pr = prepAyah0(rc, su, ay, bg).then(r => { if (!r.buf) PREP.delete(k); return r; }, e => { PREP.delete(k); logErr('prep', e); return { buf: null, tries: [], url: null, play: ayahUrls(rc, su, ay)[0] }; }); PREP.set(k, pr); }
  const v = PREP.get(k); PREP.delete(k); PREP.set(k, v); while (PREP.size > 3) PREP.delete(PREP.keys().next().value); // لا تُبقى في الذاكرة أكثر من ثلاث آيات مفكوكة
  return v;
}
async function prepAyah0(rc, su, ay, bg) {
  const key = rc.id + ':' + su.n + ':' + ay, urls = ayahUrls(rc, su, ay), fg = () => !bg && T.qari && T.qari.key === key;
  const textP = ayahText(su, ay), segP = loadSegs(rc, su), F = await fetchAyah(urls, 15000), buf = F.buf, url = F.url || F.play;
  // ٦٫٦: توقيتات الكلمات تصلح للملف المحلي وحده (جُلبا معاً من المصدر نفسه)
  const SJ = await segP, sk = pad3(su.n) + pad3(ay), wsW = /^audio\//.test(url || '') && SJ ? CT.segNorm(SJ.w[sk]) : null, wsG = /^audio\//.test(url || '') && SJ ? CT.segNorm(SJ.g[sk]) : null, wseg = wsW || wsG; if (wsW && wsG) wsW.alt = wsG; // ٨٫٤: المحاذاة الآلية أولاً، وتوقيت المصدر احتياطاً لهذه الآية
  // ٨٫٤: نصوص الآيات السابقة التي يعيدها القارئ في هذا الملف (من المصدر نفسه)، و٠ = البسملة
  const cay = wseg && wseg.v2 ? [...new Set(wseg.map(e => e[0]).filter(a => Number.isInteger(a) && a >= 0 && a < ay))] : [];
  const ctxP = cay.length ? Promise.all(cay.map(a => a === 0 ? BASM : ayahText(su, a))).then(ts => { const m = {}; ts.forEach((t, i) => { if (t) m[cay[i]] = CT.words(t); }); return m; }).catch(() => ({})) : null;
  const P = { key, rc, su, ay, urls, tries: F.tries, url, wseg, buf, textP, ctxP };
  if (!buf) return P;
  const sr = buf.sampleRate, fac = Math.max(1, Math.round(sr / 16000)); let mono = buf.getChannelData(0);
  if (buf.numberOfChannels > 1) { const b2 = buf.getChannelData(1), mx = new Float32Array(buf.length); for (let i = 0; i < mx.length; i++) mx[i] = (mono[i] + b2[i]) / 2; mono = mx; }
  // ٦٫٤: تحليل الطبقة يُحفظ لكل قارئ وآية (لا يُعاد في المرة التالية)
  // ٦٫٩: بمحرّك «إسنشيا» مفتاح مستقل (tr2e:)؛ وإن فشل يُستعمل مسار YIN ولا يُحفظ تحت مفتاح إسنشيا
  const useE = S.engine === 'ess', ckY = 'tr2:' + key + ':' + url; let ck = useE ? 'tr2e:' + key + ':' + url : ckY;
  let tr = CT.mem.get(ck) || trUnpack(await KV.get(ck).catch(() => null));
  if (!tr) {
    const x = Pitch.decimate(mono, fac), bar = p => { if (!fg()) return; const b = $('#anBar'); if (b) b.style.width = Math.round(p * 100) + '%'; }, opt = bg ? { slice: 8 } : {};
    let trY = CT.mem.get(ckY) || trUnpack(await KV.get(ckY).catch(() => null));
    // إسنشيا يُطلب بعد YIN (يحتاج مسار YIN للدمج، ولا يتنافسان على معالج الجوال)
    if (!trY) { trY = await Pitch.track(x, sr / fac, useE ? p => bar(p * 0.4) : bar, opt); KV.set(ckY, trPack(trY, sr / fac)).catch(() => { }); CT.mem.set(ckY, trY); }
    tr = trY;
    if (useE) { if (fg()) CT.state('أحلّل بمحرّك «إسنشيا»…', ''); bar(0.45); const te = await essTrack(x, sr / fac, trY); if (te) { tr = te; KV.set(ck, trPack(tr, sr / fac)).catch(() => { }); } else ck = ckY; bar(1); }
  }
  CT.mem.set(ck, tr);
  P.tr = tr; P.rawRef = tr.map(p => ({ t: p.t, c: p.r ? 1200 * Math.log2(p.r / 55) : null })); P.rawRef.win = 512 / (sr / fac); P.rawRef.tonicHz = 55;
  return P;
}
function showAyahText(su, ay, t) { $('#ayahText').innerHTML = ayahHTML(su, ay, t); $('#ayahText').hidden = false; if (t && S.tj) TJ.need(); tjUI(); }
// يعرض آية محضَّرة على اللوحة؛ يُرجع false إن تعذّر تحميل تلاوتها
function applyPrep(P) {
  const q = T.qari; if (!q || q.key !== P.key) return false;
  q.tries = P.tries; q.url = P.url; q.wseg = P.wseg; q.ay = P.ay; q.ctx = null;
  if (P.ctxP) P.ctxP.then(m => { if (T.qari === q) { q.ctx = m; if (q.ct && Chart.ct === q.ct) CT.render(); } });
  P.textP.then(t => { if (t && T.qari === q) { q.text = t; showAyahText(P.su, P.ay, t); if (q.ct && Chart.ct === q.ct) CT.render(); } });
  if (!P.buf) {
    CT.state('', 'تعذّر تحميل تلاوة القارئ لهذه الآية، فلا يظهر خط اللحن الآن. بقية التدريب تعمل.');
    $('#result').innerHTML = `<div class="card"><b>مصدر التلاوة لا يسمح بتحليلها مباشرة</b><p class="small" style="margin:6px 0">يمكنك سماعها بزر «اسمع». ولترى خط القارئ: انزع السماعة، وارفع صوت الجوال، ثم اضغط الزر التالي، فتسمع الأداة التلاوة عبر الميكروفون وترسم خطّها.</p><div class="row"><button class="btn pri" data-qcap>حلّل التلاوة بالاستماع</button><button class="chip" data-diag>فحص جهازي</button></div></div>`;
    return false;
  }
  q.buf = P.buf; q.rawRef = P.rawRef; useVo(P.tr, P.buf.duration); return true;
}
function qariSel() { return { rc: RECITERS.find(r => r.id === $('#qReciter').value) || RECITERS[0], su: QURAN.find(q => q.n === +$('#qSurah').value) || QURAN[0], ay: +$('#qAyah').value || 1 }; }
function setQari(rc, su, ay) { const key = rc.id + ':' + su.n + ':' + ay; T.qari = { key, urls: ayahUrls(rc, su, ay), buf: null, ref: null, rc }; showAyahText(su, ay); return key; }
async function loadAyah() {
  { const cm = $('#ctMaqam'); if (cm) cm.hidden = true; }
  const { rc, su, ay } = qariSel(); seqStop(); fillTo();
  stopSession(true); const key = setQari(rc, su, ay);
  Chart.setup(T.m, []); CT.state('أحلّل تلاوة القارئ…', '');
  $('#result').innerHTML = `<div class="card"><b>جارٍ تحميل تلاوة ${esc(rc.name)} وتحليلها…</b><div class="bar" style="margin-top:8px"><i id="anBar"></i></div></div>`;
  const P = await prepAyah(rc, su, ay); if (!T.qari || T.qari.key !== key) return;
  applyPrep(P);
}
/* ================= ٧٫١: تلاوة آيات متتابعة =================
 * «من الآية» هي اختيار الآية، و«إلى» حتى ١٠ آيات في السورة نفسها. تنتقل اللوحة إلى الآية التالية تلقائياً عند انتهاء الحالية،
 * مع «انتظرني» ووضع الحفظ كما هما (كل آية جلسة عادية). نغمة القرار مرة واحدة قبل المقطع، لا بين الآيات.
 * الآية التالية تُحمَّل وتُحلَّل في الخلفية أثناء الحالية. في الختام: إصابة كل آية على حدة، بلا درجة كلية ولا تجويد. */
const SEQ_MAX = 10, REPS = [[1, 'مرة'], [3, '٣ مرات'], [0, 'بلا توقف']];
function fillTo() {
  const el = $('#qTo'); if (!el) return; const { su, ay } = qariSel(), old = +el.value, top = Math.min(su.count, ay + SEQ_MAX - 1);
  el.innerHTML = Array.from({ length: top - ay + 1 }, (_, i) => ay + i).map(a => `<option value="${a}">${a === ay ? 'آية واحدة' : 'إلى الآية ' + AR_DIG(a)}</option>`).join('');
  el.value = old >= ay && old <= top ? old : ay;
  const r = $('#qRep'); if (r) { r.innerHTML = REPS.map(([v, l]) => `<option value="${v}">${l}</option>`).join(''); r.value = S.qRep ?? 1; }
  const w = $('#qSeqRow'); if (w) w.classList.toggle('one', el.value == ay);
}
function seqWant() { const { rc, su, ay } = qariSel(), to = +(($('#qTo') || {}).value || ay); return to > ay ? { rc, su, from: ay, to, rep: S.qRep ?? 1 } : null; }
function seqStart(mode) { const w = seqWant(); T.seq = w ? { ...w, mode, i: w.from, round: 1, res: [], pinged: false, gap: false, v0: S.voiced.sec } : null; if (T.seq) seqPrefetch(); return T.seq; }
function seqStop() { T.seq = null; }
function seqAfter(q) { let i = q.i + 1, round = q.round; if (i > q.to) { i = q.from; round++; } return (q.rep && round > q.rep) ? null : { i, round }; }
function seqPrefetch() { const q = T.seq, n = q && seqAfter(q); if (n && n.i !== q.i) prepAyah(q.rc, q.su, n.i, true); }
const seqLabel = q => `الآيات ${AR_DIG(q.from)}–${AR_DIG(q.to)}` + (q.rep === 1 ? '' : ` · الدورة ${AR_DIG(q.round)}${q.rep ? ' من ' + AR_DIG(q.rep) : ''}`);
function seqProgress(msg) {
  const q = T.seq; if (!q) return;
  const by = {}; q.res.forEach(r => (by[r.ay] = by[r.ay] || []).push(r.acc));
  $('#result').innerHTML = `<div class="card" data-seqprog><b>${esc(msg)}</b><p class="small mute" style="margin:4px 0 0">${seqLabel(q)}</p>${q.res.length ? `<p class="small" style="margin:6px 0 0">${Object.keys(by).map(a => `الآية ${AR_DIG(a)}: ${by[a].map(x => AR_DIG(x) + '٪').join('، ')}`).join(' · ')}</p>` : ''}<div class="row" style="margin-top:8px"><button class="btn" data-seqstop>أوقف المقطع</button></div></div>`;
}
// تُستدعى عند انتهاء آية في المقطع: res = { acc, cv } في التقليد، وnull في الاستماع؛ natural: انتهت وحدها لا بإيقاف المستخدم
async function seqStep(res, natural) {
  const q = T.seq; if (!q) return;
  if (res && natural) q.res.push({ ay: q.i, round: q.round, acc: res.acc, cv: res.cv });
  // يُحترم حد التصويت اليومي: إن تجاوزه المستخدم أثناء المقطع لا تبدأ آية جديدة تلقائياً
  const over = q.mode === 'live' && q.v0 < VOICE_LIMIT && S.voiced.sec >= VOICE_LIMIT, n = natural && !over ? seqAfter(q) : null;
  if (!n) return seqEnd();
  q.i = n.i; q.round = n.round; q.gap = true;
  $('#qAyah').value = q.i; const key = setQari(q.rc, q.su, q.i);
  if (q.mode === 'live') { const V = $('#bLive'); V.disabled = false; V.lastChild.textContent = 'إيقاف'; $('#bListen').disabled = true; }
  else { const L = $('#bListen'); L.disabled = false; L.lastChild.textContent = 'إيقاف'; $('#bLive').disabled = true; }
  seqProgress(q.mode === 'live' ? `التالي: الآية ${AR_DIG(q.i)} — استعدّ` : `التالي: الآية ${AR_DIG(q.i)}`);
  const P = await prepAyah(q.rc, q.su, q.i); if (!T.qari || T.qari.key !== key) return;
  if (T.seq !== q) { const h = $('#result').innerHTML; applyPrep(P); $('#result').innerHTML = h; return; } // أُوقف المقطع أثناء الانتظار: تُعرض الآية دون أن تبدأ
  if (!applyPrep(P)) { q.gap = false; T.seq = null; setBtns(''); return; } // تعذّر تحميلها: يتوقف المقطع وتظهر رسالة الآية // تعذّر تحميلها: يتوقف المقطع وتظهر رسالة الآية
  seqPrefetch(); q.gap = false; seqProgress((q.mode === 'live' ? 'قلّد الآن: الآية ' : 'تسمع الآن: الآية ') + AR_DIG(q.i));
  if (q.mode === 'live') return startLive(); return qariListen();
}
function seqEnd() {
  const q = T.seq; T.seq = null; setBtns(T.sess ? T.sess.mode : '');
  T.lastSeq = q; if (!q || q.mode !== 'live' || !q.res.length) return;
  const ays = []; for (let a = q.from; a <= q.to; a++) ays.push(a);
  const rows = ays.map(a => { const L = q.res.filter(r => r.ay === a); if (!L.length) return `<li class="mute">الآية ${AR_DIG(a)}: لم تُقرأ</li>`; const best = Math.max(...L.map(r => r.acc)), c = best >= 75 ? 'var(--good)' : best >= 55 ? 'var(--near)' : 'var(--ver)';
    return `<li data-seqay="${a}" data-acc="${best}"><b style="color:${c}">الآية ${AR_DIG(a)}: ${AR_DIG(best)}٪</b>${L.length > 1 ? ` <span class="small mute">(${L.map(r => AR_DIG(r.acc) + '٪').join('، ')})</span>` : ''}</li>`; });
  const weak = ays.filter(a => q.res.some(r => r.ay === a)).sort((a, b) => Math.max(...q.res.filter(r => r.ay === a).map(r => r.acc)) - Math.max(...q.res.filter(r => r.ay === b).map(r => r.acc)))[0];
  $('#result').innerHTML = `<div class="card" data-seqres><b>نتيجة المقطع: ${seqLabel({ ...q, rep: 1 })}</b><p class="small mute" style="margin:4px 0">مطابقة خطّك لخط القارئ في كل آية على حدة (أفضل محاولة، وبين القوسين كل الدورات). ليست درجة تلاوة ولا تجويد.</p><ul class="evs">${rows.join('')}</ul>
   ${weak ? `<p class="small">أضعفها الآية ${AR_DIG(weak)}: <button class="chip" data-seqone="${weak}">تدرّب عليها وحدها</button></p>` : ''}
   <p class="small unm">${UNMEASURED}</p><div class="row" style="margin-top:8px"><button class="btn voice" data-seqagain>أعد المقطع</button></div></div>`;
}
/* ================= ٦٫٩: محرّك «إسنشيا» الاختياري (Essentia.js، MTG جامعة بومبيو فابرا، AGPL-3.0) =================
 * لا يُحمَّل عند فتح التطبيق: يُنشأ العامل ess-worker.js عند أول تحليل لتلاوة قارئ وخيار «محرّك التحليل» على «إسنشيا».
 * على ٣٣ آية حقيقية (test/validate/REPORT.md، القسم E) لم يتفوّق إسنشيا وحده على YIN (أخطاء أوكتاف أكثر)، فالمستعمل مزيج:
 * YIN يقرّر التصويت والأوكتاف، وتُؤخذ طبقة PredominantPitchMelodia حيث تتّفق معه (±٤٠ سنتاً). وعند أي فشل: YIN وحده، وتنبيه مرة واحدة */
const ESS = { st: 'idle', version: '', loadMs: null, err: '', used: 0, lastMs: null, engine: '', warned: false, w: null, seq: 0, wait: new Map() };
function essCall(msg, ms) {
  if (!ESS.w) {
    if (!window.Worker) return Promise.reject(new Error('no Worker'));
    ESS.w = new Worker('ess-worker.js');
    ESS.w.onmessage = ev => { const d = ev.data || {}, h = ESS.wait.get(d.id); if (h) { ESS.wait.delete(d.id); clearTimeout(h.to); d.ok ? h.ok(d) : h.no(new Error(d.err || 'essentia')); } };
    ESS.w.onerror = ev => { ev.preventDefault && ev.preventDefault(); const e = new Error('worker ' + (ev.message || 'error')); for (const h of ESS.wait.values()) { clearTimeout(h.to); h.no(e); } ESS.wait.clear(); try { ESS.w.terminate(); } catch (x) { } ESS.w = null; };
  }
  const id = ++ESS.seq;
  return new Promise((ok, no) => { const to = setTimeout(() => { ESS.wait.delete(id); no(new Error('timeout')); }, ms); ESS.wait.set(id, { ok, no, to }); ESS.w.postMessage({ ...msg, id, base: 'vendor/essentia/' }); });
}
// x: عيّنات ١٦ ك هرتز، trY: مسار YIN للعيّنات نفسها ⇒ المسار المدموج، أو null عند الفشل (فيبقى YIN)
async function essTrack(x, sr, trY) {
  const t0 = performance.now(); if (ESS.st !== 'ready') ESS.st = 'loading';
  try {
    const d = await essCall({ cmd: 'pitch', x, sr, algo: 'melodia', o: { br: 5 } }, ESS.st === 'ready' ? 30000 : 60000);
    ESS.st = 'ready'; ESS.version = d.version; if (ESS.loadMs == null) ESS.loadMs = d.loadMs; ESS.lastMs = Math.round(performance.now() - t0); ESS.used++;
    const tr = Ess.blend(trY, Ess.toTrack(x, sr, { f: d.f, algo: d.algo || 'melodia' }), 40); ESS.engine = tr.engine; return tr;
  } catch (e) {
    ESS.st = 'failed'; ESS.err = (e && e.message) || 'error'; ESS.engine = 'yin (fallback)'; logErr('essentia', e);
    if (ESS.w) { try { ESS.w.terminate(); } catch (x) { } ESS.w = null; }
    if (!ESS.warned) { ESS.warned = true; toast('تعذّر تشغيل محرّك «إسنشيا»، فاستُعمل المحرّك الأساسي.', 4200); }
    return null;
  }
}
const ESS_CREDIT = 'يستخدم مكتبة إسنشيا لتحليل الصوت — رخصة AGPL-3.0، مجموعة تقنيات الموسيقى، جامعة بومبيو فابرا';
const essLine = () => 'essentia: ' + (ESS.st === 'idle' ? 'not loaded' : ESS.st === 'loading' ? 'loading' : ESS.st === 'ready' ? `loaded (${ESS.version}, load ${ESS.loadMs} ms, engine used ${ESS.engine}, analyses ${ESS.used}, last ${ESS.lastMs} ms)` : `failed (${ESS.err}); engine used yin`) + '; setting=' + (S.engine === 'ess' ? 'essentia' : 'basic');
// تحليل التلاوة عبر الميكروفون حين لا يسمح المصدر بقراءة الملف
async function qariCapture() {
  if (needHealth(qariCapture)) return;
  const q = T.qari; if (!q) return; const mic = await openMic(); if (!mic) return;
  const a = new Audio(q.url); a.crossOrigin = null; const vo = []; let raf = 0; const gen = MIC.gen;
  $('#result').innerHTML = '<div class="card"><b>أستمع إلى التلاوة…</b><p class="small mute">لا تتكلم، وأبقِ الجوال على السمّاعة الخارجية.</p><div class="bar" style="margin-top:8px"><i id="anBar"></i></div></div>';
  const done = () => { cancelAnimationFrame(raf); stopMic(mic);
    const ok = vo.filter(p => p.cAbs != null).length; if (ok < 30) { $('#result').innerHTML = '<div class="note v">لم أسمع التلاوة بوضوح. ارفع الصوت وأعد المحاولة في مكان هادئ.</div>'; return; }
    // تنعيم بالوسيط
    q.rawRef = vo.map(p => ({ t: p.t, c: p.cAbs })); q.rawRef.win = 1024 / mic.sr; q.rawRef.tonicHz = 55; const sm = Pitch.median(vo.map(p => p.cAbs), 5), eMax = Math.max(1e-6, ...vo.map(p => p.e || 0)); q.audio = true; useVo(vo.map((p, i) => ({ t: p.t, f: sm[i] == null ? null : 55 * Math.pow(2, sm[i] / 1200), e: (p.e || 0) / eMax })), a.duration || vo[vo.length - 1].t); };
  a.onended = done; a.onerror = () => { done(); };
  try { await a.play(); } catch (e) { done(); return; }
  const step = () => {
    mic.an.getFloatTimeDomainData(mic.buf); mic.dec = Pitch.decimate(mic.buf, mic.fac, mic.dec); const r = Pitch.rms(mic.dec); let cAbs = null;
    if (r > 0.004) { const y = Pitch.yin(mic.dec, mic.sr / mic.fac, 65, 1000, 0.15); if (y && y.conf > 0.75) cAbs = 1200 * Math.log2(y.f / 55); }
    if (gen !== MIC.gen) { cancelAnimationFrame(raf); stopMic(mic); try { a.pause(); } catch (e) { } return; }
    vo.push({ t: a.currentTime, cAbs, e: r }); const b = $('#anBar'); if (b && a.duration) b.style.width = Math.round(a.currentTime / a.duration * 100) + '%';
    raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
}
// ٦٫٧: tr مسار الطبقة ({t, f, e}) من Pitch.track، أو من الاستماع بالميكروفون؛ التحليل كله في CT.analyse (contour.js) ويُتحقَّق منه خارج المتصفح
function useVo(tr, dur) {
  const q = T.qari; q.tr = tr; q.dur0 = dur; setQariTonic('auto');
}
// ٨٫١: مسارات آيات المقطع المحمَّل (القارئ والسورة ومحرّك التحليل ومصدر الصوت أنفسها) تُضمّ في مسار واحد يُقدَّر مرة واحدة بقرار واحد.
// المفتاح رقم الآية، فتكرار الآية نفسها في دورات المقطع لا يزيد المادة ولا الثقة؛ ولا تُضمّ آيتان من مصدرين مختلفين (تسجيلان قد يختلف قرارهما).
const RUN = new Map();
// ٨٫٢: سطح درجات كل آية محفوظ بمفتاح مسارها في RUN (يزول بزوالها)، فلا يُعاد حسابه لكل آية جديدة في حارس الانجراف (estRun)
const RUN_SURF = new WeakMap();
const ayatAr = n => n === 2 ? 'آيتين' : n >= 3 && n <= 10 ? AR_DIG(n) + ' آيات' : AR_DIG(n) + ' آية';
const runSrc = url => String(url || '').replace(/[?#].*$/, '').replace(/[^/]*$/, '');
function runEst(q) {
  q.runDrift = null;
  const [rc, su] = String(q.key || '').split(':'), eng = S.engine === 'ess' ? 'e' : 'y', src = runSrc(q.url), w = T.seq || seqWant();
  if (q.key && q.vo && !(q.conf && q.conf.low)) { const k = q.key + ':' + eng; RUN.delete(k); RUN.set(k, { src, pts: q.vo.map(p => ({ t: p.t, c: p.cAbs, e: p.e })) }); while (RUN.size > 12) RUN.delete(RUN.keys().next().value); }
  if (!w || !q.key || w.rc.id !== rc || String(w.su.n) !== su) return null;
  const L = []; for (let i = w.from; i <= w.to; i++) { const r = RUN.get(rc + ':' + su + ':' + i + ':' + eng); if (r && r.src === src) L.push(r.pts); }
  // ٨٫٢: حارس انجراف القرار (estRun في contour.js): إن انجرف قرار القارئ بين الآيات (> EST_DRIFT.T سنتاً) قُدِّر بقرار لكل آية، وإلا فالضمّ كما في ٨٫١
  if (L.length < 2) return null; const r = estRun(L, { cache: RUN_SURF }); q.runDrift = r ? { how: r.how, dmax: r.dmax, drift: r.drift } : null; return r && r.est ? { est: r.est, n: L.length } : null;
}
// عبارة الموثوقية: تُعرض فقط عند البوابة (ثقة ≥ ٠٫٩ وصوت ≥ ٢٥ ث)؛ أرقامها من جداول notes/استقراء شامل/maqam_estimate.md لهذا الشرط نفسه
const EST_REL = 'يصيب مثل هذا التقدير في نحو ٩ من كل ١٠ مرات على تسجيلات قرّاء لم تُبنَ عليهم الأداة، ويندر أن يتبيّن له المقام في التجويد المصري.';
// mode: 'auto' (الأصل: قفلة الآية؛ وإن تأهّل تقدير الآية نفسها رُسمت على القرار المقدَّر معه) أو 'last' أو 'low' (اختيار المستخدم)
function setQariTonic(mode) {
  const q = T.qari; let A = CT.analyse(q.tr, { mode: mode === 'auto' ? 'last' : mode });
  if (!A || !A.ct) { CT.state('', 'لم أجد نغمات واضحة في هذه التلاوة، فلا يظهر خط اللحن.'); $('#result').innerHTML = '<div class="note v">لم أجد نغمات واضحة في هذه التلاوة.</div>'; return; }
  // الرسم ومقام اللوحة يتبعان تقدير هذه الآية وحدها (ثقة ≥ ٠٫٩ وصوت ≥ ٢٥ ث وثقة الرسم غير منخفضة)، فلا يتبدّلان بين دورات المقطع
  const own = A.est, lowC = !!(A.conf && A.conf.low), ownSure = !!(own && own.sure && !lowC);
  let anchored = false;
  if (mode === 'auto' && ownSure) { const B = CT.analyse(q.tr, { mode: 'last', est: own, forceTonic: own.best.tonicC }); if (B && B.ct) { A = B; anchored = true; } }
  q.vo = A.vo; q.segs = A.segs; q.shift = A.shift; q.dur = q.dur0 - A.shift; q.tonicAbs = A.tonicAbs; q.tonicHz = 55 * Math.pow(2, A.tonicAbs / 1200); q.mode = anchored ? 'est' : mode === 'auto' ? 'last' : mode; q.auto = mode === 'auto'; q.anchored = anchored;
  q.ref = A.ref; q.ct = A.ct; q.conf = A.conf; q.tonicInfo = A.tonicInfo; q.fit = A.fit; q.est = own;
  const sug = ownSure ? own.best.m : null; q.sug = sug && sug.id; if (sug && MQ[sug.id]) { T.m = MQ[sug.id]; $('#tMaqam').value = T.m.id; }
  // سطر المقام (نص فقط): تقدير الآية إن تأهّل، وإلا تقدير آيات المقطع مضمومةً إن تأهّل بحدّه الأعلى (ثقة ≥ ٠٫٩٦ وصوت ≥ ٢٥ ث)؛ وإلا «لم يتبيّن» كما كان
  const R = runEst(q), runSure = !!(R && R.est.p >= EST.GATE.run && R.est.voiced >= EST.GATE.voiced), shown = ownSure ? own : runSure ? R.est : null, nRun = !ownSure && runSure ? R.n : 1; q.runEst = R ? R.est : null; q.runN = R ? R.n : 1;
  const many = nRun > 1 ? ' (من ' + ayatAr(nRun) + ' من هذا المقطع معاً)' : '';
  { const cm = $('#ctMaqam'); if (cm) { cm.hidden = false; cm.dataset.sug = shown ? shown.best.id : ''; cm.dataset.own = ownSure ? 1 : 0; cm.dataset.n = nRun; cm.textContent = shown ? 'مقام هذه التلاوة — تقدير آلي غير مؤكد: الأقرب ' + shown.best.m.name + many + '. ' + EST_REL + ' خذ اسم المقام من معلّم.' : 'مقام هذه التلاوة: لم يتبيّن للأداة. الخط المرسوم هو لحن القارئ نفسه مأخوذاً من تسجيله، لا لحن مؤلَّف.'; } } // ٧٫٨: سطر المقام ظاهر دائماً فوق الرسم
  Chart.tol = TOL[S.tol]; Chart.setup(T.m, [], q.ref, q.ct); Chart.voice = []; Chart.dur = q.dur; CT.render();
  const how = anchored ? 'القرار المقدَّر مع المقام' : mode === 'low' ? 'أخفض نغمة ثابتة يكثر منها القارئ' : 'قفلة الآية (آخر نغمة ثابتة)';
  const tb = (m, l) => `<button class="chip" data-qtonic="${m}">${l}</button>`;
  const btns = (anchored ? tb('last', 'اجعل القرار قفلة الآية') + ' ' + tb('low', 'اجعل القرار أخفض نغمة') : mode === 'low' ? tb('last', 'اجعل القرار قفلة الآية') : tb('low', 'اجعل القرار أخفض نغمة')) + (mode === 'auto' ? '' : ' ' + tb('auto', 'القرار التلقائي'));
  $('#result').innerHTML = `<div class="card"><b>تلاوة جاهزة للتقليد</b><p class="small" style="margin:6px 0">«خط اللحن» فوق كلمات الآية هو لحن القارئ منقولاً إلى قرارك (${AR_DIG(Math.round(S.qarar))} هرتز): السهم الصاعد ارفع صوتك، والنازل اخفضه. المس خط اللحن أو «اسمع»، ثم «ابدأ» وقلّده. لا تُعزف أي نغمة أثناء تلاوتك، فالإرشاد بالرسم فقط.</p>
   ${sug ? `<p class="small" data-sug="${sug.id}">اقتراح: أقرب مقام لهذا الأداء <button class="chip" data-open="${sug.id}">${esc(sug.name)}</button> <span class="mute">(تقدير آلي غير مؤكد؛ ${EST_REL})</span></p>` : ''}
   ${q.conf && q.conf.low ? `<p class="small mute" data-lowconf="${q.conf.why}">ثقة الرسم منخفضة في هذه الآية؛ قد لا يطابق الخطّ لحن القارئ في بعض المواضع، فاعتمد على أذنك.</p>` : ''}
   <p class="small mute" data-qhow="${anchored ? 'est' : mode === 'low' ? 'low' : 'last'}">على خط القرار: ${how}. ${btns}</p></div>`;
}
function qariListen() {
  const q = T.qari; if (!q) return; const ctx = AE.init(); stopSession(true);
  if (q.ref) { Chart.setup(T.m, [], q.ref, q.ct); Chart.overview = false; }
  let s, clock;
  if (q.buf) { const src = ctx.createBufferSource(); src.buffer = q.buf; const bus = AE.bus(); src.connect(bus); const st = ctx.currentTime + 0.15; src.start(st); s = { mode: 'listen', src, bus, end: q.buf.duration + 0.2 }; clock = () => ctx.currentTime - st - AE.lat(); }
  else { const a = new Audio(q.url); a.play().catch(() => toast('تعذّر تشغيل التلاوة؛ تحقق من الإنترنت')); s = { mode: 'listen', audio: a, end: 600 }; clock = () => a.ended ? 1e9 : a.currentTime; }
  T.sess = s; setBtns('listen'); ctView();
  const loop = () => { if (T.sess !== s) return; const el = clock(); if (q.ref) { Chart.now = el - (q.shift || 0); Chart.draw(); CT.cursor(Chart.now >= 0 ? Chart.now : null); } if (el > s.end) { stopSession(true); if (q.ref) { Chart.now = 0; Chart.draw(); } if (T.seq && T.seq.mode === 'listen') seqStep(null, true); return; } T.raf = requestAnimationFrame(loop); };
  T.raf = requestAnimationFrame(loop);
}
// ٦٫٥: أثناء التشغيل والتدريب تُرفع بطاقة خط اللحن تحت الرأس الثابت، فتبقى هي والزرّان في الشاشة
function ctView() { const c = $('#ctCard'); if (!c || !c.checkVisibility || !c.checkVisibility()) return; const top = c.getBoundingClientRect().top + scrollY - ($('.top') ? $('.top').offsetHeight : 0) - 6; try { scrollTo({ top: Math.max(0, top), behavior: 'smooth' }); } catch (e) { scrollTo(0, Math.max(0, top)); } }
function setSrc(src) {
  T.src = src; seqStop(); document.querySelectorAll('[data-src]').forEach(b => b.classList.toggle('on', b.dataset.src === src));
  $('#exBox').hidden = src === 'qari'; $('#qariBox').hidden = src !== 'qari'; $('#oFollowL').hidden = src === 'qari'; $('#oFollowQL').hidden = src !== 'qari'; $('#oMemoL').hidden = src !== 'qari'; $('#oTjL').hidden = src !== 'qari'; memoAyah();
  stopSession(true); $('#result').innerHTML = '';
  if (src === 'qari') { $('#trainNote').innerHTML = 'اختر القارئ والآية، فيُرسم «خط اللحن» فوق كلمات الآية بأسهم الصعود والنزول. أثناء «ابدأ» يُرسم صوتك على الخط نفسه، ومؤشر الآن يتقدّم فترى ما بعده. اسمع أولاً، ثم «ابدأ» وقلّده؛ تُقارَن نغماتك بنغماته بعد نقلها إلى قرارك. مع «انتظرني» لا يتقدّم لحن القارئ حتى توافقه. محاذاة الكلمات دقيقة حين تتوفّر توقيتات كلمات القارئ (من Quran.com)، وإلا فتقريبية، والأداة لا تقيس التجويد. استعمل سماعة أذن.'; if (!T.qari) loadAyah(); else if (T.qari.ref) { Chart.setup(T.m, [], T.qari.ref, T.qari.ct); Chart.dur = T.qari.dur; requestAnimationFrame(() => { Chart.resize(); CT.render(); }); } else Chart.setup(T.m, []); }
  else setTrain();
}
function fillAyat() { const su = QURAN.find(q => q.n === +$('#qSurah').value) || QURAN[0]; $('#qAyah').innerHTML = Array.from({ length: su.count }, (_, i) => i).map(i => `<option value="${i + 1}">الآية ${AR_DIG(i + 1)}</option>`).join(''); }


/* ================= الصوت البشري للنغمات (٧٫٦): تسجيل إنسان يمدّ «آ» من مصدر مرخّص — ليس من تلاوة القرآن — يُنقل إلى كل درجة بـ TD-PSOLA ================= */
const KV = {
  db: null,
  open() { return this.db || (this.db = new Promise((res, rej) => { try { const r = indexedDB.open('maqam-trainer', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } })); },
  async get(k) { try { const db = await this.open(); return await new Promise((res, rej) => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); } catch (e) { try { const s = localStorage.getItem('kv:' + k); if (!s) return null; const o = JSON.parse(s); const bin = atob(o.pcm); const u = new Uint8Array(bin.length); for (let i = 0; i < u.length; i++) u[i] = bin.charCodeAt(i); o.pcm = new Int16Array(u.buffer); return o; } catch (e2) { return null; } } },
  async set(k, v) { try { const db = await this.open(); await new Promise((res, rej) => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); } catch (e) { try { const u = new Uint8Array(v.pcm.buffer); let b = ''; for (let i = 0; i < u.length; i++) b += String.fromCharCode(u[i]); localStorage.setItem('kv:' + k, JSON.stringify({ ...v, pcm: btoa(b) })); } catch (e2) { } } }
};
// مصدر العيّنات ورخصتها: voice/SOURCE.md (والنسبة في «عن الأداة» و README)
const HV = { file: 'voice/singer_m_a.wav', name: 'مغنٍّ من أرشيف كلية بيركلي للموسيقى',
  short: 'تسجيل مغنٍّ يمدّ «آ» (أرشيف كلية بيركلي، رخصة CC BY 3.0)، وليس من تلاوة القرآن. التفاصيل في «عن الأداة».',
  note: 'الصوت البشري للنغمات: تسجيلات مغنٍّ يمدّ حرف «آ» على نغمات ثابتة، من أرشيف عيّنات كلية بيركلي للموسيقى (Berklee Sampling Archive، ضمن مكتبة أصوات مشروع OLPC) برخصة المشاع الإبداعي «نَسب المصنَّف ٣٫٠» (CC BY 3.0: creativecommons.org/licenses/by/3.0)، أُخذت من مستودع Tonejs/audio. وليس من تلاوة القرآن ولا مقتطعاً من آية. عُدّلت التسجيلات: اقتُطع منها المدّ الثابت وسُوّي مستواه، وتُنقل طبقته رقمياً إلى درجات المقام، فالدرجات نفسها ليست غناء المغنّي الأصلي.' };
const RV = {
  ready: false, sr: 22050, bank: [], main: null, x: null, marks: null, f0: 0, sd: 0, meta: null, cache: new Map(), _p: null, _fail: 0,
  // الملف صغير على الموقع نفسه (يحفظه عامل الخدمة فيعمل بلا إنترنت): نغمات يمدّها المغنّي نفسه على طبقات متدرجة، يفصل بينها صمت. يُقرأ مباشرةً بلا سياق صوت، ويُحلَّل نغمةً نغمة دون حبس الواجهة، مرة واحدة عند الحاجة
  auto() {
    if (this.ready) return Promise.resolve(true); if (Date.now() - this._fail < 15000) return Promise.resolve(false);
    return this._p || (this._p = (async () => { try {
      const r = await fetch(HV.file); if (!r.ok) throw new Error('http ' + r.status);
      const w = wavPCM(await r.arrayBuffer()), bank = [];
      for (const seg of wavSegs(w.x, w.sr)) { const v = this.analyse(seg, w.sr); if (v) bank.push(v); await sleep(0); }
      if (!bank.length) throw new Error('analysis failed');
      this.set(bank, w.sr, { name: HV.name }); return true;
    } catch (e) { logErr('human voice', e); this._fail = Date.now(); this._p = null; return false; } })());
  },
  set(bank, sr, meta) { bank.sort((a, b) => a.f0 - b.f0); this.bank = bank; this.sr = sr; this.meta = meta || {}; this.cache.clear(); const m = this.main = this.pick(147); this.x = m.x; this.marks = m.marks; this.f0 = m.f0; this.sd = m.sd; this.ready = true; if (IS_LOCAL) T.rv = this; },
  // أقرب نغمة مسجّلة إلى الطبقة المطلوبة: فيقلّ مقدار النقل ويبقى الصوت طبيعياً
  pick(hz) { let b = this.bank[0], d = Infinity; for (const v of this.bank) { const e = Math.abs(Math.log2(hz / v.f0)); if (e < d) { d = e; b = v; } } return b; },
  // تحليل نغمة: محيط الدور بـ YIN كل ١٠ م ث، ثم علامات الطبقة على القمم المحلية
  analyse(x, sr) {
    const hop = Math.round(sr * 0.01), W = 1024, fr = [];
    for (let p = 0; p + W <= x.length; p += hop) { const y = Pitch.yin(x.subarray(p, p + W), sr, 60, 900, 0.2); fr.push({ n: p + W / 2, T: y && y.conf > 0.6 ? sr / y.f : null }); }
    const ok = fr.filter(f => f.T); if (ok.length < 10) return null;
    const Tm = median(ok.map(f => f.T)); fr.forEach(f => { if (!f.T || Math.abs(1200 * Math.log2(f.T / Tm)) > 300) f.T = null; });
    let last = Tm; fr.forEach(f => { if (f.T) last = f.T; else f.T = last; });
    const Tat = n => { const i = clamp(Math.round((n - W / 2) / hop), 0, fr.length - 1); return fr[i].T; };
    let mx = 0, mn = 0; for (const v of x) { if (v > mx) mx = v; if (v < mn) mn = v; } const sg = -mn > mx ? -1 : 1; // قطبية القمم
    const am = (lo, hi) => { let b = lo, bv = -1e9; for (let i = lo; i <= hi && i < x.length; i++) if (sg * x[i] > bv) { bv = sg * x[i]; b = i; } return b; };
    let M = [], m = am(Math.round(Tm * 0.5), Math.round(Tm * 1.5));
    while (m < x.length - 2 * Tm) { M.push(m); const P = Tat(m); m = am(m + Math.round(P * 0.8), m + Math.round(P * 1.2)); }
    if (M.length < 8) return null;
    // تدقيق مواضع العلامات إلى أجزاء من العيّنة: الدور الدقيق بين كل علامتين من أعلى تشابه بين الدورين المتتاليين (ارتباط متقاطع واستكمال مكافئ)، وتُجمع الأدوار مع شدّ خفيف نحو القمم. فلا يبقى في مواضع الحبيبات ارتعاش نصف عيّنة يخشّن الصوت
    const I = M.slice(); M = new Float64Array(I.length); M[0] = I[0];
    for (let k = 0; k + 1 < I.length; k++) {
      const a = I[k], L = I[k + 1] - a, h = Math.max(8, Math.round(L / 2)), cc = [];
      for (let d = -2; d <= 2; d++) { let sum = 0, e = 0; for (let i = -h; i < h; i++) { const u = x[a + i] || 0, w = x[a + L + d + i] || 0; sum += u * w; e += w * w; } cc.push(sum / Math.sqrt(e + 1e-12)); }
      let b = 2; if (cc[1] > cc[b]) b = 1; if (cc[3] > cc[b]) b = 3;
      const den = cc[b - 1] - 2 * cc[b] + cc[b + 1], off = Math.abs(den) > 1e-12 ? clamp(0.5 * (cc[b - 1] - cc[b + 1]) / den, -0.5, 0.5) : 0;
      M[k + 1] = M[k] + L + (b - 2) + off + 0.05 * (a - M[k]);
    }
    // انحراف طبقة النغمة المحلي عن وسيطها (سنت، منعَّماً على ٩ علامات). يُبقى منه ما لا يزيد انحرافه المعياري على ٣ سنتات: فتخرج الدرجة المرشدة على طبقتها بدقة، ويبقى في الصوت شيء من حياته
    const loc = M.map((v, k) => { const lo = Math.max(0, k - 4), hi = Math.min(M.length - 1, k + 4); return 1200 * Math.log2((hi - lo) * Tm / (M[hi] - M[lo])); });
    const mu = loc.reduce((a, b) => a + b, 0) / loc.length, sd = Math.sqrt(loc.reduce((a, b) => a + (b - mu) ** 2, 0) / loc.length), keep = Math.min(1, 3 / Math.max(sd, 1e-6));
    return { x, marks: M, dev: Float32Array.from(loc, v => (v - mu) * keep), f0: sr / Tm, sd };
  },
  // TD-PSOLA: حبيبات هان طولها دوران حول كل علامة، تُرصف بمسافة دور الدرجة المطلوبة نفسها (بموضع كسري)؛ فتبقى الصيغ الصوتية وطابع الصوت، وتخرج الطبقة دقيقة، والمدة الطويلة بتكرار ذهاب وإياب
  render(hz, dur, loop, v) { // hz عدد أو دالة في الزمن (ث)؛ loop: بلا غلاف، وآخرها يتداخل مع أولها فتتصل الحلقة؛ v: نغمة بعينها من البنك (وإلا فالأقرب)
    const hzAt = typeof hz === 'function' ? hz : () => hz; if (!v) v = this.pick(typeof hz === 'function' ? Math.sqrt(hz(0) * hz(dur / 2)) : hz);
    const XF = loop ? Math.round(0.25 * this.sr) : 0; if (loop) dur += XF / this.sr;
    const x = v.x, M = v.marks, dv = v.dev, sr = this.sr, N = Math.round(dur * sr), Pmax = Math.ceil(Math.max(...M.slice(1).map((m, i) => m - M[i])) * 1.2) + 2;
    const y = new Float32Array(N + 2 * Pmax), a = M[1], span = M[M.length - 2] - a;
    for (let to = 0; to < N;) {
      const u = to % (2 * span), ta = a + (u < span ? u : 2 * span - u);
      let lo = 1, hi = M.length - 2; while (lo < hi) { const md = (lo + hi) >> 1; if (M[md] < ta) lo = md + 1; else hi = md; } if (lo > 1 && ta - M[lo - 1] < M[lo] - ta) lo--;
      const k = clamp(lo, 1, M.length - 2), P = Math.max(8, Math.round((M[k + 1] - M[k - 1]) / 2)), c = Math.round(M[k]), oi = Math.floor(to), d = (M[k] - c) - (to - oi), q = Math.floor(d), r = d - q, o = oi + Pmax;
      // استكمال لاغرانج بأربع نقاط: يوضع مركز الحبيبة (وهو كسري) على موضعها الكسري في الناتج
      const w0 = -r * (r - 1) * (r - 2) / 6, w1 = (r + 1) * (r - 1) * (r - 2) / 2, w2 = -(r + 1) * r * (r - 2) / 2, w3 = (r + 1) * r * (r - 1) / 6;
      for (let i = -P; i < P; i++) { const s = c + i + q; if (s < 1 || s + 2 >= x.length) continue; y[o + i] += (w0 * x[s - 1] + w1 * x[s] + w2 * x[s + 1] + w3 * x[s + 2]) * (0.5 - 0.5 * Math.cos(Math.PI * (i + P) / P)); }
      to += sr / (hzAt(to / sr) * Math.pow(2, dv[k] / 1200));
    }
    const out = y.subarray(Pmax, Pmax + N); let pk = 1e-6; for (const v2 of out) pk = Math.max(pk, Math.abs(v2));
    if (loop) { const L = N - XF, o2 = new Float32Array(L); for (let i = 0; i < L; i++) o2[i] = out[i] / pk * 0.6; for (let i = 0; i < XF; i++) { const w = i / XF; o2[i] = o2[i] * w + out[L + i] / pk * 0.6 * (1 - w); } return o2; }
    const A = Math.round(0.03 * sr), R = Math.round(0.06 * sr);
    for (let i = 0; i < N; i++) out[i] = out[i] / pk * 0.6 * Math.min(1, i / A, (N - i) / R);
    return out;
  },
  loop(hz) { if (!this.ready || !AE.ctx) return null; const k = 'L' + hz.toFixed(1); let b = this.cache.get(k); if (b) return b; const d = this.render(hz, 4, true); b = AE.ctx.createBuffer(1, d.length, this.sr); b.copyToChannel(d, 0); this.cache.set(k, b); return b; },
  glideBuf(f0, f1, dur, back) { if (!this.ready || !AE.ctx) return null; const h = back ? dur / 2 : dur, r = f1 / f0, d = this.render(t => f0 * Math.pow(r, t <= h ? t / h : Math.max(0, 2 - t / h)), dur), b = AE.ctx.createBuffer(1, d.length, this.sr); b.copyToChannel(d, 0); return b; },
  buffer(hz, dur) {
    if (!this.ready || !AE.ctx) return null; const bd = Math.ceil(Math.max(0.2, dur) / 0.25) * 0.25 + 0.1, key = hz.toFixed(1) + ':' + bd;
    let b = this.cache.get(key); if (b) return b;
    const d = this.render(hz, bd); b = AE.ctx.createBuffer(1, d.length, this.sr); b.copyToChannel(d, 0);
    this.cache.set(key, b); if (this.cache.size > 80) this.cache.delete(this.cache.keys().next().value); return b;
  }
};
// تقسيم الملف إلى نغماته: يفصل بينها صمت رقمي تام (٠٫١ ث فأكثر)
function wavSegs(x, sr) {
  const min = Math.round(0.1 * sr), out = []; let a = -1, z = 0;
  for (let i = 0; i <= x.length; i++) {
    if (i < x.length && x[i] !== 0) { if (a < 0) a = i; z = 0; }
    else if (a >= 0 && (++z >= min || i === x.length)) { const b = i - z + 1; if (b - a >= 0.3 * sr) out.push(x.subarray(a, b)); a = -1; z = 0; }
  }
  return out;
}
// قراءة ملف WAV (PCM ١٦ بت) مباشرةً: لا تحتاج سياق صوت ولا لمسة، وتعمل في كل متصفح
function wavPCM(ab) {
  const v = new DataView(ab), tag = o => String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3));
  if (v.byteLength < 44 || tag(0) !== 'RIFF' || tag(8) !== 'WAVE') throw new Error('not wav');
  let o = 12, ch = 1, sr = 22050, bits = 16, x = null;
  while (o + 8 <= v.byteLength) {
    const id = tag(o), n = v.getUint32(o + 4, true), p = o + 8;
    if (id === 'fmt ') { if (v.getUint16(p, true) !== 1) throw new Error('wav not pcm'); ch = v.getUint16(p + 2, true); sr = v.getUint32(p + 4, true); bits = v.getUint16(p + 14, true); }
    else if (id === 'data') { if (bits !== 16 || !ch) throw new Error('wav format'); const m = Math.floor(Math.min(n, v.byteLength - p) / (2 * ch)); x = new Float32Array(m); for (let i = 0; i < m; i++) { let a = 0; for (let k = 0; k < ch; k++) a += v.getInt16(p + 2 * (i * ch + k), true); x[i] = a / ch / 32768; } }
    o = p + n + (n & 1);
  }
  if (!x || x.length < sr / 2) throw new Error('wav empty'); return { x, sr };
}

/* ================= تحليل تسجيل مرفوع ================= */
async function decodeFile(file) {
  const ctx = AE.init(); const ab = await file.arrayBuffer();
  return await new Promise((res, rej) => { const p = ctx.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); });
}
async function analyseFile(file, purpose = 'train') {
  const box = purpose === 'range' ? $('#rangeOut') : $('#result');
  box.innerHTML = `<div class="card"><b>جارٍ تحليل التسجيل…</b><div class="bar" style="margin-top:8px"><i id="anBar"></i></div></div>`;
  let buf;
  try { buf = await decodeFile(file); } catch (e) { box.innerHTML = `<div class="note v">لم أستطع قراءة هذا الملف (${esc(file.type || file.name)}). جرّب تسجيلاً بصيغة m4a أو mp3 أو wav من تطبيق المسجّل.</div>`; return; }
  const sr = buf.sampleRate, fac = Math.max(1, Math.round(sr / 16000)), n = buf.length;
  let mono = buf.getChannelData(0); if (buf.numberOfChannels > 1) { const b = buf.getChannelData(1); const mx = new Float32Array(n); for (let i = 0; i < n; i++) mx[i] = (mono[i] + b[i]) / 2; mono = mx; }
  const maxLen = Math.min(n, sr * 180); const data = Pitch.decimate(mono.subarray(0, maxLen), fac); const dsr = sr / fac;
  const tr = await Pitch.track(data, dsr, p => { const b = $('#anBar'); if (b) b.style.width = Math.round(p * 100) + '%'; });
  const vo = tr.map(p => ({ t: p.t, cAbs: p.f ? 1200 * Math.log2(p.f / 55) : null, rAbs: p.r ? 1200 * Math.log2(p.r / 55) : null }));
  if (purpose === 'range') return rangeResult(vo);
  const segs = segments(vo.map(p => ({ t: p.t, c: p.cAbs })));
  if (!segs.length) { box.innerHTML = '<div class="note v">لم أسمع نغمة واضحة في التسجيل. سجّل في مكان هادئ وبصوت مسموع.</div>'; return; }
  T.upload = { buf, vo, segs, win: 512 / dsr };
  renderUpload(T.kind === 'free' ? 'last' : 'first');
}
function renderUpload(tonicMode) {
  const { buf, vo, segs } = T.upload;
  const firstC = segs[0].c, lastC = segs[segs.length - 1].c, savedC = 1200 * Math.log2(S.qarar / 55);
  let tonicAbs = tonicMode === 'first' ? firstC : tonicMode === 'last' ? lastC : foldNear(savedC, median(segs.map(s => s.c)) - 300);
  const tonicHz = 55 * Math.pow(2, tonicAbs / 1200);
  const voice = vo.map(p => ({ t: p.t, c: p.cAbs == null ? null : p.cAbs - tonicAbs, cAbs: p.cAbs }));
  const raw = vo.map(p => ({ t: p.t, c: p.rAbs == null ? null : p.rAbs - tonicAbs })); raw.win = T.upload.win; raw.tonicHz = tonicHz; // المسار الخام قبل الوسيط (للاهتزاز)
  stopSession(true);
  Chart.tol = TOL[S.tol];
  if (T.kind === 'free') { Chart.setup(T.m, []); voice.forEach(p => { if (p.c != null) { const nd = nearestDeg(T.m, p.c); p.ok = okAt(T.m, nd, p.c); } }); showFreeResult(voice, tonicHz, tonicMode, { raw }); }
  else {
    const tg = curTargets(); const sg = segs.map(s => ({ ...s, c: s.c - tonicAbs }));
    const map = alignTargets(tg, sg);
    // ضع كل شريط على زمن المقطع المقابل له في تسجيلك
    let lastEnd = 0; const placed = tg.map((n, i) => { const j = map[i]; if (j != null) { lastEnd = sg[j].t1; return { c: n.c, t0: sg[j].t0, t1: Math.max(sg[j].t1, sg[j].t0 + 0.2) }; } return { c: n.c, t0: lastEnd + 0.05, t1: lastEnd + 0.35, miss: true }; });
    Chart.setup(T.m, placed);
    const r = scoreTargets(placed, voice, T.m); placed.forEach(p => { if (p.miss) { p.hit = 0; p.okd = false; } });
    let k = 0; for (const p of voice) { if (p.c == null) continue; while (k < placed.length - 1 && placed[k].t1 < p.t) k++; const n = placed[k]; if (n && p.t >= n.t0 && p.t <= n.t1) p.ok = okAt(T.m, n.c, foldNear(p.c, n.c)); }
    showScore(r, { voice, raw });
    $('#result').insertAdjacentHTML('beforeend', tonicPicker(tonicMode, tonicHz));
  }
  Chart.voice = voice; Chart.dur = buf.duration; Chart.overview = true; Chart.draw();
  $('#result').insertAdjacentHTML('afterbegin', `<div class="row" style="margin-bottom:8px"><button class="btn pri" id="bReplay"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>شغّل تسجيلي مع اللوحة</button><button class="btn ghost" id="bOver">عرض كامل</button></div>`);
  T.upload.voice = voice;
}
function tonicPicker(mode, hz) {
  const o = [['first', 'أول نغمة في تسجيلي'], ['last', 'آخر نغمة'], ['saved', 'قراري المحفوظ']];
  return `<div class="card small"><b>القرار المعتمد للتحليل:</b> ${AR_DIG(Math.round(hz))} هرتز<div class="row" style="margin-top:6px">${o.map(([k, l]) => `<button class="chip ${k === mode ? 'on' : ''}" data-tonic="${k}">${l}</button>`).join('')}</div></div>`;
}
function showFreeResult(voice, tonicHz, mode, ctx = {}) {
  markDay();
  // ٨٫١: أقرب ثلاثة مقامات بالمقدِّر الجديد (قرار ومقام معاً)، ترتيباً بلا رقم: لم تُقَس الأداة على صوت المستخدم ولا على ميكروفون الجوال
  const E = maqamEst(voice.map(p => ({ t: p.t, c: p.cAbs ?? (p.c == null ? null : p.c + 1200 * Math.log2(tonicHz / 55)), e: p.e })));
  T.lastEst = E ? { id: E.best.id, second: E.second && E.second.id, sure: E.sure, p: E.p, voiced: E.voiced } : null;
  const eChip = (r, on) => `<button class="chip ${on ? 'on' : ''}" data-open="${r.id}">${esc(r.m.name)}</button>`;
  // كم من وقتك على درجات المقام المختار
  const ds = [...T.m.asc, ...(T.m.desc || [])].map(c => ((c % 1200) + 1200) % 1200);
  const fr = voice.filter(p => p.c != null); const on = fr.filter(p => { const c = ((p.c % 1200) + 1200) % 1200; return ds.some(d => Math.min(Math.abs(c - d), 1200 - Math.abs(c - d)) <= TOL[S.tol]); }).length;
  const pct = fr.length ? Math.round(on / fr.length * 100) : 0;
  // ب٧: مقام الافتتاح ومقام الختام، والختام على ركوز الافتتاح
  const oc = AN.openClose(voice, tonicHz), fc = AN.finale(voice), rk = AN.rukuz(voice); T.lastOC = oc ? { a: oc.a.id, b: oc.b.id, same: oc.same } : null; T.lastFinale = fc;
  const dd = fc == null || rk == null ? null : fc - rk, ex = dd == null ? null : Math.abs(dd) <= 35 ? 'ممتاز' : Math.abs(dd) <= 1200 ? 'مقبول' : 'بعيد عن ركوز الافتتاح'; T.lastCloseVerdict = ex;
  const parts = [
    oc ? `<p class="small" data-oc>المقام المقدَّر لأول ٢٠ ثانية: <b>${esc(oc.a.name)}</b>، ولآخر ١٥ ثانية: <b>${esc(oc.b.name)}</b>${oc.same ? ' ✓' : ''} (تقدير)</p>${oc.same ? '' : '<p class="note v small" data-ocwarn>ختمتَ بغير مقام الافتتاح، والشرط عند الحكّام أن يُختم بمقام الافتتاح.</p>'}` : '',
    ex ? `<p class="small" data-close-verdict="${ex}">آخر نغمة على ركوز الافتتاح: <b>${ex}</b> (${sgn(dd)} سنت)</p>` : '',
    AN.finaleHtml(fc), offHtml(voice), vibHtml(ctx.raw), strainHtml(voice)];
  $('#result').innerHTML = `<div class="card"><div class="score"><b>${AR_DIG(pct)}٪</b><div><div style="font-weight:600">من وقتك كان على درجات ${esc(T.m.name)}</div><div class="small mute">بالنسبة إلى قرار ${AR_DIG(Math.round(tonicHz))} هرتز</div></div></div>
  ${E ? `<p style="margin-top:10px"><b>أقرب المقامات لتسجيلك (تقدير تقريبي):</b></p><div class="row" data-est>${E.top.map((r, i) => eChip(r, !i)).join('')}</div><p class="small mute" data-est-rel>ترتيب تقريبي بلا رقم موثوقية: لم تُقَس الأداة على صوتك ولا على ميكروفون الجوال. التقدير آلي غير مؤكد، وقد يخطئ بين المقامات المتقاربة أو إذا تغيّر المقام في التسجيل.</p>` : ''}
  ${report(parts)}</div>` + (mode ? tonicPicker(mode, tonicHz) : '');
}
function replayUpload() {
  if (!T.upload) return; const ctx = AE.init(); stopSession(true);
  const src = ctx.createBufferSource(); src.buffer = T.upload.buf; const bus = AE.bus(); src.connect(bus); const t0 = ctx.currentTime + 0.15; src.start(t0);
  const s = { mode: 'replay', src, bus, t0, end: T.upload.buf.duration + 0.3 }; T.sess = s; Chart.overview = false; setBtns('busy');
  const loop = () => { if (T.sess !== s) return; Chart.now = ctx.currentTime - t0 - AE.lat(); Chart.draw(); if (Chart.now > s.end) { stopSession(true); Chart.overview = true; Chart.draw(); return; } T.raf = requestAnimationFrame(loop); };
  T.raf = requestAnimationFrame(loop);
  $('#bReplay').lastChild.textContent = 'شغّل تسجيلي مع اللوحة';
}

/* ================= مدى الصوت والقرار ================= */
function pctl(a, p) { const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.max(0, Math.round((s.length - 1) * p)))]; }
function rangeResult(vo) {
  const out = $('#rangeOut'); if (!out) return; const v = vo.filter(p => p.cAbs != null);
  if (v.length < 50) { out.innerHTML = '<div class="note v">التسجيل قصير أو غير واضح. سجّل ١٥–٣٠ ثانية بصوت مسموع.</div>'; return; }
  const hz = v.map(p => 55 * Math.pow(2, p.cAbs / 1200));
  // ب١: المدى الأقصى بتثبيت نصف ثانية فأكثر عند الطرفين، ويُفصل عن المريح
  const hl = v[0].t != null ? AN.holds(v.map(p => ({ t: p.t, c: p.cAbs })), 0.5, 50) : [];
  let loHz = null, hiHz = null; if (hl.length >= 2) { const a = Math.min(...hl.map(h => h.c)), b = Math.max(...hl.map(h => h.c)); if (b - a >= 100) { loHz = 55 * Math.pow(2, a / 1200); hiHz = 55 * Math.pow(2, b / 1200); } }
  let lo = pctl(hz, 0.05), mid = pctl(hz, 0.5), hi = pctl(hz, 0.95);
  if (loHz) { lo = Math.max(lo, loHz); hi = Math.min(hi, hiHz); }
  // القاعدة: الجواب في وسط مداك المريح، وجواب الجواب دون أعلى نغمة؛ ولا ينزل القرار عن أدنى نغمة مريحة
  let q = Math.min(mid / 2, hi * 0.95 / 4); q = Math.max(q, lo * 1.06); q = Math.round(q * 10) / 10;
  S.rangeHz = [Math.round(lo), Math.round(mid), Math.round(hi)]; if (loHz) S.rangeMax = [Math.round(loHz * 10) / 10, Math.round(hiHz * 10) / 10];
  const G = loHz ? AN.rangeGrade(loHz, hiHz) : null; T.range = G ? { loHz, hiHz, deg: G.deg, grade: G.grade, comfort: [lo, hi] } : { loHz: null, comfort: [lo, hi] };
  const jj = q * 4 <= (hiHz || hi);
  out.innerHTML = `<div class="card">${G ? `<p data-range>المساحة القصوى (تثبيت نصف ثانية عند الطرفين): <b>${AR_DIG(Math.round(loHz))}–${AR_DIG(Math.round(hiHz))} هرتز</b> = <b>${AR_DIG(G.deg)} ${G.deg >= 11 ? 'درجة' : 'درجات'}، ${AR_DIG(String(G.grade).replace('.', '٫'))}/٤</b> بسلّم اللائحة الإيرانية (أوكتاف ٨ درجات = ١، و١٥ درجة = ٤).</p>` : '<p class="note v small" data-range="none">لم يُحسب المدى الأقصى: ثبّت نصف ثانية على أخفض نغمة مريحة وعلى أعلاها.</p>'}
   <p>مداك المريح تقريباً: <b>${AR_DIG(Math.round(lo))}–${AR_DIG(Math.round(hi))} هرتز</b> (${hzName(lo)}–${hzName(hi)})، ووسطه ${AR_DIG(Math.round(mid))} هرتز.</p>
   <p>القرار المقترح: <b>${AR_DIG(q)} هرتز</b>، فيكون الجواب ${AR_DIG(Math.round(q * 2))} هرتز ${jj ? 'وجواب الجواب ضمن مداك.' : '، وجواب الجواب فوق مداك الآن، وهذا طبيعي في البداية.'}</p>
   <div class="row"><button class="btn" data-hear="${q}">اسمع هذا القرار</button><button class="btn pri" data-setq="${q}">اعتمده قراراً</button></div></div>`;
  Store.save();
}

/* ================= المكتبة ================= */
function ladderSVG(m) {
  const asc = [...m.asc, ...(m.ext || [])], top = Math.max(1200, asc[asc.length - 1]);
  const W = 360, H = 112, x = c => W - 14 - (c / top) * (W - 28);
  const desc = (m.desc || []).filter(c => !asc.includes(c));
  let s = `<svg class="ladder" viewBox="0 0 ${W} ${H}" role="img" aria-label="شكل مقام ${esc(m.name)}"><line x1="10" y1="44" x2="${W - 10}" y2="44" stroke="var(--rule)" stroke-width="2"/>`;
  (m.ajnas || []).forEach((j, i) => { const b = x(asc[j.from] ?? 0), a = x(asc[Math.min(j.to, asc.length - 1)] ?? 1200), y = 78 + (i % 2) * 18; s += `<path d="M${a} ${y - 6}V${y}H${b}V${y - 6}" fill="none" stroke="var(--lap)" stroke-width="1.5"/><text x="${(a + b) / 2}" y="${y + 13}" text-anchor="middle" font-size="11" fill="var(--lap)">${esc(j.name)}</text>`; });
  for (let i = 1; i < asc.length; i++) { const a = x(asc[i - 1]), b = x(asc[i]); s += `<text x="${(a + b) / 2}" y="30" text-anchor="middle" font-size="11" fill="var(--mute)">${stepWord(asc[i] - asc[i - 1])}</text>`; }
  desc.forEach(c => { s += `<circle cx="${x(c)}" cy="44" r="5" fill="var(--card)" stroke="var(--ver)" stroke-width="1.6" stroke-dasharray="2 2"/>`; });
  asc.forEach((c, i) => { const t = c % 1200 === 0, g = i === (m.ghammaz ?? 3); s += `<circle cx="${x(c)}" cy="44" r="${t || g ? 7 : 5.5}" fill="${t ? 'var(--lap)' : 'var(--card)'}" stroke="var(--lap)" stroke-width="2"/>`; });
  return s + '</svg>';
}
function renderLib() { // ٧٫٨: قائمة بسيطة بالمقامات الأصول (حُذفت الفروع والعائلات)
  $('#libList').innerHTML = `<div class="list">${D.maqamat.map(m => `<button class="item" data-open="${m.id}"><span class="ic">${esc(m.name.replace(/^ال/, '').slice(0, 1))}</span><span class="tx"><b>${esc(m.name)}</b><span>${esc((m.ajnas || []).map(j => j.name).join(' + '))}</span></span></button>`).join('')}</div>`;
}
/* ٧٫٧: سطر الصولفيج تحت الدرجات، ومجموع الأبعاد، وروابط الشرح المرئي والأمثلة المسموعة (سلسلة أحمد شفيق) */
function solLine(m) {
  const r = solRow(m); if (!r) return ''; const moved = m.sol != null && m.sol !== m.tonicAbs;
  const ex = (m.desc || []).filter(c => !m.asc.includes(c)).map(c => solOf(m, c, m.desc.indexOf(c))).filter(Boolean);
  return `<p class="small" data-sol style="margin-top:8px"><b>بالصولفيج${moved ? ` (مصوَّراً على ${SOL[solLetter(m.sol)]} كما يُعلَّم)` : ''}:</b> ${r.map(esc).join(' ← ')}${ex.length ? '، وفي النزول: ' + ex.map(esc).join('، ') : ''}.</p>
   <details class="small" data-acc><summary>ما معنى بيمول ودييز ونصف بيمول؟</summary><p>${esc(D.series.acc.text)}${citeTag(D.series.acc.cite)}</p><p>${ytLink({ id: D.series.acc.id, t: 'شرح علامات التحويل بالتفصيل (أحمد شفيق)' })}</p></details>`;
}
function sumLine(m) {
  const tot = m.asc[m.asc.length - 1] - m.asc[0];
  return `<span data-sum="${tot}">${tot === 1200 ? ` مجموع الأبعاد من القرار إلى الجواب ${tonesWord(tot)}، على قاعدة «مجموع أبعاد سلّم المقام يساوي ٦».` : ` مجموع أبعاد هذا السلّم ${tonesWord(tot)} لا ٦: آخر درجاته لا تطابق جواب قراره، فهو خارج عن قاعدة «مجموع الأبعاد يساوي ٦».`}${citeTag(D.series.rules.sum)}</span>`;
}
function vidBox(m) {
  const v = m.vid; if (!v) return '';
  return `<div class="note" data-vid style="margin-top:14px"><b>شرح مرئي لهذا المقام</b> <span class="small mute">(${esc(D.series.by)}، يوتيوب)</span><div class="row" style="margin-top:6px">${v.lesson.map(x => ytLink(x, 'btn')).join('')}</div>
   ${v.ex.length ? `<p style="margin:10px 0 4px"><b>أمثلة مسموعة عنونها الشيخ بهذا المقام</b></p><div class="row">${v.ex.map(x => ytLink(x)).join('')}</div>` : ''}${citeTag(D.series.cite)}</div>`;
}
/* ٨٫٠: ما ظهر من قياس تلاوات موسومة بالمقام، بجانب كل درجة: ط = غُيّرت أو ثبتت بالقياس والمرجع المكتوب، ظ = بقيت وفيها خلاف */
function measBox(m) {
  const L = m.meas || []; if (!L.length) return '';
  const all = [...m.asc, ...(m.desc || [])], nz = L.filter(x => x.cite.grade === 'ظ').length;
  return `<details class="note small" data-meas style="margin-top:12px"><summary><b>من قياس تلاوات القرّاء</b>&nbsp;(${AR_DIG(L.length)} ${L.length > 2 ? 'ملاحظات' : 'ملاحظة'}${nz ? '، منها ' + AR_DIG(nz) + ' ظن' : ''})</summary>
   <p class="mute" style="margin:6px 0">بالسنت من القرار. وما لم يُذكر هنا وافق القياسُ فيه الأداةَ أو كان الفرق أقل من ١٥ سنتاً.</p>
   <ul style="margin:0;padding-inline-start:18px">${L.map(x => { const i = m.asc.indexOf(x.c), k = i < 0 ? all.indexOf(x.c) : i;
    return `<li data-meas-c="${x.c}" style="margin-bottom:6px"><button class="chip" data-ping="${x.c}">${dname0(m, x.c)}</button> <b>${i < 0 ? 'في النزول' : 'الدرجة ' + AR_DIG(k + 1)}</b>${x.cite.grade === 'ظ' ? ' <span class="tag">ظن</span>' : ''}: ${esc(x.text)}${x.also || x.cite.grade !== 'ظ' ? ` <span class="src">${x.also ? 'ومعه ' + esc(x.also) + '، ' : ''}${esc(GRADE[x.cite.grade] || x.cite.grade)}</span>` : ''}</li>`; }).join('')}</ul>
   <p class="src">المصدر: ${esc(D.measSrc || '')}. والتفصيل في ملاحظات المستودع (notes/استقراء شامل/maqam_measure.md).</p></details>`;
}
const zannOf = (m, c) => (m.meas || []).some(x => x.c === c && x.cite.grade === 'ظ');
function degChips(m) { return [...m.asc, ...(m.ext || [])].map((c, i) => `<button class="deg ${i === 0 || c === 1200 ? 't' : ''} ${i === (m.ghammaz ?? 3) ? 'g' : ''}" data-ping="${c}">${esc(degName(m, c) || westName(m.tonicAbs + c))}<small>${i === 0 ? 'القرار' : c === 1200 ? 'الجواب' : i === (m.ghammaz ?? 3) ? 'الغمّاز' : 'الدرجة ' + AR_DIG(i + 1)}${zannOf(m, c) ? ' · ظن' : ''}</small></button>`).join(''); }
const dname0 = (m, c) => esc(degName(m, c) || westName(m.tonicAbs + c));
function openMaqam(id) {
  const m = MQ[id]; if (!m) return;
  const degs = degChips(m); const _unused = m.asc.map((c, i) => `<button class="deg ${i === 0 || c === 1200 ? 't' : ''} ${i === (m.ghammaz ?? 3) ? 'g' : ''}" data-ping="${c}">${esc(degName(m, c) || westName(m.tonicAbs + c))}<small>${i === 0 ? 'القرار' : c === 1200 ? 'الجواب' : i === (m.ghammaz ?? 3) ? 'الغمّاز' : 'الدرجة ' + AR_DIG(i + 1)}</small></button>`).join('');
  const extra = (m.desc || []).filter(c => !m.asc.includes(c));
  openSheet(`<div class="grab"></div><div class="between"><div><h2>${esc(m.name)}</h2><div class="row small mute" style="margin-top:4px"><span>القرار النظري: ${esc(degName(m, 0))}</span></div></div><button class="x" data-close aria-label="إغلاق">×</button></div>
   ${ladderSVG(m)}
   <p class="small mute" style="margin:-4px 0 8px">الأرقام فوق الخط مسافات بالتون (¾ = ثلاثة أرباع تون). الدائرة الممتلئة القرار، والكبيرة الفارغة الغمّاز${extra.length ? '، والمنقّطة الحمراء درجة تظهر في النزول' : ''}.${sumLine(m)}</p>
   <div class="degs" data-m="${m.id}">${degs}</div>${solLine(m)}${measBox(m)}
   ${extra.length ? `<p class="small" style="margin-top:6px">في النزول: ${extra.map(c => `<button class="chip" data-ping="${c}">${esc(degName(m, c) || westName(m.tonicAbs + c))}</button>`).join(' ')}</p>` : ''}
   <div class="grid2" style="margin-top:12px"><button class="btn pri" data-playx="${m.id}:scale">▶ السلّم صعوداً ونزولاً</button><button class="btn" data-playx="${m.id}:sayr">▶ جملة السير</button><button class="btn" data-playx="${m.id}:jins1">▶ الجنس الأول</button><button class="btn voice" data-train="${m.id}">تدرّب عليه</button></div>
   ${m.char || m.teach ? `<h3 style="margin-top:14px">طابعه</h3>` : ''}${m.char ? `<p>${esc(m.char)}${citeTag(m.cite && m.cite.char)}</p>` : ''}${m.teach ? `<p data-teach><b>عند المبتهل أحمد شفيق:</b> ${esc(m.teach)}${citeTag(m.cite && m.cite.teach)}</p>` : ''}
   ${m.sayrText ? `<h3 style="margin-top:10px">سيره</h3><p>${esc(m.sayrText)}${citeTag(m.cite && m.cite.sayrText)}</p>` : ''}
   ${(m.ajnas || []).length ? `<h3 style="margin-top:10px">أجناسه</h3><p>${m.ajnas.map(j => `<b>${esc(j.name)}</b> على ${esc(degName(m, m.asc[j.from]))}`).join('، ثم ')}.</p>${m.ajnas.length === 2 ? `<p class="small mute" data-two>وهذا على قاعدة «كل مقام يتكوّن من جنسين».${citeTag(D.series.rules.two)}</p>` : ''}` : ''}
   ${m.note ? `<p class="small mute">${esc(m.note)}${citeTag(m.cite && m.cite.note)}</p>` : ''}
   <h3 style="margin-top:10px">القفلة</h3>${m.qafla ? `<p data-qafla-card>${m.qafla.seq.map(ph => ph.map(c => dname0(m, c)).join(' ← ')).join(' ثم ')} <span class="tag">${esc(m.qafla.label)}</span>${citeTag(m.qafla.cite)}</p><button class="btn" data-trainx="${m.id}:qafla">تدرّب على القفلة</button>` : '<p class="small" data-noqafla>لا قفلة منصوصة؛ خذها من القارئ.</p>'}
   ${vidBox(m)}
   <p style="margin-top:14px"><a href="https://www.youtube.com/results?search_query=${encodeURIComponent('مقام ' + m.name.replace(/^ال/, '') + ' تلاوة')}" target="_blank" rel="noopener">ابحث عن تلاوات بهذا المقام في يوتيوب ↗</a><br><span class="small mute">نتائج البحث غير مراجَعة؛ تأكّد من اسم المقام عند معلّم.</span></p>`);
}
const PV = { timers: [], btn: null };
function clearPreview() { PV.timers.forEach(clearTimeout); PV.timers = []; document.querySelectorAll('.deg.play').forEach(e => e.classList.remove('play')); if (PV.btn) PV.btn.classList.remove('playing'); PV.btn = null; }
function playPreview(id, kind, btn) {
  const again = btn && PV.btn === btn; clearPreview(); const ctx = AE.init(); AE.stopAll();
  if (again) return; // ضغطة ثانية على الزر نفسه = إيقاف
  const m = MQ[id]; if (!m) return; const tg = buildTargets(m, kind, 0.62), lead = 0.6;
  AE.droneOn(S.qarar, ctx.currentTime); const bus = AE.seq(tg, S.qarar, ctx.currentTime + lead, 0.24);
  if (btn) { btn.classList.add('playing'); PV.btn = btn; }
  // أضئ الدرجة التي تُعزف الآن في أي قائمة درجات ظاهرة لهذا المقام
  tg.forEach(n => PV.timers.push(setTimeout(() => {
    document.querySelectorAll(`.degs[data-m="${id}"] .deg`).forEach(e => { const v = +e.dataset.ping; e.classList.toggle('play', v === n.c || (v % 1200 === n.c % 1200 && !document.querySelector(`.degs[data-m="${id}"] .deg[data-ping="${n.c}"]`))); });
  }, (lead + n.t0) * 1000)));
  const end = (tg.length ? tg[tg.length - 1].t1 : 1) + lead;
  PV.timers.push(setTimeout(() => { AE.kill(bus); AE.droneOff(); clearPreview(); }, end * 1000 + 300));
}

/* ================= الأذن ================= */
const Q = { type: 'maqam', cur: null };
const QT = [['maqam', 'ما المقام؟'], ['jins', 'ما الجنس؟'], ['pitch', 'أعلى أم أخفض؟']];
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]]; } return a; }
function newQ() {
  const pick = a => a[Math.floor(Math.random() * a.length)];
  let q; if (!QT.some(x => x[0] === Q.type)) Q.type = 'maqam'; // ٧٫٨: نوع محذوف (الأصل أم الفرع) يُردّ إلى «ما المقام؟»
  if (Q.type === 'maqam') {
    const pool = D.maqamat; const fc = Q.lesson && Q.lesson.focus && MQ[Q.lesson.focus]; const m = fc && Math.random() < 0.5 ? fc : pick(pool);
    let others = shuffle(pool.filter(x => x !== m)).slice(0, 3); if (fc && m !== fc && !others.includes(fc)) others[0] = fc;
    const opts = shuffle([m, ...others]);
    q = { ask: 'استمع ثم اختر المقام', play: () => playPreview(m.id, Math.random() < 0.5 ? 'sayr' : 'scale'), opts: opts.map(x => [x.id, x.name]), ans: m.id, explain: `${m.name}: ${(m.ajnas || []).map(j => j.name).join(' + ')}` };
  } else if (Q.type === 'jins') {
    const j = pick(D.ajnas); const opts = shuffle([j, ...shuffle(D.ajnas.filter(x => x !== j)).slice(0, 3)]);
    q = { ask: 'استمع إلى الجنس (صعوداً ونزولاً) ثم اختر اسمه', play: () => { const ctx = AE.init(); AE.stopAll(); const seq = [...j.c, ...j.c.slice(0, -1).reverse()]; AE.droneOn(S.qarar, ctx.currentTime); const bus = AE.seq(seq.map((c, i) => ({ c, t0: i * 0.6, t1: i * 0.6 + 0.6 })), S.qarar, ctx.currentTime + 0.5); setTimeout(() => { AE.kill(bus); AE.droneOff(); }, seq.length * 600 + 1400); }, opts: opts.map(x => [x.name, 'جنس ' + x.name]), ans: j.name, explain: `جنس ${j.name}: مسافاته ${j.c.slice(1).map((c, i) => stepWord(c - j.c[i])).join(' ثم ')} تون` };
  } else { // pitch
    const base = pick([0, 200, 350, 500, 700]); const step = pick([100, 50, 50, 100, 25]); const dir = Math.random() < 0.5 ? 1 : -1;
    q = { ask: `نغمتان: هل الثانية أعلى أم أخفض؟ (الفرق ${step === 100 ? 'نصف تون' : step === 50 ? 'ربع تون' : 'ثُمن تون، صعب'})`, play: () => { const ctx = AE.init(); AE.stopAll(); const bus = AE.seq([{ c: base, t0: 0, t1: 0.9 }, { c: base + dir * step, t0: 1.1, t1: 2 }], S.qarar, ctx.currentTime + 0.1); setTimeout(() => AE.kill(bus), 2600); }, opts: [['up', 'أعلى ↑'], ['down', 'أخفض ↓']], ans: dir > 0 ? 'up' : 'down', explain: 'ربع التون هو ما يميّز البياتي والرست والسيكاه والصبا عن غيرها.' };
  }
  Q.cur = q; renderQuiz(); setTimeout(() => q.play(), 150);
}
function renderQuiz(chosen) {
  const q = Q.cur; const st = S.quiz;
  $('#quizTypes').innerHTML = QT.map(([k, l]) => `<button class="chip ${k === Q.type ? 'on' : ''}" data-qt="${k}">${l}</button>`).join('');
  if (!q) { $('#quiz').innerHTML = `<p>اختر نوع التمرين ثم اضغط «ابدأ». النغمات تُعزف على قرارك (${AR_DIG(Math.round(S.qarar))} هرتز).</p><button class="btn pri" data-q="new">ابدأ</button>`; return; }
  $('#quiz').innerHTML = `<div class="between"><b>${esc(q.ask)}</b><span class="small mute">${AR_DIG(st.r)}/${AR_DIG(st.n)}</span></div>
   <div class="row" style="margin:10px 0"><button class="btn" data-q="again">▶ أعد الاستماع</button></div>
   <div class="opts">${q.opts.map(([k, l]) => `<button class="opt ${chosen ? (k === q.ans ? 'right' : k === chosen ? 'wrong' : '') : ''}" data-ans="${esc(k)}" ${chosen ? 'disabled' : ''}>${esc(l)}</button>`).join('')}</div>
   ${chosen ? `<p style="margin-top:10px">${chosen === q.ans ? '✓ أحسنت.' : '✗ ليس هذا.'} <span class="mute">${esc(q.explain)}</span></p><button class="btn pri" data-q="new">التالي</button>` : ''}`;
}

/* ================= الدروس ================= */
/* ٧٫٧: ترتيب دروس المقامات اختياري: «tilawa» (الأصل: البياتي أولاً) أو «sanaa» (ترتيب سلسلة أحمد شفيق «صنع بسحرك»).
   تبقى الدروس غير المقامية في مواضعها، وتُملأ مواضع دروس المقامات بالترتيب المختار، ودرس الغاشية يتبع النهاوند. مفاتيح الإنجاز بمعرّف الدرس فلا تتأثر. */
let _LL = null, _LLk = '';
function lessonList() {
  const k = S.pathOrder === 'sanaa' && D.series ? 'sanaa' : 'tilawa'; if (_LL && _LLk === k) return _LL;
  if (k === 'tilawa') _LL = D.lessons;
  else { const isM = l => /^m-/.test(l.id) || l.id === 'ghashiya-nahawand', by = id => D.lessons.filter(l => l.id === id);
    const ms = D.series.order.flatMap(id => id === 'nahawand' ? [...by('m-' + id), ...by('ghashiya-nahawand')] : by('m-' + id)); let j = 0;
    _LL = ms.length === D.lessons.filter(isM).length ? D.lessons.map(l => isM(l) ? ms[j++] : l) : D.lessons; }
  _LLk = k; return _LL;
}
function seriesBox() {
  const sb = $('#seriesBox'); if (!sb || !D.series) return; const so = S.pathOrder === 'sanaa', was = !!sb.querySelector('details[open]');
  sb.innerHTML = `<details class="card" data-series${was ? ' open' : ''}><summary>شرح مرئي: ${esc(D.series.name)}</summary>
   <p class="small">${esc(D.series.intro)}${citeTag(D.series.cite)}</p><div class="list">${D.series.eps.map((v, i) => `<a class="item yt" href="https://www.youtube.com/watch?v=${v.id}" target="_blank" rel="noopener" data-yt="${v.id}"><span class="ic">${AR_DIG(i + 1)}</span><span class="tx"><b>${esc(v.t)}</b><span>يوتيوب ↗</span></span></a>`).join('')}</div>
   <p style="margin-top:8px"><a href="https://www.youtube.com/playlist?list=${D.series.list}" target="_blank" rel="noopener">القائمة كاملة في يوتيوب (${AR_DIG(D.series.count)} مقطعاً) ↗</a></p></details>
   <div class="card" data-porder-box><b>ترتيب دروس المقامات</b><div class="row" style="margin-top:6px"><button class="chip ${so ? '' : 'on'}" data-porder="tilawa">البياتي أولاً</button><button class="chip ${so ? 'on' : ''}" data-porder="sanaa">«صنع بسحرك»</button></div>
   <p class="small mute" style="margin-top:6px">${so ? esc(D.series.orderText) + citeTag(D.series.orderCite) : 'الترتيب الذي ذكره بعض معلّمي التلاوة: البياتي ثم الرست ثم السيكاه ثم الصبا ثم العجم ثم النهاوند ثم الحجاز ثم الكرد. والترتيب غير ملزم، وتقدّمك محفوظ إن بدّلته.'}</p></div>`;
}
function stepDone(l, i) { return !!S.done[l.id + ':' + i]; }
function lessonDone(l) { return l.steps.every((s, i) => s.optional || stepDone(l, i)); }
function lessonOpen(idx) { const L = lessonList(); return idx === 0 || lessonDone(L[idx - 1]) || L[idx].free || (L[idx].steps.some(s => !s.optional) && lessonDone(L[idx])); } // ٧٫٧: الدرس المنجز يبقى مفتوحاً ولو تبدّل الترتيب
function renderLessons() {
  const L = lessonList(); let done = 0, total = 0;
  L.forEach(l => l.steps.forEach((s, i) => { if (!s.optional) { total++; if (stepDone(l, i)) done++; } }));
  renderCal(); dsBtn(); seriesBox(); const st = streak(); $('#pathSum').textContent = `أنجزت ${AR_DIG(done)} من ${AR_DIG(total)} خطوة` + (st ? `، تدرّبت ${AR_DIG(st)} ${st === 1 ? 'يوماً' : st === 2 ? 'يومين متتاليين' : 'أيام متتالية'}` : '');
  $('#startGuide').hidden = done >= 4; $('#pathBar').style.width = (total ? done / total * 100 : 0) + '%';
  $('#lessonList').innerHTML = L.map((l, i) => { const open = lessonOpen(i), fin = lessonDone(l); return `<button class="item ${fin ? 'done' : ''} ${open ? '' : 'lock'}" data-lesson="${i}"><span class="ic">${fin ? '✓' : AR_DIG(i + 1)}</span><span class="tx"><b>${esc(l.title)}</b><span>${esc(l.sub || '')}</span></span>${open ? '' : '<span class="tag">مقفل</span>'}</button>`; }).join('');
}
let pending = null;
function openLesson(i) {
  const l = lessonList()[i]; if (!lessonOpen(i)) { toast('أكمل الدرس السابق أولاً، أو افتحه من «المقامات» للاستماع.'); return; }
  openSheet(`<div class="grab"></div><div class="between"><h2>${esc(l.title)}</h2><button class="x" data-close aria-label="إغلاق">×</button></div>
   ${l.intro ? `<p>${esc(l.intro)}${citeTag(l.cite && l.cite.intro)}</p>` : ''}${l.madd ? maddNote() : ''}${l.focus && MQ[l.focus] && MQ[l.focus].vid ? `<div class="note" data-lvid style="margin:8px 0"><b>قبل التمرين:</b> اسمع شرح الشيخ أحمد شفيق لهذا المقام، ثم عُد وطبّق الخطوات هنا.<div class="row" style="margin-top:6px">${MQ[l.focus].vid.lesson.map(x => ytLink(x, 'btn')).join('')}</div>${citeTag(D.series.cite)}</div>` : ''}
   <div class="steps" style="margin-top:10px">${l.steps.map((s, k) => `<div class="step ${stepDone(l, k) ? 'done' : ''}"><span class="n">${stepDone(l, k) ? '✓' : AR_DIG(k + 1)}</span><div><b>${esc(s.t)}</b>${s.optional ? ' <span class="tag">اختياري</span>' : ''}<p class="small">${esc(s.d || '')}${citeTag(s.cite)}</p>${s.madd && !l.madd ? maddNote() : ''}
   <div class="row">${stepAction(l, i, s, k)}<button class="chip" data-mark="${i}:${k}">${stepDone(l, k) ? 'إلغاء الإنجاز' : 'تمّ ✓'}</button></div>
   ${s.a === 'range' ? '<div id="rangeOut" style="margin-top:8px"></div>' : ''}</div></div>`).join('')}</div>
   ${l.tip ? `<div class="note" style="margin-top:12px">${esc(l.tip)}${citeTag(l.cite && l.cite.tip)}</div>` : ''}`);
}
function stepAction(l, i, s, k) {
  const ref = `${i}:${k}`;
  switch (s.a) {
    case 'diag': return `<button class="btn pri" data-diag>افتح فحص جهازي</button>`;
    case 'open': return `<button class="btn" data-open="${s.m}">افتح ${esc(MQ[s.m]?.name || '')}</button>`;
    case 'listen': return `<button class="btn pri" data-playx="${s.m}:${s.ex || 'scale'}">▶ استمع</button></div><div class="degs" data-m="${s.m}" style="margin-top:6px">${degChips(MQ[s.m])}</div><div class="row">`;
    case 'train': return `<button class="btn voice" data-ltrain="${ref}">${s.ex === 'madd246' ? 'تدرّب (النسبتان ضمن ±١٥٪)' : `تدرّب (النجاح ${AR_DIG(s.pass || 60)}٪)`}</button>`;
    case 'quiz': return `<button class="btn" data-lquiz="${ref}">اختبر أذنك</button>`;
    case 'breathe': return `<button class="btn pri" data-breathe>ابدأ (٣ دورات)</button></div><div id="breathBox" class="card" hidden style="text-align:center;margin-top:6px"></div><div class="row">`;
    case 'qari': return `<button class="btn voice" data-lqari="${ref}">قلّد القارئ</button>`;
    case 'range': return `<button class="btn voice" data-rangelive>ابدأ الاختبار (١٥ ثانية)</button>`;
    case 'concept': return (s.play || []).map(p => `<button class="btn" data-ping="${p[0]}" data-ping2="${p[1] ?? ''}">${esc(p[2])}</button>`).join('');
    case 'warmup': return `<button class="btn pri" data-warm="${s.v || 'full'}">ابدأ (${mmss(wuList(s.v || 'full').reduce((a, x) => a + x.dur, 0))})</button>`;
    case 'cooldown': return `<button class="btn" data-warm="cool">ابدأ التبريد (${mmss(COOL.reduce((a, x) => a + x.dur, 0))})</button>`;
    default: return '';
  }
}
function lessonProgress(pct) {
  if (!pending) return; const l = lessonList()[pending.i], s = l.steps[pending.k];
  if (T.m.id === s.m && T.kind === s.ex && pct >= (s.pass || 60)) { S.done[l.id + ':' + pending.k] = true; toast('أحسنت! أُنجزت خطوة «' + s.t + '» في ' + l.title); pending = null; renderLessons(); Store.save(); }
}

// تمرين التنفس: شهيق ٤، حبس ١٠، زفير ٥ (يُزاد الحبس تدريجياً)
function breatheGuide() {
  const box = $('#breathBox'); if (!box) return; box.hidden = false; clearInterval(breatheGuide.h);
  const ph = [['شهيق من الأنف', 4], ['احبس النفَس', 10], ['ازفر ببطء', 5]]; let cyc = 0, p = 0, left = ph[0][1];
  const show = () => { box.innerHTML = `<div class="small mute">الدورة ${AR_DIG(cyc + 1)} من ٣</div><div style="font-family:Amiri,serif;font-size:26px;font-weight:700;color:var(--lap)">${ph[p][0]}</div><div style="font-family:Amiri,serif;font-size:56px;line-height:1">${AR_DIG(left)}</div>`; };
  show(); breatheGuide.h = setInterval(() => { left--; if (left <= 0) { p++; if (p >= ph.length) { p = 0; cyc++; } if (cyc >= 3) { clearInterval(breatheGuide.h); box.innerHTML = '<b>أحسنت.</b> <span class="small">كرّره يومياً، وزد مدة الحبس ثانية كل بضعة أيام.</span>'; return; } left = ph[p][1]; } if (document.getElementById('breathBox')) show(); else clearInterval(breatheGuide.h); }, 1000);
}

/* ================= تنبيه صحي (أ٢) ================= */
const HEALTH = ['بحّة تستمر أكثر من أسبوعين', 'ألم أو انزعاج في الحلق مع الكلام أو التلاوة', 'كثرة التنحنح أو الإحساس بشيء عالق في الحلق', 'تعب في الصوت يزيد خلال اليوم', 'ضعف في إيصال الصوت أو انقطاعه'];
const HG = { after: null };
function healthCard(then) {
  HG.after = then || null;
  openSheet(`<div class="grab"></div><div class="between"><h2>قبل أن تبدأ: صوتك أمانة</h2><button class="x" data-close aria-label="إغلاق">×</button></div>
   <p data-health-card><b>هذه الأداة للتدريب لا للتشخيص.</b> توقّف عن التدريب وراجع الطبيب (طبيب أنف وأذن وحنجرة) إن لاحظت شيئاً من هذا:</p>
   <ul class="hl">${HEALTH.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
   <p class="small">وإن أحسستَ بألم أو بحّة أثناء التدريب فاضغط زر <b>«ألم/بحة»</b> في شاشة التدريب، فيتوقف كل صوت وميكروفون فوراً.</p>
   ${citeTag({ src: 'ASHA، الجمعية الأمريكية للنطق والسمع (بيان توعوي)', grade: 'ط' })}
   <div class="row" style="margin-top:10px">${S.healthAck ? '<button class="btn" data-close>إغلاق</button>' : '<button class="btn pri" data-hack>قرأتُ هذا وأقرّ به</button>'}</div>`);
}
function needHealth(then) { if (S.healthAck) return false; healthCard(then); return true; }
// «ألم/بحة»: يوقف كل صوت وميكروفون خلال ثانية ويعرض نصيحة الراحة
function painStop() {
  const t0 = performance.now(); MIC.gen++; AE.hold = true;
  stopSession(true); [...MIC.all].forEach(st => { try { st.getTracks().forEach(t => t.stop()); } catch (e) { } }); MIC.all.clear();
  clearPreview(); clearInterval(breatheGuide.h); wuStop(); if (DS.on) { DS.on = false; clearInterval(DS.h); pending = null; dsBar(); }
  AE.hold = true; if (AE.ctx) { AE.stopAll(); try { AE.ctx.suspend(); } catch (e) { } } AE.silOff(); setSession();
  T.pain = { at: t0, ms: performance.now() - t0 };
  openSheet(`<div class="grab"></div><div class="between"><h2>توقّف وأرح صوتك</h2><button class="x" data-close aria-label="إغلاق">×</button></div>
   <p data-rest>أُوقف كل صوت وميكروفون. لا تُكمل التدريب اليوم وأنت تشعر بألم.</p>
   <ul class="hl"><li>أرح صوتك، وتجنّب الصراخ والتنحنح.</li><li>اشرب ماءً، ونَم جيداً.</li><li>عُد إلى التدريب حين يزول الألم، وابدأ بالإحماء القصير.</li><li>إن استمرت البحّة أكثر من أسبوعين أو تكرر الألم فراجع طبيب أنف وأذن وحنجرة.</li></ul>
   <p class="small mute">للتدريب لا للتشخيص.</p>`);
}
/* ================= فحص موثوقية الميكروفون (أ١) ================= */
const MC = { after: null };
function micCheckSheet(then, noLater) {
  MC.after = then || null; const c = S.micCheck;
  openSheet(`<div class="grab"></div><div class="between"><h2>فحص الميكروفون</h2><button class="x" data-close aria-label="إغلاق">×</button></div>
   <p>مُدّ «آ» بصوت ثابت مريح <b>ثماني ثوانٍ</b> متصلة. تقيس الأداة هل يبقى مستوى الصوت كما هو، فبعض الأجهزة تخفضه تلقائياً فيفسد قياس المدود والوقفات.</p>
   ${c && c.reliable != null ? `<p class="small mute">آخر فحص: ${c.reliable ? 'موثوق' : 'غير موثوق'} (هبوط ${fmt1(c.drop)} ديسيبل).</p>` : ''}
   <div id="mcOut"></div>
   <div class="row" style="margin-top:8px"><button class="btn voice" data-mcheck>ابدأ الفحص (٨ ثوانٍ)</button>${then && !noLater ? '<button class="btn ghost" data-mlater>لاحقاً</button>' : ''}</div>`);
}
async function micCheckRun() {
  if (needHealth(() => micCheckSheet(MC.after))) return;
  const out = $('#mcOut'); const mic = await openMic(); if (!mic) return; const gen = MIC.gen;
  const fr = []; let on = null, last = AE.ctx.currentTime; const tStart = performance.now();
  const step = () => {
    if (gen !== MIC.gen || !document.getElementById('mcOut')) { stopMic(mic); return; }
    const tc = AE.ctx.currentTime, dt = Math.min(0.1, tc - last); last = tc;
    (mic.anRaw || mic.an).getFloatTimeDomainData(mic.buf); mic.dec = Pitch.decimate(mic.buf, mic.fac, mic.dec); const r = Pitch.rms(mic.dec); let f = null; // ٦٫٧: المستوى من المسار الخام
    if (r > Math.max(0.004, mic.nf * 2)) { const y = Pitch.yin(mic.dec, mic.sr / mic.fac, 60, 1000, 0.15); if (y && y.conf > 0.8) f = y.f; }
    if (f == null) mic.nf = mic.nf * 0.95 + Math.min(r, 0.05) * 0.05; else { if (on == null) on = tc; fr.push({ t: tc - on, db: 20 * Math.log10(r) }); addVoiced(dt); }
    const since = on == null ? 0 : tc - on;
    out.innerHTML = `<div class="card"><b>${on == null ? 'ابدأ «آآآ» الآن…' : fmt1(Math.min(8, since)) + ' من ٨ ثوانٍ'}</b><div class="bar" style="margin-top:8px"><i style="width:${Math.min(100, since / 8 * 100)}%"></i></div></div>`;
    if ((on != null && since >= 8.2) || performance.now() - tStart > 16000) { stopMic(mic); micCheckDone(fr); } else requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function micCheckDone(fr) {
  const out = $('#mcOut'); if (!out) return;
  const a = fr.filter(p => p.t >= 0.75 && p.t <= 1.25).map(p => p.db), b = fr.filter(p => p.t >= 7.5 && p.t <= 8.05).map(p => p.db);
  if (a.length < 5 || b.length < 5) { out.innerHTML = '<div class="note v">لم أسمع «آ» متصلة ثماني ثوانٍ. أعد الفحص في مكان هادئ.</div>'; return; }
  const drop = median(a) - median(b), reliable = drop <= 3; S.micCheck = { reliable, drop: Math.round(drop * 10) / 10, at: Date.now() };
  S.vrms = clamp(Math.pow(10, median(fr.map(p => p.db)) / 20), 0.003, 0.3); Store.save(); badges(); // مستوى صوتك المصوَّت (بلا نغمة تُعزف)
  out.innerHTML = reliable ? `<div class="note" data-mc="ok"><b>القياس موثوق:</b> ثبت المستوى بين الثانية ١ والثانية ٨ (تغيّر ${fmt1(Math.abs(drop))} ديسيبل).</div>`
    : `<div class="note v" data-mc="bad"><b>القياس غير موثوق:</b> هبط المستوى ${fmt1(drop)} ديسيبل بين الثانية ١ والثانية ٨، وهذا أكثر من ٣. فعُطّل قياس المدود (اتساق رؤوس الآي وتمرين ٢:٤:٦). جرّب سماعة سلكية، أو أعد الفحص.</div>`;
  if (MC.after) out.insertAdjacentHTML('beforeend', '<div class="row" style="margin-top:8px"><button class="btn pri" data-mcont>متابعة</button></div>');
  if (T.kind === 'madd246') trainNote();
}
/* ================= الإحماء والتبريد (أ٦، أ٥) ================= */
// سبع خطوات بمؤقتات؛ والانزلاقات داخل المدى المريح المقيس. الإحماء ليس تلاوة فتجوز فيه النغمة، والخطوة الأخيرة (الآيات) بلا نغمة
const WARM = [
  { k: 'neck', t: 'إرخاء الرقبة والكتفين', d: 'أمِل رأسك ببطء يميناً ثم يساراً، ثم دوّر كتفيك إلى الخلف. بلا صوت.', full: 60, short: 30, day: 10 },
  { k: 'breath', t: 'تنفّس ٤/٤', d: 'شهيق من الأنف أربع عدّات، ثم زفير بطيء أربع عدّات، والكتفان ساكنتان.', full: 60, short: 40, day: 20 },
  { k: 'hum', t: 'همهمة /م/', d: 'أطبق شفتيك وهمهم «مممم» خفيفة على نغمة مريحة، وأحسّ بالاهتزاز في الشفتين والأنف.', full: 60, short: 40, tone: 'hum', day: 25 },
  { k: 'lips', t: 'رفرفة الشفاه مع انزلاقات', d: 'أرخِ شفتيك وانفخ فيهما حتى ترفرفا «بررر» مع صوت، ثم انزلق صعوداً ونزولاً داخل مداك المريح. إن صعبت فاضغط وجنتيك بإصبعيك.', full: 90, short: 50, tone: 'glide', day: 30 },
  { k: 'z', t: '«ززز» لينة', d: 'صوّت «ززز» هادئة ثابتة، ثم انزلق بها قليلاً، دون ضغط.', full: 60, short: 30, tone: 'glide', day: 20 },
  { k: 'onset', t: 'بدء متوازن', d: 'قل «آ» كأن قبلها هاءً خفيفة لا تُسمع: بلا صدمة في الحلق ولا نفَس زائد.', full: 60, short: 30, tone: 'hum', day: 15 },
  { k: 'ayat', t: 'آيات بالترتيل', d: 'اقرأ آيتين أو ثلاثاً بالترتيل على صوتك العادي، بلا مقام وبلا رفع. لا نغمة مع التلاوة.', full: 120, short: 60, day: 0 }];
const COOL = [
  { k: 'cglide', t: 'انزلاق نازل بالهمهمة', d: 'همهم «مممم» من نغمة مريحة وانزلق نازلاً ببطء، وكرّر.', dur: 80, tone: 'down', day: 50 },
  { k: 'yawn', t: 'تثاؤب يعقبه تنهّد', d: 'تثاءب بفم مفتوح، ثم أخرج تنهيدة لينة نازلة «هااه».', dur: 60, day: 35 },
  { k: 'cbreath', t: 'تنفّس هادئ', d: 'شهيق هادئ، وزفير أطول منه، والكتفان مرتخيتان.', dur: 60, day: 35 }];
const VOICE_LIMIT = 15 * 60; // ١٥ دقيقة تصويت في اليوم* (عتبة تُعاير)
const WU = { kind: null, list: [], i: 0, left: 0, h: 0, run: false, auto: false };
const mmss = x => AR_DIG(Math.floor(x / 60)) + ':' + AR_DIG(String(Math.round(x % 60)).padStart(2, '0'));
function comfortHz() { const r = S.rangeHz; if (r && r[0] && r[2] && r[2] > r[0]) return [r[0], r[2]]; return [S.qarar, S.qarar * Math.pow(2, 7 / 12)]; }
function wuList(kind) { if (kind === 'cday') return COOL.map(x => ({ ...x, dur: x.day })); return kind === 'cool' ? COOL.map(x => ({ ...x })) : WARM.map(x => ({ ...x, dur: x[kind] })).filter(x => x.dur > 0); } // day/cday: إحماء الجلسة وتبريدها (دقيقتان لكل منهما)
function wuStop() { clearInterval(WU.h); WU.h = 0; WU.run = false; }
function openWarm(kind, auto) {
  wuStop(); WU.kind = kind; WU.list = wuList(kind); WU.i = 0; WU.left = WU.list[0].dur; WU.auto = !!auto; renderWarm();
}
function renderWarm() {
  const L = WU.list, st = L[WU.i], tot = L.reduce((a, x) => a + x.dur, 0), cool = WU.kind === 'cool' || WU.kind === 'cday';
  const title = WU.kind === 'day' ? 'إحماء جلسة اليوم' : WU.kind === 'cday' ? 'تبريد جلسة اليوم' : cool ? 'التبريد' : WU.kind === 'short' ? 'الإحماء القصير' : 'الإحماء الكامل';
  openSheet(`<div class="grab"></div><div class="between"><h2>${title}، ${mmss(tot)}</h2><button class="x" data-close aria-label="إغلاق">×</button></div>
   ${WU.auto ? `<p class="note small" data-cool-auto>بلغتَ ${AR_DIG(VOICE_LIMIT / 60)} دقيقة من التصويت اليوم. أرح صوتك بهذا التبريد (٣–٥ دقائق)، أو تخطَّه.</p>` : ''}
   <ol class="wu" data-wu-steps="${L.length}">${L.map((x, i) => `<li class="${i === WU.i ? 'on' : i < WU.i ? 'done' : ''}" data-dur="${x.dur}"><span>${esc(x.t)}</span><span class="mute">${mmss(x.dur)}</span></li>`).join('')}</ol>
   <div class="card" style="text-align:center"><div class="small mute">الخطوة ${AR_DIG(WU.i + 1)} من ${AR_DIG(L.length)}</div><div style="font-family:Amiri,serif;font-size:24px;font-weight:700;color:var(--lap)">${esc(st.t)}</div><p class="small">${esc(st.d)}</p><div id="wuClock" style="font-family:Amiri,serif;font-size:48px;line-height:1.1">${mmss(WU.left)}</div>
    <div class="row" style="justify-content:center;margin-top:6px"><button class="btn pri" data-wu="go">${WU.run ? 'إيقاف مؤقت' : 'ابدأ المؤقت'}</button>${st.tone ? `<button class="btn" data-wu="tone">${st.tone === 'hum' ? '▶ نغمة مريحة' : st.tone === 'down' ? '▶ نموذج الانزلاق النازل' : '▶ نموذج الانزلاق'}</button>` : ''}<button class="btn ghost" data-wu="next">التالي</button></div></div>
   <div class="row"><button class="btn ${cool ? 'pri' : 'ghost'}" data-wu="skip">${cool ? 'تخطٍّ' : 'إنهاء'}</button><button class="chip pain" data-pain>ألم/بحة</button></div>
   ${citeTag(cool ? { src: 'Ribeiro 2016؛ voice م٣', grade: 'ط' } : { src: 'Titze 2006 (تمارين الممرّ شبه المغلق: الهمهمة ورفرفة الشفاه و«ززز»)، Ribeiro 2016', grade: 'ط' })}
   <p class="small mute">الانزلاقات داخل مداك المريح المقيس: ${AR_DIG(Math.round(comfortHz()[0]))}–${AR_DIG(Math.round(comfortHz()[1]))} هرتز${S.rangeHz ? '' : ' (لم يُقَس مداك بعد، فاخترنا نطاقاً ضيقاً فوق قرارك؛ قِسه من الدرس الأول)'}.</p>`);
}
function wuTone() {
  const st = WU.list[WU.i], [lo, hi] = comfortHz(); if (!st.tone) return;
  if (st.tone === 'hum') { const f = clamp(S.qarar, lo, hi); AE.init(); const bus = AE.bus(); AE.note(f, AE.ctx.currentTime + 0.02, 2.5, bus, 0.2, 'pure'); setTimeout(() => AE.kill(bus), 3000); (T.glides = T.glides || []).push({ from: f, to: f }); return; }
  if (st.tone === 'down') { const top = Math.min(hi, lo * Math.pow(2, 9 / 12)); AE.glide(top, lo, 3, false); return; }
  AE.glide(lo, Math.min(hi, lo * 2), 4, true);
}
function wuNext() { if (WU.i < WU.list.length - 1) { WU.i++; WU.left = WU.list[WU.i].dur; renderWarm(); } else wuFinish(); }
function wuFinish() {
  wuStop(); const k = WU.kind, l = lessonList().find(x => x.id === 'warm'); if (l) { const idx = l.steps.findIndex(x => (k === 'cool' ? x.a === 'cooldown' : x.a === 'warmup' && x.v === k)); if (idx >= 0) { S.done['warm:' + idx] = true; Store.save(); renderLessons(); } }
  closeSheet(); if (DS.on && (k === 'day' || k === 'cday')) return dsNext(); toast(k === 'cool' ? 'انتهى التبريد. أحسنت.' : 'انتهى الإحماء. صوتك جاهز.');
}
function wuTick() {
  const c = $('#wuClock'); if (!WU.run || !c || !$('#sheet').classList.contains('on')) return wuStop(); // أُغلقت الورقة: لا صوت ولا نافذة بعدها
  WU.left--;
  if (WU.left <= 0) { if (WU.list[WU.i].k !== 'ayat') { try { AE.init(); AE.tick(AE.ctx.currentTime + 0.02); } catch (e) { } } wuNext(); } // لا نغمة عند انتهاء خطوة الآيات
  else c.textContent = mmss(WU.left);
}
function coolCheck() { if (S.voiced.sec >= VOICE_LIMIT && S.voiced.cool !== S.voiced.day) { S.voiced.cool = S.voiced.day; Store.save(); if (!DS.on) setTimeout(() => openWarm('cool', true), 500); } }

/* ================= ٧٫٣ جلسة اليوم: إحماء ← مقام اليوم ← آية مع القارئ ← تبريد (نحو عشر دقائق) ================= */
// تُستعمل الأجزاء الموجودة كما هي: الإحماء والتبريد (WARM/COOL بمدد day)، وتمرين السلّم، و«قلّد القارئ» بالمقطع المتتابع
const DS_ST = [['warm', 'إحماء', 120], ['scale', 'مقام اليوم صعوداً ونزولاً', 180], ['ayah', 'آية مع القارئ', 180], ['cool', 'تبريد', 120]];
const DS = { on: false, st: 0, end: 0, h: 0, m: null, rev: false, res: {}, v0: 0, t0: 0, cut: false };
const dsPath = () => lessonList().filter(l => /^m-/.test(l.id));
const dayNum = (d = new Date()) => Math.round(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 864e5);
// مقام اليوم: أول مقام في مسار المبتدئ لم يُتقن درسه بعد، وكل ثالث يوم (أو إن أُتقنت كلها) يُعاد أضعف المتقَن للمراجعة
function dsPick(d = new Date()) {
  const P = dsPath(), first = P.find(l => !lessonDone(l)), done = P.filter(l => lessonDone(l));
  if (done.length && (!first || dayNum(d) % 3 === 0)) { const sc = l => S.best[l.focus + ':scale'] || 0; const w = done.reduce((a, l) => sc(l) < sc(a) ? l : a); return { m: w.focus, rev: true }; }
  return { m: (first || P[0]).focus, rev: false };
}
function dsToday() { const k = dayKey(); if (!S.ds || S.ds.day !== k || !MQ[S.ds.m]) { const p = dsPick(); S.ds = { day: k, m: p.m, rev: p.rev }; Store.save(); } return S.ds; }
const dsOver = () => S.voiced.day === dayKey() && S.voiced.sec >= VOICE_LIMIT;
function dsBtn() { const b = $('#dsSub'); if (!b) return; const t = dsToday(), m = MQ[t.m], did = S.dsLog && S.dsLog[t.day];
  b.textContent = (did ? '✓ أنجزتها اليوم، وتستطيع إعادتها. ' : 'نحو عشر دقائق بلا اختيار: ') + 'إحماء، ثم ' + (m ? m.name : '') + (t.rev ? ' (مراجعة)' : '') + '، ثم آية مع القارئ، ثم تبريد.'; }
function dsStart() {
  if (needHealth(dsStart)) return;
  const t = dsToday(); seqStop(); Object.assign(DS, { on: true, m: t.m, rev: t.rev, res: {}, v0: S.voiced.day === dayKey() ? S.voiced.sec : 0, t0: Date.now(), cut: false });
  if (dsOver()) { DS.cut = true; toast('بلغتَ حدّ التصويت اليومي، فجلسة اليوم تبريد فقط.', 4500); return dsGo(3); }
  dsGo(0);
}
function dsLesson() { const L = lessonList(), i = L.findIndex(l => l.id === 'm-' + DS.m); return { i, l: L[i] }; }
function dsGo(n) {
  DS.st = n; const [k, , dur] = DS_ST[n]; clearInterval(DS.h); DS.end = k === 'warm' || k === 'cool' ? 0 : Date.now() + dur * 1000; DS.h = setInterval(dsTick, 1000);
  if (k === 'warm' || k === 'cool') { go('lessons'); openWarm(k === 'warm' ? 'day' : 'cday'); WU.run = true; WU.h = setInterval(wuTick, 1000); renderWarm(); }
  else { const { i, l } = dsLesson(); go('train');
    if (k === 'scale') { const sk = l ? l.steps.findIndex(s => s.a === 'train' && s.ex === 'scale') : -1; pending = sk >= 0 ? { i, k: sk } : null; if (T.src === 'qari') setSrc('ex'); setTrain(DS.m, 'scale'); }
    else { const qk = l ? l.steps.findIndex(s => s.a === 'qari') : -1, st = qk >= 0 ? l.steps[qk] : { r: 'basit', su: 1, ay: 1 }; pending = qk >= 0 ? { i, k: qk } : null;
      $('#qReciter').value = st.r || 'basit'; $('#qSurah').value = st.su || 1; fillAyat(); $('#qAyah').value = st.ay || 1; T.qari = null; setSrc('qari');
      const su = QURAN.find(q => q.n === +(st.su || 1)) || QURAN[0]; fillTo(); const to = Math.min(su.count, (st.ay || 1) + 2), e = $('#qTo'); if (e && [...e.options].some(o => +o.value === to)) { e.value = to; fillTo(); } } }
  dsBar();
}
function dsNext() { if (!DS.on) return; const n = DS.st + 1; if (n >= DS_ST.length) return dsFinish(); if (n < 3 && dsOver()) { DS.cut = true; toast('بلغتَ حدّ التصويت اليومي، فننتقل إلى التبريد.', 4500); return dsGo(3); } dsGo(n); }
function dsTick() {
  if (!DS.on) return clearInterval(DS.h); const k = DS_ST[DS.st][0];
  if ((k === 'scale' || k === 'ayah') && dsOver() && !T.sess) { DS.cut = true; toast('بلغتَ حدّ التصويت اليومي، فننتقل إلى التبريد.', 4500); return dsGo(3); }
  if (DS.end) { const left = Math.round((DS.end - Date.now()) / 1000); if (left <= 0 && (!T.sess || left <= -60)) return dsNext(); } // لا تُقطع محاولة جارية إلا بعد دقيقة زائدة
  dsBar(false);
}
function dsBar(full = true) { const b = $('#dsBar'); if (!b) return; b.hidden = !DS.on; if (!DS.on) return; const [k, t] = DS_ST[DS.st], m = MQ[DS.m];
  const left = DS.end ? Math.max(0, Math.round((DS.end - Date.now()) / 1000)) : null, clk = left != null ? ' — ' + (left ? 'بقي ' + mmss(left) : 'انتهى الوقت، أكمل محاولتك') : '';
  const c = b.querySelector('[data-dsclk]'); if (!full && c && b.dataset.st === String(DS.st)) { c.textContent = clk; return; } // يُحدَّث المؤقت وحده فلا تتبدّل الأزرار تحت الإصبع
  b.dataset.st = DS.st;
  b.innerHTML = `<div class="between"><div><b>جلسة اليوم ${AR_DIG(DS.st + 1)}/${AR_DIG(DS_ST.length)}: ${esc(t)}</b><div class="small mute">${esc(m ? m.name : '')}${DS.rev ? '، مراجعة' : ''}<span data-dsclk>${clk}</span>${k === 'scale' ? ' — اضغط «ابدأ» وردّد السلّم' : k === 'ayah' ? ' — اسمع ثم «ابدأ» وقلّد' : ''}</div></div>
   <div class="row" style="flex:none"><button class="chip" data-dsnext>${DS.st === DS_ST.length - 1 ? 'إنهاء' : 'التالي'}</button><button class="chip" data-dsend aria-label="إيقاف الجلسة">×</button></div></div>`; }
function dsFinish(early) {
  if (!DS.on) return; DS.on = false; clearInterval(DS.h); seqStop(); const k = dayKey(), m = MQ[DS.m], vm = Math.max(0, Math.round(((S.voiced.day === k ? S.voiced.sec : 0) - DS.v0) / 60)), min = Math.max(1, Math.round((Date.now() - DS.t0) / 60000));
  if (!early) { markDay(); S.dsLog = S.dsLog || {}; S.dsLog[k] = { m: DS.m, rev: DS.rev, scale: DS.res.scale ?? null, ayah: DS.res.ayah ?? null, cut: DS.cut }; const ks = Object.keys(S.dsLog); if (ks.length > 60) delete S.dsLog[ks[0]]; Store.save(); }
  pending = null; dsBar(); go('lessons'); renderLessons();
  const best = S.best[DS.m + ':scale'];
  openSheet(`<div class="grab"></div><div class="between"><h2>${early ? 'أوقفتَ جلسة اليوم' : 'انتهت جلسة اليوم'}</h2><button class="x" data-close aria-label="إغلاق">×</button></div>
   <div class="card" data-ds-sum><p><b>مقام اليوم:</b> ${esc(m ? m.name : '')}${DS.rev ? ' (مراجعة للأضعف)' : ''}</p>
   <p><b>السلّم صعوداً ونزولاً:</b> ${DS.res.scale != null ? 'أفضل محاولة اليوم ' + AR_DIG(DS.res.scale) + '٪' + (best ? '، وأفضل نتيجة لك ' + AR_DIG(best) + '٪' : '') : 'لم تُسجَّل محاولة'}</p>
   <p><b>الآية مع القارئ:</b> ${DS.res.ayah != null ? 'أفضل مطابقة ' + AR_DIG(DS.res.ayah) + '٪' : 'لم تُسجَّل محاولة'}</p>
   <p class="small mute">المدة نحو ${AR_DIG(min)} ${min === 1 ? 'دقيقة' : 'دقائق'}، والتصويت فيها ${AR_DIG(vm)} ${vm === 1 ? 'دقيقة' : 'دقائق'}.${DS.cut ? ' اختُصرت الجلسة لبلوغ حدّ التصويت اليومي.' : ''}${early ? ' لم يُسجَّل اليوم جلسةً كاملة.' : ' سُجّل اليوم في تقويم أيام تدريبك.'}</p></div>
   <div class="row" style="margin-top:8px"><button class="btn pri" data-close>إغلاق</button></div>`);
}


/* ================= فحص جهازي (٦٫٣): اختبارات على الجهاز خطوة خطوة، وتقرير نصّي ================= */
const DG = { r: {}, mic: null, cur: 'tone' };
const DG_STEPS = [['tone', 'هل تسمع صوت الأداة؟'], ['mic', 'إذن الميكروفون'], ['voice', 'اختبار صوتك (٥ ثوانٍ)'], ['duplex', 'الصوت والميكروفون مفتوح معاً'], ['auto', 'الاتصال وفكّ الترميز والتخزين']];
const DG_ORDER = DG_STEPS.map(x => x[0]).concat('done');
const dB = x => x > 0 ? Math.round(200 * Math.log10(x)) / 10 : -Infinity;
const dBt = x => { const v = dB(x); return v === -Infinity ? '−∞' : String(v); };
const DG_HOSTS = [['everyayah.com', 'https://everyayah.com/data/Abdul_Basit_Mujawwad_128kbps/001001.mp3'], ['cdn.islamic.network', 'https://cdn.islamic.network/quran/audio/64/ar.minshawimujawwad/1.mp3'], ['api.alquran.cloud', 'https://api.alquran.cloud/v1/ayah/1/quran-uthmani']];
function openDiag(keep) {
  if (!keep || !DG.r.t0) { if (DG.mic) { stopMic(DG.mic); DG.mic = null; } DG.r = { t0: new Date().toISOString() }; DG.cur = 'tone'; dgAuto(); }
  try { AE.init(); } catch (e) { logErr('AudioContext', e); }
  openSheet(`<div class="grab"></div><div class="between"><h2>فحص جهازي</h2><button class="x" data-close aria-label="إغلاق">×</button></div>
   <p class="small" style="margin-top:0">خمس خطوات قصيرة تفحص الصوت والميكروفون والاتصال في جوالك. وفي آخرها <b>«نسخ التقرير»</b> لترسله لمن يساعدك.</p><div id="dg" data-diag-screen></div>`);
  dgRender();
}
function dgNext(k) { let i = DG_ORDER.indexOf(k) + 1; let n = DG_ORDER[i] || 'done'; if (n === 'auto' && DG.r.auto && !DG.r.auto.run) n = 'done'; return n; }
function dgGo(n) { DG.cur = n; if (n === 'done') { const l = lessonList()[0], i = l.steps.findIndex(s => s.a === 'diag'); if (i >= 0 && !S.done[l.id + ':' + i]) { S.done[l.id + ':' + i] = true; Store.save(); renderLessons(); } } dgRender(); }
function dgState(k) {
  const v = DG.r[k]; if (!v) return ''; if (v.skipped) return 'skip';
  if (k === 'tone' || k === 'duplex') return v.heard === true ? 'ok' : v.heard === false ? 'bad' : '';
  if (k === 'mic') return v.ok === true ? 'ok' : v.ok === false ? 'bad' : '';
  if (k === 'voice') return v.run ? '' : v.voicedPct >= 40 ? 'ok' : 'warn';
  if (k === 'auto') return v.run ? '' : v.same && v.same.ok && (v.hostOk || v.localOk) ? 'ok' : 'warn';
  return '';
}
function dgSum(k) {
  const v = DG.r[k]; if (!v) return ''; if (v.skipped) return 'تُخطّيت';
  if (k === 'tone' || k === 'duplex') return v.heard == null ? '' : v.heard ? 'سمعتَ النغمة' : 'لم تسمع النغمة';
  if (k === 'mic') return v.ok ? 'مسموح' : v.ok === false ? 'لم يُفتح: ' + esc(v.err) : '';
  if (k === 'voice') return v.run ? 'يجري…' : `المستوى ${AR_DIG(v.rmsDb)} ديسيبل، ونغمة مميَّزة في ${AR_DIG(v.voicedPct)}٪ من الوقت${v.procPct != null && v.procPct !== v.voicedPct ? ' (' + AR_DIG(v.procPct) + '٪ بعد المعالجة)' : ''}${v.hz ? '، الوسيط ' + AR_DIG(Math.round(v.hz)) + ' هرتز' : ''}${v.lowAuto ? '. فُعّل «ميكروفون ضعيف»' : ''}`;
  if (k === 'auto') return v.run ? 'يجري…' : `الموقع نفسه: ${v.same && v.same.ok ? 'يعمل' : 'لا يعمل'} · ملفات التلاوة المحلية: ${v.localOk ? 'موجودة' : 'غير موجودة'} · المصادر الخارجية: ${v.hostOk ? 'تسمح' : 'لا تسمح بالتحليل'}`;
  return '';
}
const BIG = 'btn big';
function dgBody(k) {
  const v = DG.r[k] || {}, skip = `<button class="btn ghost" data-dg="skip">تخطَّ</button>`, ask = `<div class="grid2" style="margin-top:8px"><button class="${BIG} pri" data-dg="heard">سمعت ✓</button><button class="${BIG} voice" data-dg="notheard">لم أسمع ✗</button></div>`;
  if (k === 'tone') return `<p class="small">ارفع صوت الجوال، وتأكد أن زر الصامت الجانبي غير مفعّل، ثم اضغط واسمع نغمتين قصيرتين.</p>
    <button class="${BIG} pri" data-dg="tone" style="width:100%">▶ شغّل نغمة الفحص</button>${v.played ? '<p class="small" style="margin:8px 0 0"><b>هل سمعت النغمتين؟</b></p>' + ask : ''}<div class="row" style="margin-top:6px">${skip}</div>`;
  if (k === 'mic') return v.asking ? '<p class="small"><b>ينتظر الإذن…</b> إن سألك الجوال فاختر «سماح».</p>'
    : `<p class="small">${v.ok === false ? `<b style="color:var(--ver)">لم يُفتح الميكروفون (${esc(v.err)}).</b> افتح الإعدادات ← Safari ← الميكروفون ← «اسمح»، ثم أغلق التطبيق وافتحه من جديد. ` : ''}سيسألك الجوال عن الميكروفون: اختر «سماح».</p>
    <button class="${BIG} voice" data-dg="mic" style="width:100%">${v.ok === false ? 'أعد المحاولة' : 'اسمح بالميكروفون'}</button><div class="row" style="margin-top:6px">${skip}</div>`;
  if (k === 'voice') return !DG.mic ? `<p class="small">يحتاج هذا الاختبار الميكروفون.</p><div class="row">${skip}</div>`
    : v.run ? `<div id="dgLive" class="dglive">اقرأ «آآآ» ممدودة…</div>`
    : `<p class="small">اضغط واصمت ثانية واحدة (لقياس ضجيج المكان)، ثم مُدّ «آآآ» بصوتك العادي خمس ثوانٍ، والجوال أمامك على بُعد شبر.</p><button class="${BIG} voice" data-dg="voice" style="width:100%">ابدأ وقل «آآآ»</button><div class="row" style="margin-top:6px">${skip}</div>`;
  if (k === 'duplex') return !DG.mic ? `<p class="small">يحتاج هذا الاختبار الميكروفون.</p><div class="row">${skip}</div>`
    : `<p class="small">الميكروفون مفتوح الآن. اضغط واسمع: هل يبقى صوت الأداة مسموعاً؟ (في بعض أجهزة iPhone يخفت الصوت أو ينقطع حين يُفتح الميكروفون.)</p>
    <button class="${BIG} pri" data-dg="duplex" style="width:100%">▶ شغّل نغمة والميكروفون مفتوح</button>${v.played ? '<p class="small" style="margin:8px 0 0"><b>هل سمعت النغمتين؟</b></p>' + ask : ''}<div class="row" style="margin-top:6px">${skip}</div>`;
  if (k === 'auto') return v.run || !DG.r.auto ? '<p class="small">يجري فحص الاتصال وفكّ الترميز والتخزين…</p>' : `<p class="small">${dgSum('auto')}</p><button class="${BIG} pri" data-dg="next" style="width:100%">التالي</button>`;
  return '';
}
function dgVerdict() {
  const R = DG.r, out = [];
  if (R.tone && R.tone.heard === false) out.push('لا يصلك صوت الأداة: ارفع الصوت، وأطفئ وضع الصامت (الزر الجانبي)، وأغلق التطبيقات التي تشغّل صوتاً، أو جرّب سماعة.');
  if (R.mic && R.mic.ok === false) out.push('الميكروفون غير مسموح: الإعدادات ← Safari ← الميكروفون ← «اسمح»، ثم افتح التطبيق من أيقونته.');
  if (R.voice && !R.voice.run && !R.voice.skipped) { if (R.voice.rmsDb < -60) out.push('لا يصل صوت من الميكروفون: تأكد ألا شيء يغطّيه، وأن تطبيقاً آخر لا يستعمله.'); else if (R.voice.voicedPct < 40 && !(R.voice.procPct >= 60)) out.push('يصل صوتك لكن النغمة غير واضحة: اقترب من الجوال ومُدّ الصوت.'); if (R.voice.vDb != null && R.voice.vDb < -36 || R.voice.lowAuto) out.push(LOWMIC_TIP + (S.lowMic ? ' وقد فُعّل «ميكروفون ضعيف» (خيارات): يرفع الكسب ويرشّح الضجيج.' : '')); }
  if (R.duplex && R.duplex.heard === false) out.push('يختفي صوت الأداة حين يُفتح الميكروفون: استعمل سماعة أذن، وأرسل التقرير لنصلحه.');
  if (R.auto && !R.auto.run && !R.auto.localOk && !R.auto.hostOk) out.push('ملفات التلاوة لا تُحمَّل للتحليل في جوالك الآن: «قلّد القارئ» سيقترح البديل (الاستماع بالميكروفون).');
  return out.length ? '<b>ما وجدناه:</b><ul class="hl">' + out.map(x => `<li>${esc(x)}</li>`).join('') + '</ul>' : '<b>كل ما فُحص يعمل ✓</b> إن بقيت مشكلة فانسخ التقرير وأرسله.';
}
function dgRender() {
  const box = $('#dg'); if (!box) return;
  const badge = k => { const s = dgState(k); return s ? `<span class="dgb ${s}">${{ ok: '✓', bad: '✗', warn: '!', skip: '–' }[s]}</span>` : ''; };
  box.innerHTML = DG_STEPS.map(([k, t], i) => `<div class="dgs ${DG.cur === k ? 'on' : ''}" data-dgs="${k}"><div class="between"><b>${AR_DIG(i + 1)}. ${t}</b>${badge(k)}</div>${DG.cur === k ? dgBody(k) : (dgSum(k) ? `<p class="small mute" style="margin:2px 0 0">${dgSum(k)}</p>` : '')}</div>`).join('')
    + (DG.cur === 'done' ? `<div class="note" data-dgdone style="margin-bottom:10px">${dgVerdict()}<div class="row" style="margin-top:6px"><button class="chip" data-dg="again">أعد الفحص</button></div></div>` : '')
    + `<div class="card"><b>التقرير</b><p class="small mute" style="margin:2px 0 6px">نصّ فيه نتائج الفحص وبيانات الجهاز التقنية، بلا تسجيل لصوتك.</p><button class="${BIG} pri" data-dg="copy" style="width:100%">نسخ التقرير</button><p class="small" id="dgCopyMsg" aria-live="polite" style="margin:6px 0"></p><textarea id="dgReport" readonly rows="9" dir="ltr" aria-label="التقرير">${esc(diagReport())}</textarea></div>`;
}
// نغمتان قصيرتان بالصوت المركّب، ويُقاس ما يخرج فعلاً من محرّك الصوت (وما يلتقطه الميكروفون إن كان مفتوحاً)
function dgTone(k) {
  const ctx = AE.init(), v = DG.r[k] = { played: (DG.r[k] && DG.r[k].played || 0) + 1, heard: null, state: ctx.state, sr: ctx.sampleRate, session: navigator.audioSession ? navigator.audioSession.type : 'n/a' };
  const bus = AE.bus(), t = ctx.currentTime + 0.05; AE.note(440, t, 0.6, bus, 0.22, 'voice'); AE.note(587.3, t + 0.75, 0.6, bus, 0.22, 'voice'); setTimeout(() => AE.kill(bus, 0.1), 1700);
  let mo = 0, mm = 0; const t1 = performance.now(), mic = DG.mic, h = setInterval(() => {
    try { AE.outAn.getFloatTimeDomainData(AE.outBuf); mo = Math.max(mo, Pitch.rms(AE.outBuf)); if (mic && DG.mic === mic) { (mic.anRaw || mic.an).getFloatTimeDomainData(mic.buf); mm = Math.max(mm, Pitch.rms(mic.buf)); } } catch (e) { }
    if (performance.now() - t1 > 1500) { clearInterval(h); v.outDb = dB(mo); if (mic) v.micDb = dB(mm); v.stateAfter = AE.ctx ? AE.ctx.state : 'none'; const ta = $('#dgReport'); if (ta && document.activeElement !== ta) ta.value = diagReport(); } // لا يُمسّ نصّ حدّده المستخدم للنسخ
  }, 50);
  dgRender();
}
async function dgMic() {
  if (needHealth(() => openDiag(true))) return;
  if (DG.mic) { stopMic(DG.mic); DG.mic = null; }
  DG.r.mic = { asking: true }; dgRender();
  const before = AE.ctx ? AE.ctx.state : 'none', mic = await openMic({ quiet: true });
  let perm = 'n/a'; try { if (navigator.permissions && navigator.permissions.query) perm = (await navigator.permissions.query({ name: 'microphone' })).state; } catch (e) { perm = 'query unsupported'; }
  if (!$('#dg')) { if (mic) stopMic(mic); return; }
  if (!mic) { const e = MIC.err || {}; DG.r.mic = { ok: false, err: (e.name || 'error') + (e.message ? ': ' + e.message : ''), perm }; return dgRender(); }
  DG.mic = mic; const st = T.micSettings || {}, tr = mic.stream.getAudioTracks()[0];
  DG.r.mic = { ok: true, perm, st, label: tr && tr.label, ctxBefore: before, ctxAfter: AE.ctx.state, ctxSr: mic.sr, rec: mic.rec ? (mic.rec.mimeType || '(default)') : 'none', session: navigator.audioSession ? navigator.audioSession.type : 'n/a' };
  dgGo('voice');
}
// ٦٫٧: ثانية صمت أولاً (يُتعلَّم فيها ضجيج الخلفية)، ثم ٥ ثوانٍ «آآآ»: يُقاس المسار الخام (طريقة ٦٫٦) والمسار المعالَج («ميكروفون ضعيف») معاً
function dgVoice() {
  const mic = DG.mic; if (!mic) return dgGo('voice');
  DG.r.voice = { run: true }; dgRender();
  const fr = [], t0 = performance.now(), L = Pitch.liveState({ low: true, lowVoice: (S.voiceHz && S.voiceHz < 140) || S.qarar < 140 }); let ui = 0, nfRaw = 0.002, nfInit = false;
  if (mic.gainNode) try { mic.gainNode.gain.value = 1; } catch (e) { }
  const step = () => {
    if (DG.mic !== mic || !$('#dg')) return;
    const now = performance.now(), el = now - t0, learn = el < 1000;
    (mic.anRaw || mic.an).getFloatTimeDomainData(mic.buf); let z = true; for (let i = 0; i < mic.buf.length; i += 8) if (mic.buf[i] !== 0) { z = false; break; }
    mic.dec = Pitch.decimate(mic.buf, mic.fac, mic.dec); const r = Pitch.rms(mic.dec); let f = null;
    if (r > 0.001) { const y = Pitch.yin(mic.dec, mic.sr / mic.fac, 60, 1000, 0.15); if (y && y.conf > 0.72) f = y.f; }
    // ضجيج الخلفية الخام: يبدأ من ثانية الصمت ثم يتتبّع الحدّ الأدنى (ينزل سريعاً، ويصعد ببطء) — لتقدير نسبة الإشارة إلى الضجيج
    if (r > 0) { if (learn && !nfInit) { nfRaw = r; nfInit = true; } else if (r < nfRaw) nfRaw = nfRaw * 0.8 + r * 0.2; else if (!f) nfRaw = Math.min(r, nfRaw * 1.003); }
    // المعالَج: المرشّحان والكسب في الرسم البياني الصوتي، ثم liveStep
    mic.an.getFloatTimeDomainData(mic.buf); mic.dec2 = Pitch.decimate(mic.buf, mic.fac, mic.dec2);
    const g = L.gain || 1, o = Pitch.liveStep(L, mic.dec2, mic.sr / mic.fac, learn);
    if (!learn) { fr.push({ r, f, z, pf: o.f, g }); if (mic.gainNode) { const ng = Pitch.agc(L, o.r / g, o.f != null); try { mic.gainNode.gain.setTargetAtTime(ng, AE.ctx.currentTime, 0.05); } catch (e) { } } }
    if (now - ui > 120) { ui = now; const Lv = $('#dgLive'); if (Lv) Lv.innerHTML = learn ? `<div class="dgbig">صمتاً…</div><div class="small mute">أقيس ضجيج المكان ثانية واحدة، ثم مُدّ «آآآ»</div>`
      : `<div class="dgbig">${f || o.f ? AR_DIG(Math.round(f || o.f)) + ' هرتز' : '—'}</div><div class="small mute">المستوى ${AR_DIG(dBt(r))} ديسيبل · ${AR_DIG(Math.max(0, Math.ceil((6000 - el) / 1000)))} ث</div><div class="bar" style="margin-top:6px"><i style="width:${Math.min(100, (el - 1000) / 50)}%"></i></div>`; }
    if (el < 6000) requestAnimationFrame(step); else { if (mic.gainNode) try { mic.gainNode.gain.value = 1; } catch (e) { } dgVoiceDone(fr, L, nfRaw); }
  };
  requestAnimationFrame(step);
}
function dgVoiceDone(fr, L, nfRaw) {
  const n = Math.max(1, fr.length), v = fr.filter(x => x.f), pv = fr.filter(x => x.pf), rs = fr.map(x => x.r), vr = (pv.length ? pv : v).map(x => x.r);
  const snr = vr.length && nfRaw > 0 ? Math.round(20 * Math.log10(median(vr) / nfRaw)) : null;
  DG.r.voice = { frames: fr.length, rmsDb: dB(median(rs)), maxDb: dB(Math.max(0, ...rs)), voicedPct: Math.round(v.length / n * 100), procPct: Math.round(pv.length / n * 100), hz: v.length ? Math.round(median(v.map(x => x.f)) * 10) / 10 : pv.length ? Math.round(median(pv.map(x => x.pf)) * 10) / 10 : null, zeroPct: Math.round(fr.filter(x => x.z).length / n * 100),
    vDb: vr.length ? dB(median(vr)) : null, snr, nfDb: dB(nfRaw), gain: L ? Math.round(L.gain * 10) / 10 : 1 };
  const V = DG.r.voice;
  if (v.length >= 30) { S.vrms = clamp(median(v.map(x => x.r)), 0.003, 0.3); } // مستوى صوتك المصوَّت بلا نغمة تُعزف
  if (V.hz) S.voiceHz = V.hz;
  // تشغيل «ميكروفون ضعيف» تلقائياً إن كان صوتك المصوَّت يصل دون −٣٦ ديسيبل، أو أفادت المعالجة كثيراً (+١٥ نقطة)
  const weak = (V.vDb != null && V.vDb < -36) || (V.procPct - V.voicedPct >= 15 && V.voicedPct < 75);
  V.lowAuto = weak && !S.lowMic; if (weak && !S.lowMic) { S.lowMic = true; S.lowMicAuto = true; const c = $('#oLowMic'); if (c) c.checked = true; }
  Store.save(); dgGo('duplex');
}
async function dgFetch(url, opt = {}) {
  const t0 = performance.now(), ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 9000), ms = () => Math.round(performance.now() - t0);
  try { const r = await fetch(url, { cache: 'no-store', signal: ctl.signal, ...opt }); const o = { ok: opt.mode === 'no-cors' ? true : r.ok, status: r.status, type: r.type, ms: ms() }; if (opt.text) o.text = (await r.text()).trim().slice(0, 20); clearTimeout(to); try { ctl.abort(); } catch (e) { } return o; }
  catch (e) { clearTimeout(to); return { ok: false, err: e && e.name || 'error', ms: ms() }; }
}
const tinyWav = () => { const sr = 22050, n = Math.round(sr * 0.25), b = new ArrayBuffer(44 + n * 2), v = new DataView(b), w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.round(Math.sin(2 * Math.PI * 440 * i / sr) * 12000), true); return b; };
function dgIdb() { return new Promise(res => { try { if (!window.indexedDB) return res('unavailable'); const to = setTimeout(() => res('timeout'), 4000), r = indexedDB.open('maqam-diag', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onerror = () => { clearTimeout(to); res('fail ' + (r.error && r.error.name)); }; r.onsuccess = () => { try { const db = r.result, tx = db.transaction('k', 'readwrite'); tx.objectStore('k').put(1, 'x'); tx.oncomplete = () => { clearTimeout(to); db.close(); try { indexedDB.deleteDatabase('maqam-diag'); } catch (e) { } res('ok'); }; tx.onerror = () => { clearTimeout(to); res('write fail ' + (tx.error && tx.error.name)); }; } catch (e) { clearTimeout(to); res('fail ' + e.name); } }; } catch (e) { res('fail ' + e.name); } }); }
async function dgAuto() {
  const R = DG.r; R.auto = { run: true }; const o = {};
  o.same = await dgFetch('audio/test.txt?t=' + Date.now(), { text: true }); o.same.ok = o.same.ok && o.same.text === 'ok';
  o.hosts = {}; await Promise.all(DG_HOSTS.map(async ([h, u]) => { const c = await dgFetch(u, { mode: 'cors' }); if (!c.ok) c.reach = await dgFetch(u, { mode: 'no-cors' }); o.hosts[h] = c; }));
  o.hostOk = !!(o.hosts['everyayah.com'].ok || o.hosts['cdn.islamic.network'].ok);
  o.local = {}; await Promise.all([...LOCAL_AUDIO].map(async id => { o.local[id] = await dgFetch(`audio/${id}/001001.mp3`, { method: 'HEAD' }); }));
  o.localOk = Object.values(o.local).some(x => x.ok);
  const t0 = performance.now();
  try { const C = window.OfflineAudioContext || window.webkitOfflineAudioContext, ctx = AE.ctx || new C(1, 22050, 22050); const b = await new Promise((ok, no) => { const p = ctx.decodeAudioData(tinyWav(), ok, no); if (p && p.then) p.then(ok, no); }); o.decode = `ok ${b.duration.toFixed(3)}s ${b.sampleRate}Hz ${Math.round(performance.now() - t0)}ms`; } catch (e) { o.decode = 'fail ' + (e && e.name || e); }
  o.idb = await dgIdb(); try { localStorage.setItem('__dg', '1'); localStorage.removeItem('__dg'); o.ls = 'ok'; } catch (e) { o.ls = 'fail ' + e.name; }
  if (DG.r !== R) return; R.auto = o; if (DG.cur === 'auto') DG.cur = 'done'; dgRender();
}
function diagReport() {
  const R = DG.r, c = AE.ctx, N = navigator, L = [], kv = o => Object.entries(o).map(([k, v]) => k + '=' + v).join(', ');
  const tone = v => !v ? 'not run' : v.skipped ? 'skipped' : `${v.heard === true ? 'HEARD' : v.heard === false ? 'NOT HEARD' : 'no answer'} (ctx ${v.state}${v.stateAfter ? '→' + v.stateAfter : ''}, sr ${v.sr}, session ${v.session}, engineOut ${v.outDb ?? '?'} dB${v.micDb != null ? ', micDuringTone ' + v.micDb + ' dB' : ''})`;
  const fx = x => !x ? 'pending' : x.ok ? `ok ${x.status || ''} ${x.ms}ms` : `${x.err ? 'blocked/failed (' + x.err + ')' : 'http ' + x.status} ${x.ms}ms`;
  let mr = 'unsupported'; try { if (window.MediaRecorder) mr = 'supported; isTypeSupported: ' + ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/aac', 'audio/ogg'].filter(t => { try { return MediaRecorder.isTypeSupported(t); } catch (e) { return false; } }).join(',') + (R.mic && R.mic.rec ? '; recorder mimeType=' + R.mic.rec : ''); } catch (e) { }
  let dm = 'n/a'; try { dm = matchMedia('(display-mode: standalone)').matches; } catch (e) { }
  L.push('Maqam trainer — device report', 'version: ' + VERSION, 'time: ' + new Date().toISOString(), 'userAgent: ' + N.userAgent);
  L.push(`screen: ${screen.width}x${screen.height} dpr=${window.devicePixelRatio} touch=${N.maxTouchPoints || 0} lang=${N.language}`);
  L.push(`standalone: navigator.standalone=${N.standalone}, display-mode standalone=${dm}, sw=${!!(N.serviceWorker && N.serviceWorker.controller)}`);
  L.push('audioContext: ' + (c ? `state=${c.state}, sampleRate=${c.sampleRate}, baseLatency=${c.baseLatency ?? 'n/a'}, outputLatency=${c.outputLatency ?? 'n/a'}` : 'not created'));
  L.push('audioContext.events: ' + (AE.log.slice(-8).join(' | ') || 'none'));
  L.push('audioSession.type: ' + (N.audioSession ? N.audioSession.type : 'not available'));
  L.push('tone: ' + tone(R.tone));
  const m = R.mic; L.push('mic.permission: ' + (!m ? 'not run' : m.ok === false ? `FAILED ${m.err} (permissions.query=${m.perm})${m.skipped ? ', then skipped' : ''}` : m.skipped ? 'skipped' : m.asking ? 'waiting' : m.ok ? `granted (permissions.query=${m.perm}; ctx ${m.ctxBefore}→${m.ctxAfter}, analyser sr ${m.ctxSr}, session ${m.session}, label "${m.label || ''}")` : `FAILED ${m.err} (permissions.query=${m.perm})`));
  const st = m && m.st; L.push('mic.settings: ' + (st ? kv({ sampleRate: st.sampleRate, echoCancellation: st.echoCancellation, noiseSuppression: st.noiseSuppression, autoGainControl: st.autoGainControl, channelCount: st.channelCount, latency: st.latency, sampleSize: st.sampleSize }) : 'n/a'));
  L.push('mic.constraints: ' + (T.micReq ? `requested=${T.micReq.req}${T.micReq.level ? ' (fallback ' + T.micReq.level + ')' : ''}; applied=${T.micReq.applied || 'n/a'}; granted ec=${st ? st.echoCancellation : '?'} ns=${st ? st.noiseSuppression : '?'} agc=${st ? st.autoGainControl : '?'} ch=${st ? st.channelCount ?? 'n/a' : '?'}` : 'not opened'));
  const v = R.voice; L.push('mic.test5s: ' + (!v ? 'not run' : v.skipped ? 'skipped' : v.run ? 'running' : kv({ rmsDb: v.rmsDb, maxDb: v.maxDb, voiced: v.voicedPct + '%', medianHz: v.hz, zeroFrames: v.zeroPct + '%', frames: v.frames })));
  if (v && !v.run && !v.skipped && v.procPct != null) {
    L.push('mic.chain: highpass 65 Hz + lowpass 1400 Hz + software AGC (cap ×32) + noise floor learned 1 s + adaptive YIN threshold + flatness check + hysteresis; lowMic=' + (S.lowMic ? 'on' + (S.lowMicAuto ? ' (auto)' : '') : 'off'));
    L.push(`mic.processing: voiced raw ${v.voicedPct}% → processed ${v.procPct}%; effectiveGain ×${v.gain} (${v.gain > 0 ? '+' + Math.round(20 * Math.log10(v.gain)) : 0} dB); voicedLevel ${v.vDb ?? '?'} dB; noiseFloor ${v.nfDb} dB; SNR ≈ ${v.snr ?? '?'} dB`);
  }
  if (T.lastLive) L.push(`mic.lastSession: lowMic=${T.lastLive.low} gain ×${Math.round(T.lastLive.gain * 10) / 10} SNR ≈ ${T.lastLive.snr != null ? Math.round(T.lastLive.snr) : '?'} dB`);
  L.push('toneWithMic: ' + tone(R.duplex));
  const A = R.auto && !R.auto.run ? R.auto : null;
  L.push('fetch.sameOrigin audio/test.txt: ' + (A ? fx(A.same) + (A.same.text != null ? ' body="' + A.same.text + '"' : '') : 'pending'));
  DG_HOSTS.forEach(([h]) => { const x = A && A.hosts[h]; L.push(`fetch.${h}: ` + (!x ? 'pending' : x.ok ? 'cors ok ' + x.ms + 'ms' : `cors BLOCKED (${x.err || 'http ' + x.status}, ${x.ms}ms); reachable no-cors: ${x.reach && x.reach.ok ? 'yes ' + x.reach.ms + 'ms' : 'no' + (x.reach && x.reach.err ? ' (' + x.reach.err + ')' : '')}`)); });
  L.push('localAudio: ' + (A ? [...LOCAL_AUDIO].map(id => id + '=' + (A.local[id].ok ? 'present' : 'missing' + (A.local[id].status ? ' ' + A.local[id].status : ''))).join(', ') : 'pending'));
  L.push('decodeAudioData(wav): ' + (A ? A.decode : 'pending'));
  L.push('mediaRecorder: ' + mr);
  L.push('indexedDB: ' + (A ? A.idb : 'pending') + '; localStorage: ' + (A ? A.ls : 'pending'));
  L.push(essLine());
  L.push('humanVoice: ' + (RV.ready ? `ready (${HV.name}; f0=${Math.round(RV.f0)}Hz; ${(RV.x.length / RV.sr).toFixed(2)}s)` : 'not loaded') + '; guideInstrument=' + S.inst);
  L.push(`settings: qarar=${S.qarar}Hz tol=${S.tol} drone=${S.dvol} guideLive=${!!S.guideLive} follow=${!!S.follow} micCheck=${S.micCheck ? (S.micCheck.skipped ? 'skipped' : S.micCheck.reliable + '/' + S.micCheck.drop + 'dB') : 'none'} voiceLevel=${S.vrms ? dB(S.vrms) + 'dB' : 'unknown'}`);
  const q = T.qari; L.push('lastQari: ' + (q ? `${q.key} source=${q.url || 'none'} analysed=${!!q.ref}${q.tries ? ' tries=' + q.tries.map(x => (x.ok ? 'ok ' : 'fail ') + x.u.replace(/^https:\/\/([^/]+).*/, '$1') + (x.err ? '(' + x.err + ')' : '')).join(', ') : ''}` : 'none'));
  L.push(`chart: single contour canvas ${Math.round(Chart.W)}x${Math.round(Chart.H)}@${Chart.dpr} mode=${Chart.mode()} sideDegrees=${!!S.sideDeg} drawFps=${Chart.fps ? Math.round(Chart.fps) : 'n/a'} drawMs=${Chart.ms != null ? Chart.ms.toFixed(1) : 'n/a'}`);
  const E = window.__errs || []; L.push('errors (' + E.length + '):' + (E.length ? '' : ' none')); E.slice(-15).forEach(e => L.push('  - ' + e));
  return L.join('\n');
}
function dgCopy() {
  const txt = diagReport(), ta = $('#dgReport'), msg = $('#dgCopyMsg'); if (ta) ta.value = txt;
  const ok = () => { if (msg) msg.innerHTML = '<b style="color:var(--lap)">نُسخ التقرير ✓</b> الصقه في رسالتك.'; };
  const fallback = () => { if (ta) { ta.focus(); ta.select(); try { ta.setSelectionRange(0, txt.length); } catch (e) { } let done = false; try { done = document.execCommand('copy'); } catch (e) { } if (done) return ok(); } if (msg) msg.innerHTML = '<b style="color:var(--ver)">لم يُسمح بالنسخ التلقائي.</b> النص محدَّد في المربع أدناه: المس المربع مطوّلاً واختر «نسخ».'; };
  try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(ok, fallback); else fallback(); } catch (e) { fallback(); }
}
function dgAct(a) {
  const k = DG.cur;
  if (a === 'copy') return dgCopy();
  if (a === 'again') return openDiag();
  if (a === 'tone' || a === 'duplex') return dgTone(a);
  if (a === 'mic') return dgMic();
  if (a === 'voice') return dgVoice();
  if (a === 'heard' || a === 'notheard') { if (DG.r[k]) DG.r[k].heard = a === 'heard'; if (k === 'duplex') { stopMic(DG.mic); DG.mic = null; } return dgGo(dgNext(k)); }
  if (a === 'next') return dgGo(dgNext(k));
  if (a === 'skip') {
    DG.r[k] = { ...(DG.r[k] || {}), skipped: true, run: false };
    if (k === 'mic') ['voice', 'duplex'].forEach(x => { DG.r[x] = { skipped: true }; });
    if ((k === 'mic' || k === 'duplex') && DG.mic) { stopMic(DG.mic); DG.mic = null; }
    return dgGo(k === 'mic' ? dgNext('duplex') : dgNext(k));
  }
}

/* ================= الورقة السفلية والإعدادات ================= */
// ٦٫٦: «معلّم المقامات» وكيل صوتي على ElevenLabs يُفتح في نافذة مستقلة (لا يُضمَّن، كي لا ينازع الأداة الميكروفون)
const TEACHER_URL = 'https://elevenlabs.io/app/talk-to?agent_id=agent_9001m8n4dcgbeh5bdd77fey6j5zw';
const TEACHER_NOTE = 'يشرح بالصوت ولا يحكم على نغمتك؛ اللوحة هي التي تقيس. يستهلك رصيد ElevenLabs.';
function askTeacher() {
  stopSession(true); wuStop(); clearPreview(); if (DG.mic) { stopMic(DG.mic); DG.mic = null; }
  const had = MIC.all.size; for (const st of [...MIC.all]) { try { st.getTracks().forEach(t => t.stop()); } catch (e) { } MIC.all.delete(st); }
  if (had) micClosed(); try { AE.stopAll(); } catch (e) { }
  window.open(TEACHER_URL, '_blank', 'noopener'); if (IS_LOCAL) T.teacherOpened = TEACHER_URL;
}
function openSheet(html) { $('#pane').innerHTML = html; $('#sheet').classList.add('on'); $('#pane').scrollTop = 0; }
function closeSheet() { wuStop(); if (DG.mic) { stopMic(DG.mic); DG.mic = null; } $('#sheet').classList.remove('on'); if (PV.btn || PV.timers.length) { clearPreview(); AE.stopAll(); } }
function openSettings() {
  openSheet(`<div class="grab"></div><div class="between"><h2>صوتك والإعدادات</h2><button class="x" data-close aria-label="إغلاق">×</button></div>
  <div class="card"><b>القرار (نغمة البداية لكل المقامات)</b>
   <div class="between" style="margin-top:6px"><button class="btn" data-qstep="-50">−¼</button><div style="text-align:center"><div style="font-family:Amiri,serif;font-size:32px" id="qVal">${AR_DIG(Math.round(S.qarar))}</div><div class="small mute">هرتز، ${hzName(S.qarar)}</div></div><button class="btn" data-qstep="50">+¼</button></div>
   <input type="range" id="qRange" min="${Math.round(1200 * Math.log2(70 / 55))}" max="${Math.round(1200 * Math.log2(440 / 55))}" step="50" value="${Math.round(1200 * Math.log2(S.qarar / 55))}" aria-label="القرار">
   <div class="row"><button class="btn" data-hear="${S.qarar}">اسمع القرار</button><button class="chip" data-preset="110">رجل منخفض</button><button class="chip" data-preset="147">رجل متوسط</button><button class="chip" data-preset="220">امرأة منخفض</button><button class="chip" data-preset="294">امرأة متوسط</button></div>
   <p class="small mute">لا تعرف قرارك؟ افتح الدرس الأول «صوتك وقرارك» في الدروس.</p></div>
  <div class="card"><b>دقة التقييم</b><div class="row" style="margin-top:6px">${[['beg', 'مبتدئ ±٣٥ سنت'], ['mid', 'متوسط ±٢٢'], ['adv', 'متقدم ±١٤']].map(([k, l]) => `<button class="chip ${S.tol === k ? 'on' : ''}" data-tol="${k}">${l}</button>`).join('')}</div>
   <p class="small mute">والدرجة المميِّزة (لها في مقام آخر بديل على ٥٠ سنتاً أو أقل) سماحيتها أضيق: ±٢٥ أو أقل، ويُشترط أن تكون أقرب إلى الهدف منها إلى البديل. ويُحكم على وسيط ٣٠٠ م ث لا على لحظة واحدة.</p></div>
  <div class="card"><b>صوت النغمة المرشدة</b><div class="row" style="margin-top:6px">${[['singer', 'صوت بشري حقيقي'], ['voice', 'صوت بشري مركّب'], ['pure', 'نغمة نقية']].map(([k, l]) => `<button class="chip ${S.inst === k ? 'on' : ''}" data-inst="${k}">${l}</button>`).join('')}</div>
   <p class="small mute">${HV.short}</p></div>
  <div class="card"><b>مستوى نغمة القرار الثابتة</b><div class="row" style="margin-top:6px">${[['off', 'بلا'], ['low', 'منخفض'], ['mid', 'متوسط'], ['high', 'مرتفع']].map(([k, l]) => `<button class="chip ${S.dvol === k ? 'on' : ''}" data-dvol="${k}">${l}</button>`).join('')}</div></div>
  <div class="card"><b>المعلّم الصوتي</b><p class="small mute" style="margin:2px 0 6px">${TEACHER_NOTE}</p><button class="btn" data-teacher>اسأل المعلّم 🎙</button></div>
  <div class="card"><b>فحص جهازي</b><p class="small mute" style="margin:2px 0 6px">إن لم تسمع صوتاً، أو لم يظهر خط صوتك، أو لم يعمل «قلّد القارئ»: افحص جوالك خطوة خطوة وانسخ التقرير.</p><button class="btn pri" data-diag>افتح فحص جهازي</button></div>
  <div class="card"><b>صوتك وصحته</b><div class="row" style="margin-top:6px"><button class="chip" data-health>التنبيه الصحي</button><button class="chip" data-mcsheet>فحص الميكروفون${S.micCheck && S.micCheck.reliable != null ? (S.micCheck.reliable ? ' ✓' : ': غير موثوق') : ''}</button><button class="chip" data-warm="short">إحماء قصير</button><button class="chip" data-warm="cool">تبريد</button></div>
   <p class="small mute">زمن التصويت اليوم: ${AR_DIG(Math.round((S.voiced.day === dayKey() ? S.voiced.sec : 0) / 60))} دقيقة، ويُعرض التبريد عند ${AR_DIG(VOICE_LIMIT / 60)} دقيقة.</p></div>
  <p class="small mute">الإصدار ${VERSION}</p>
  <p class="small mute" id="essCredit">${ESS_CREDIT}</p>
  <details class="card"><summary>عن الأداة</summary><p class="small">${esc(D.about)}</p>${maddNote()}<p class="small">ما لا تقيسه الأداة: أحكام التجويد (الغنة والإخفاء والإدغام والتفخيم والروم والقلقلة ولحن الحروف) تُدرَّس استماعاً وتقليداً بلا درجة، والإشمام إشارة بلا صوت. ولا يُقاس جمال الصوت ولا الرنين ولا المعنى ولا الخشوع، ولا تُعطى درجة شاملة للتلاوة. وتقدير المقام تقدير لا تعرّف يقيني، ودرجات نصف البيمول لا يُدّعى أنها مقيسة من التلاوة.</p><p class="small">ألوان التجويد في نص الآية: من بيانات مشروع quran-g2p لمختبر القرآن (Quran-Lab) برخصة NPL-1.3 (مجانية، ولا يجوز بيعها ولا أخذ مقابل عليها)، تُنزَّل من مصدرها عند أول استعمال وتُحفظ على جهازك فقط، ويذكر المصدر أنها لرواية حفص عن عاصم على نص تنزيل العثماني ١٫١ (tanzil.net). ويمكن إطفاؤها من «خيارات».</p><p class="small">${HV.note}</p></details>
  <div id="resetBox"><button class="btn ghost" data-reset>مسح تقدّمي</button></div>`);
}
function setQarar(hz) { S.qarar = clamp(Math.round(hz * 10) / 10, 60, 480); $('#qText').textContent = 'القرار ' + AR_DIG(Math.round(S.qarar)) + ' هرتز'; const v = $('#qVal'); if (v) v.textContent = AR_DIG(Math.round(S.qarar)); Store.save(); }

/* ================= التنقّل والأحداث ================= */
function go(v) { wuStop(); if (v !== 'train') seqStop(); document.querySelectorAll('.view').forEach(x => x.classList.toggle('on', x.id === 'v-' + v)); document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.v === v)); if (v !== 'train') stopSession(true); if (v === 'train') requestAnimationFrame(() => Chart.resize()); if (location.hash.slice(1) !== v) history.replaceState(null, '', '#' + v); scrollTo(0, 0); }
function renderAll() { setQarar(S.qarar); renderLessons(); renderLib(); renderQuiz(); $('#oFollow').checked = !!S.follow; $('#oFollowQ').checked = !!S.followQ; $('#oGuide').checked = !!S.guideLive; $('#oSide').checked = !!S.sideDeg; memoAyah(); $('#oLowMic').checked = !!S.lowMic; lowMicTip(); $('#speeds').innerHTML = SPEEDS.map(([v, l]) => `<button class="chip ${S.speed === v ? 'on' : ''}" data-speed="${v}">${l}</button>`).join(''); $('#engines').innerHTML = [['basic', 'الأساسي'], ['ess', 'إسنشيا (أدق، أبطأ)']].map(([v, l]) => `<button class="chip ${(S.engine || 'basic') === v ? 'on' : ''}" data-engine="${v}" aria-pressed="${(S.engine || 'basic') === v}">${l}</button>`).join(''); if (T.m) { Chart.tol = TOL[S.tol]; Chart.setup(T.m, curTargets()); } }

document.addEventListener('click', async e => {
  if (e.target.closest && e.target.closest('[data-tjoff]')) { S.tj = false; Store.save(); return tjRefresh(); }
  const mb = e.target.closest && e.target.closest('[data-memo]'); if (mb) { S.memo = +mb.dataset.memo; Store.save(); memoAyah(); return Chart.draw(); }
  const b = e.target.closest('button,[data-close]'); if (!b) { if (e.target === $('#sheet')) closeSheet(); return; }
  const d = b.dataset;
  if (b.closest('#tabs')) return go(d.v);
  if ('close' in d) return closeSheet();
  if ('diag' in d) return openDiag();
  if ('teacher' in d) return askTeacher();
  if (d.dg) return dgAct(d.dg);
  if ('hack' in d) { S.healthAck = true; Store.save(); closeSheet(); const f = HG.after; HG.after = null; if (f) f(); return; }
  if ('health' in d) return healthCard();
  if ('mcsheet' in d) { if (!needHealth(() => micCheckSheet())) micCheckSheet(); return; }
  if ('mcheck' in d) return micCheckRun();
  if ('mlater' in d) { S.micCheck = { skipped: true, at: Date.now() }; Store.save(); closeSheet(); const f = MC.after; MC.after = null; if (f) f(); return; }
  if ('mcont' in d) { closeSheet(); const f = MC.after; MC.after = null; if (f) f(); return; }
  if ('pain' in d) return painStop();
  if ('ds' in d) return dsStart();
  if ('dsnext' in d) { if (DS_ST[DS.st][0] === 'warm' || DS_ST[DS.st][0] === 'cool') { wuStop(); closeSheet(); } stopSession(true); return dsNext(); }
  if ('dsend' in d) { wuStop(); closeSheet(); stopSession(true); return dsFinish(true); }
  if (d.warm) return openWarm(d.warm);
  if (d.wu) { if (d.wu === 'go') { if (WU.run) wuStop(); else { WU.run = true; clearInterval(WU.h); WU.h = setInterval(wuTick, 1000); } return renderWarm(); } if (d.wu === 'next') return wuNext(); if (d.wu === 'tone') return wuTone(); if (d.wu === 'skip') { const k = WU.kind; wuStop(); WU.kind = null; closeSheet(); if (DS.on && (k === 'day' || k === 'cday')) dsNext(); return; } return; }
  if ('cough' in d) { (T.pauseWarn || []).pop(); return renderPauses(); }
  if (d.trainx) { const [id, k] = d.trainx.split(':'); closeSheet(); go('train'); if (T.src === 'qari') setSrc('ex'); return setTrain(id, k); }
  if (d.open) return openMaqam(d.open);
  if (d.ping) { AE.init(); AE.ping(+d.ping); if (d.ping2) setTimeout(() => AE.ping(+d.ping2), 1000); return; }
  if (d.playx) { const [id, k] = d.playx.split(':'); return playPreview(id, k, b); }
  if (d.train) { closeSheet(); go('train'); return setTrain(d.train, 'scale'); }
  if (d.porder) { S.pathOrder = d.porder === 'sanaa' ? 'sanaa' : 'tilawa'; pending = null; Store.save(); return renderLessons(); }
  if (d.lesson) return openLesson(+d.lesson);
  if ('breathe' in d) return breatheGuide();
  if (d.lqari) { const [i, k] = d.lqari.split(':').map(Number); const st = lessonList()[i].steps[k]; pending = { i, k }; closeSheet(); go('train'); $('#qReciter').value = st.r || 'husarym'; $('#qSurah').value = st.su || 1; fillAyat(); $('#qAyah').value = st.ay || 1; T.qari = null; setSrc('qari'); return; }
  if ('rangelive' in d) return rangeLive();
  if (d.mark) { const [i, k] = d.mark.split(':').map(Number); const l = lessonList()[i]; const key = l.id + ':' + k; S.done[key] = !S.done[key]; Store.save(); renderLessons(); return openLesson(i); }
  if (d.ltrain) { const [i, k] = d.ltrain.split(':').map(Number); const s = lessonList()[i].steps[k]; pending = { i, k }; closeSheet(); go('train'); if (T.src === 'qari') setSrc('ex'); return setTrain(s.m, s.ex); }
  if (d.lquiz) { const [i, k] = d.ltrain ? [] : d.lquiz.split(':').map(Number); const s = lessonList()[i].steps[k]; closeSheet(); go('ear'); Q.type = s.qt || 'maqam'; Q.lesson = { i, k, need: 4, got: 0, n: 0, focus: lessonList()[i].focus }; return newQ(); }
  if (d.qt) { Q.type = d.qt; Q.cur = null; return renderQuiz(); }
  if (d.q === 'new') return newQ();
  if (d.q === 'again') return Q.cur && Q.cur.play();
  if (d.ans) { if (!Q.cur) return; markDay(); const ok = d.ans === Q.cur.ans; S.quiz.n++; if (ok) S.quiz.r++; if (Q.lesson) { Q.lesson.n++; if (ok) Q.lesson.got++; if (Q.lesson.got >= Q.lesson.need) { const l = lessonList()[Q.lesson.i]; S.done[l.id + ':' + Q.lesson.k] = true; toast('أحسنت! نجحت في اختبار الأذن لدرس ' + l.title); Q.lesson = null; renderLessons(); } } Store.save(); renderQuiz(d.ans); if (!ok) setTimeout(() => Q.cur && Q.cur.play(), 300); return; }
  if (d.speed) { S.speed = +d.speed; Store.save(); renderAll(); return; }
  if (d.engine) { if ((S.engine || 'basic') === d.engine) return; S.engine = d.engine; ESS.warned = false; Store.save(); renderAll(); toast(d.engine === 'ess' ? 'محرّك «إسنشيا»: يُحمَّل عند تحليل تلاوة القارئ' : 'عاد التحليل إلى المحرّك الأساسي'); if (T.src === 'qari' && T.qari && T.qari.buf) loadAyah(); return; }
  if (d.tonic) return renderUpload(d.tonic);
  if (b.id === 'bReplay') return replayUpload();
  if (b.id === 'bHearMe') return replayLive();
  if ('again' in d) return startLive();
  if (d.octfix) { setQarar(S.qarar * +d.octfix); toast('القرار الآن ' + AR_DIG(Math.round(S.qarar)) + ' هرتز'); return startLive(); }
  if (b.id === 'bOver') { stopSession(true); Chart.overview = true; return Chart.draw(); }
  if (b.id === 'bListen') {
    if (T.seq && T.seq.mode === 'listen' && (T.seq.gap || T.sess)) { stopSession(true); return seqEnd(); }
    if (T.sess && T.sess.mode === 'listen') return stopSession(true);
    if (T.src !== 'qari' && T.kind === 'qafla' && !T.m.qafla) return toast('لا قفلة منصوصة؛ خذها من القارئ.');
    if (T.src !== 'qari' && T.kind === 'madd246') return toast('تمرين زمن بلا نموذج مسموع: اضغط «ابدأ» وقل «قَا».');
    if (T.src === 'qari') { if (!T.seq && T.qari && T.qari.ref && seqStart('listen')) seqProgress('تسمع الآن: الآية ' + AR_DIG(T.seq.i)); return qariListen(); }
    return startPlayback('listen');
  }
  if (d.src) return setSrc(d.src);
  if ('qlisten' in d) return qariListen();
  if (d.qtonic) return setQariTonic(d.qtonic);
  if ('qcap' in d) return qariCapture();
  if (b.id === 'bLive') { if (T.seq && T.seq.gap) return seqEnd(); if (T.sess && T.sess.mode === 'live') return stopSession(); return startLive(); }
  if ('seqstop' in d) { if (T.sess && T.sess.mode === 'live') return stopSession(); stopSession(true); return seqEnd(); }
  if ('seqagain' in d || d.seqone) { const L = T.lastSeq; if (!L) return; const a = d.seqone ? +d.seqone : L.from; $('#qAyah').value = a; await loadAyah(); $('#qTo').value = d.seqone ? a : L.to; fillTo(); if (!d.seqone && T.qari && T.qari.ref) startLive(); return; }
  if (b.id === 'qChip') return openSettings();
  if (d.qstep) { setQarar(S.qarar * Math.pow(2, +d.qstep / 1200)); const r = $('#qRange'); if (r) r.value = Math.round(1200 * Math.log2(S.qarar / 55)); AE.init(); AE.ping(0, 0.7); return; }
  if (d.preset) { setQarar(+d.preset); return openSettings(); }
  if (d.hear) { AE.init(); const bus = AE.bus(); AE.note(+d.hear, AE.ctx.currentTime + 0.02, 1.4, bus); setTimeout(() => AE.kill(bus), 2000); return; }
  if (d.setq) { setQarar(+d.setq); toast('اعتُمد القرار ' + AR_DIG(Math.round(+d.setq)) + ' هرتز لكل المقامات'); const l = lessonList()[0]; S.done[l.id + ':' + l.steps.findIndex(s => s.a === 'range')] = true; Store.save(); renderAll(); return; }
  if (d.tol) { S.tol = d.tol; Store.save(); return openSettings(); }
  if (d.inst) { S.inst = d.inst; Store.save(); AE.init(); if (d.inst === 'singer' && !RV.ready) { toast('أجهّز الصوت البشري…'); RV.auto().then(ok => { if (!ok) toast('تعذّر تحميل الصوت البشري الآن، فأستعمل المركّب مؤقتاً'); else if (S.inst === 'singer') AE.ping(0, 1.2); }); } else AE.ping(0, 1.2); return openSettings(); }
  if (d.dvol) { S.dvol = d.dvol; Store.save(); AE.init(); AE.droneOn(S.qarar); setTimeout(() => AE.droneOff(), 1500); return openSettings(); }
  if ('reset' in d) { const b = $('#resetBox'); if (b) b.innerHTML = '<div class="note v small"><b>متأكد؟</b> يُمسح كل تقدّمك في الدروس ونتائجك، ولا يمكن استرجاعه.<div class="row" style="margin-top:6px"><button class="btn voice" data-resetyes>نعم، امسح</button><button class="btn" data-resetno>إلغاء</button></div></div>'; return; }
  if ('resetno' in d) { const b = $('#resetBox'); if (b) b.innerHTML = '<button class="btn ghost" data-reset>مسح تقدّمي</button>'; return; }
  if ('resetyes' in d) { S.done = {}; S.best = {}; S.quiz = { r: 0, n: 0 }; Store.save(); renderAll(); closeSheet(); return toast('مُسح التقدّم'); }
});
document.addEventListener('input', e => { if (e.target.id === 'qRange') setQarar(55 * Math.pow(2, +e.target.value / 1200)); });
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'tMaqam') return setTrain(t.value);
  if (t.id === 'qSurah') { fillAyat(); return loadAyah(); }
  if (t.id === 'qAyah' || t.id === 'qReciter') return loadAyah();
  if (t.id === 'qTo') { seqStop(); return fillTo(); }
  if (t.id === 'qRep') { S.qRep = +t.value; Store.save(); seqStop(); return; }
  if (t.id === 'tEx') return setTrain(null, t.value);
  if (t.id === 'rvSu') { const su = QURAN.find(q => q.n === +t.value) || QURAN[0]; $('#rvAy').innerHTML = Array.from({ length: su.count }, (_, i) => `<option value="${i + 1}">الآية ${AR_DIG(i + 1)}</option>`).join(''); return; }
  if (t.id === 'oFollow') { S.follow = t.checked; Store.save(); return; }
  if (t.id === 'oFollowQ') { S.followQ = t.checked; Store.save(); return; }
  if (t.id === 'oTj') { S.tj = t.checked; Store.save(); if (S.tj) TJ.need(); return tjRefresh(); }
  if (t.id === 'oGuide') { S.guideLive = t.checked; Store.save(); return; }
  if (t.id === 'oLowMic') { S.lowMic = t.checked; S.lowMicAuto = false; Store.save(); lowMicTip(); return toast(t.checked ? 'ميكروفون ضعيف: كسب أعلى وترشيح للضجيج من الجلسة التالية' : 'عاد الميكروفون إلى الوضع العادي'); }
  if (t.id === 'oSide') { S.sideDeg = t.checked; Store.save(); Chart.strip = null; return Chart.draw(); }
  if (t.id === 'fUp' && t.files[0]) { closeSheet(); analyseFile(t.files[0]); t.value = ''; return; }
  if (t.id === 'fRange' && t.files[0]) { analyseFile(t.files[0], 'range'); t.value = ''; return; }
});
$('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') closeSheet(); });
// ٦٫٤: لمس بطاقة خط اللحن يُسمعك القارئ ومؤشر يتحرك على الخط
// ٦٫٥: والبطاقة هي اللوحة في الوضعين: لمسها كزر «اسمع» (في التمارين يُسمعك التمرين)
const ctTap = () => { if (T.sess && T.sess.mode !== 'listen') return; if (T.src === 'qari' && !(T.qari && T.qari.ct) && !(T.sess && T.sess.mode === 'listen')) return; $('#bListen').click(); };
$('#ayahText').addEventListener('click', e => { const t = e.currentTarget; if (t.classList.contains('memo')) { e.stopPropagation(); t.classList.toggle('peek'); } });
$('#ctCard').addEventListener('click', ctTap); $('#ctCard').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ctTap(); } });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { Chart._tw = null; Chart.strip = null; Chart.draw(); });
if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => { Chart._tw = null; Chart.strip = null; Chart.draw(); });
try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => Chart.draw()); } catch (e) { }
// ٦٫٣: استئناف الصوت مع كل لمسة، وعند العودة إلى الصفحة (لا بعد «ألم/بحة»)
['touchend', 'click', 'keydown'].forEach(ev => document.addEventListener(ev, e => { if (e.target && e.target.closest && e.target.closest('[data-pain]')) return; AE.wake(); }, true));
document.addEventListener('visibilitychange', () => { if (document.hidden) AE.silOff(); else AE.wake(); });
addEventListener('pageshow', () => AE.wake()); addEventListener('focus', () => AE.wake());
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });

/* ================= البدء ================= */
$('#tMaqam').innerHTML = D.maqamat.map(m => `<option value="${m.id}">${esc(m.name)}</option>`).join('');
$('#tEx').innerHTML = EX.map(([k, l]) => `<option value="${k}">${l}</option>`).join('');
$('#qReciter').innerHTML = RECITERS.map(r => `<option value="${r.id}">${esc(rcLabel(r))}</option>`).join(''); $('#qSurah').innerHTML = QURAN.map(q => `<option value="${q.n}">${esc(q.name)}</option>`).join(''); fillAyat(); fillTo(); T.src = 'ex';
Store.load(); T.m = D.maqamat[0]; Chart.init(); renderAll(); setTrain(D.maqamat[0].id, 'scale');
const start = location.hash.slice(1); go(['lessons', 'lib', 'train', 'ear'].includes(start) ? start : 'lessons');
badges(); Store.remote(); KV.set('rv', null).catch(() => { }); try { localStorage.removeItem('kv:rv'); } catch (e) { } // ٧٫٥: حذف أي مقطع محفوظ من تلاوة
if (S.inst === 'singer') RV.auto(); // ٧٫٦: تجهيز الصوت البشري عند الفتح
/* تنبيه أول الدخول: يظهر عند كل فتح للتطبيق (يُتخطّى في الاختبارات المحلية إلا مع ?notice) */
{ const n = $('#notice'); if (n && (!IS_LOCAL || /[?&]notice/.test(location.search))) { n.hidden = false; const ok = $('#noticeOk'); ok.focus(); ok.addEventListener('click', () => { n.hidden = true; }); } }
if (IS_LOCAL) { window.__T = T; window.__S = S; window.__C = Chart; window.__A = AN; window.__AE = AE; window.__MIC = MIC; T.api = { RUN, runEst, runSrc, estJoin, maqamEst, estRun, EST_DRIFT, EST, EST_REL, setQariTonic, TJ, tjAlign, noBasmala, CT, ESS, essTrack, essLine, RV, HV, wavPCM, wavSegs, tolFor, okAt, exNotes, buildTargets, MQ, WARM, COOL, wuList, comfortHz, maddOK, setTrain, openWarm, segments, VOICE_LIMIT, DG, diagReport, ayahUrls, RECITERS, QURAN, loadSegs, WSEG, TEACHER_URL, setSrc, renderCal, memoHead, DS, DS_ST, dsPick, dsToday, dsStart, dsNext, dsFinish, dsPath, dayNum, prepAyah, PREP, seqStart, seqStep, seqEnd, seqAfter, fillTo, loadAyah, startPlayback, solRow, solOf, lessonList, lessonOpen, lessonDone }; }
if ('serviceWorker' in navigator && location.protocol === 'https:' && !/claude|anthropic/.test(location.hostname)) {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => { });
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !sessionStorage.getItem('swr')) { sessionStorage.setItem('swr', '1'); location.reload(); } });
}
}
