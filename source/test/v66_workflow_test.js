// اختبار وحدة لسير العمل (٦٫٦): تحويل jq لاستجابة Quran.com، واختيار التلاوة، ثم السكربت كاملاً على عيّنات محفوظة
// التشغيل: node test/v66_workflow_test.js (بعد ./build.sh؛ يحتاج jq وbash، وإلا يُختبر المنطق المكافئ بـjs)
const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os');
const SC = path.join(__dirname, '..', 'dist', '.github', 'scripts'), FX = path.join(__dirname, 'fixtures', 'qc');
let fails = 0; const rec = (n, ok, info) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}: ${info}`); };
const hasJq = spawnSync('jq', ['--version']).status === 0;
const jq = (args, file) => JSON.parse(execFileSync('jq', ['-c', ...args, file], { encoding: 'utf8' }) || 'null');

// المنطق نفسه بـjs (احتياط إن لم يوجد jq، ومرجع للمقارنة إن وُجد)
function entriesJS(j) {
  const pad3 = n => ('000' + n).slice(-3), full = u => /^https?:\/\//.test(u) ? u : u.startsWith('//') ? 'https:' + u : 'https://verses.quran.com/' + u.replace(/^\//, '');
  const items = [...(Array.isArray(j.audio_files) ? j.audio_files : []), ...(Array.isArray(j.verses) ? j.verses : []).filter(v => v.audio && typeof v.audio === 'object').map(v => ({ ...v.audio, verse_key: v.verse_key }))]
    .filter(x => x && typeof x.url === 'string' && x.url);
  return items.map(x => {
    const key = typeof x.verse_key === 'string' && /^\d+:\d+$/.test(x.verse_key) ? x.verse_key.split(':').map(pad3).join('') : ((x.url.match(/(\d{6})\.mp3/) || [])[1] || null);
    let s = (Array.isArray(x.segments) ? x.segments : []).filter(e => Array.isArray(e) && e.length >= 3 && e.every(v => typeof v === 'number')).map(e => [e[0], e[e.length - 2], e[e.length - 1]].map(Math.floor)).filter(e => e[0] >= 0 && e[1] >= 0 && e[2] > e[1]);
    if (s.some(e => e[0] === 0)) s = s.map(e => [e[0] + 1, e[1], e[2]]);
    const g = new Map(); for (const e of s) { const o = g.get(e[0]); g.set(e[0], o ? [e[0], Math.min(o[1], e[1]), Math.max(o[2], e[2])] : e); }
    return { key, url: full(x.url), segs: [...g.keys()].sort((a, b) => a - b).map(k => g.get(k)).sort((a, b) => a[1] - b[1]) };
  }).filter(x => x.key != null);
}

const P1 = path.join(FX, 'recitations_1_by_chapter_1_per_page_50_page_1'), j1 = JSON.parse(fs.readFileSync(P1, 'utf8'));
const exp = [
  { key: '001001', url: 'https://verses.quran.com/AbdulBaset/Mujawwad/mp3/001001.mp3', segs: [[1, 0, 820], [2, 820, 1610], [3, 1700, 3400], [4, 3400, 6100]] },
  { key: '001002', url: 'https://verses.quran.com/AbdulBaset/Mujawwad/mp3/001002.mp3', segs: [[1, 0, 900], [2, 900, 2100], [3, 2200, 4000], [4, 4000, 6500]] },
  { key: '001003', url: 'https://verses.quran.com/AbdulBaset/Mujawwad/mp3/001003.mp3', segs: [[1, 100, 1000], [2, 1000, 2600]] }];
const js = entriesJS(j1);
rec('المنطق المكافئ (js)', JSON.stringify(js) === JSON.stringify(exp), JSON.stringify(js));
if (hasJq) {
  const out = jq(['-f', path.join(SC, 'entries.jq')], P1);
  rec('jq: أشكال التوقيتات وبدء العدّ والروابط', JSON.stringify(out) === JSON.stringify(exp), JSON.stringify(out));
  const v = jq(['-f', path.join(SC, 'entries.jq')], path.join(FX, 'verses_by_chapter_1_audio_12_per_page_50_words_false'));
  rec('jq: شكل verses/by_chapter?audio=', v.length === 1 && v[0].key === '001001' && v[0].url === 'https://verses.quran.com/Husary_Muallim/mp3/001001.mp3' && v[0].segs.length === 4 && v[0].segs[0][0] === 1, JSON.stringify(v));
  const p2 = jq(['-f', path.join(SC, 'entries.jq')], path.join(FX, 'recitations_1_by_chapter_1_per_page_50_page_2'));
  rec('jq: آية بلا توقيتات ومفتاح من الرابط', p2.length === 1 && p2[0].key === '001004' && p2[0].segs.length === 0, JSON.stringify(p2));
  const RL = path.join(FX, 'resources_recitations_language_en'), rid = (n, s) => execFileSync('jq', ['-r', '--arg', 'name', n, '--arg', 'style', s, '-f', path.join(SC, 'recitation_id.jq'), RL], { encoding: 'utf8' }).trim();
  const tsv = Object.fromEntries(fs.readFileSync(path.join(SC, 'reciters.tsv'), 'utf8').split('\n').filter(l => l && !l.startsWith('#')).map(l => { const [id, n, s] = l.split('\t'); return [id, [n, s]]; }));
  const ids = { basit: rid(...tsv.basit), minshawi: rid(...tsv.minshawi), husarym: rid(...tsv.husarym) };
  rec('jq: اختيار التلاوة المطابقة', ids.basit === '1' && ids.minshawi === '' && ids.husarym === '12', JSON.stringify(ids) + ' (عبد الباسط مجوّد ١، لا منشاوي مجوّد في العيّنة، الحصري المعلّم ١٢)');

  // السكربت كاملاً في مستودع مؤقت
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'qc-')), man = path.join(root, 'audio_manifest.txt');
  const EA = id => `https://everyayah.com/data/${{ basit: 'Abdul_Basit_Mujawwad_128kbps', minshawi: 'Minshawy_Mujawwad_64kbps', husarym: 'Husary_Muallim_128kbps' }[id]}`;
  fs.writeFileSync(man, ['basit 001001', 'basit 001002', 'basit 001003', 'basit 001004', 'minshawi 001001', 'husarym 001001'].map(l => { const [id, k] = l.split(' '); return `${id} ${k} ${EA(id)}/${k}.mp3`; }).join('\n') + '\n');
  fs.mkdirSync(path.join(root, 'audio', 'basit'), { recursive: true }); fs.writeFileSync(path.join(root, 'audio', 'basit', '001001.mp3'), 'old everyayah'); // حال المستودع قبل ٦٫٦: ملفات everyayah بلا SOURCE
  const run = (env = {}) => spawnSync('bash', [path.join(SC, 'fetch_audio.sh'), man], { cwd: root, encoding: 'utf8', env: { ...process.env, QC_FIXTURES: FX, QC_FAKE_DL: '1', ...env } });
  const snap = () => { const o = {}; const walk = d => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else o[path.relative(root, p)] = fs.readFileSync(p, 'utf8'); } }; walk(path.join(root, 'audio')); return o; };
  let r = run(); const s1 = snap();
  const seg = s1['audio/basit/segments_001.json'] && JSON.parse(s1['audio/basit/segments_001.json']);
  rec('السكربت: عبد الباسط من Quran.com مع التوقيتات', r.status === 0 && s1['audio/basit/SOURCE'] === 'qurancom:1\n' && s1['audio/basit/001001.mp3'] === exp[0].url && s1['audio/basit/001004.mp3'] === 'https://verses.quran.com/AbdulBaset/Mujawwad/mp3/001004.mp3' && seg && JSON.stringify(seg['001001']) === JSON.stringify(exp[0].segs) && !('001004' in seg) && Object.keys(seg).length === 3,
    `SOURCE ${JSON.stringify(s1['audio/basit/SOURCE'])} · الملف القديم استُبدل ${s1['audio/basit/001001.mp3'] !== 'old everyayah'} · مفاتيح التوقيتات ${seg && Object.keys(seg)} · ${r.stdout.trim().split('\n').pop()}`);
  rec('السكربت: المنشاوي بلا مطابقة ← everyayah بلا توقيتات', s1['audio/minshawi/SOURCE'] === 'everyayah:Minshawy_Mujawwad_64kbps\n' && s1['audio/minshawi/001001.mp3'] === EA('minshawi') + '/001001.mp3' && !Object.keys(s1).some(k => /minshawi\/segments/.test(k)), s1['audio/minshawi/SOURCE']);
  const hs = s1['audio/husarym/segments_001.json'] && JSON.parse(s1['audio/husarym/segments_001.json']);
  rec('السكربت: الحصري المعلّم (توقيتات من verses?audio=)', s1['audio/husarym/SOURCE'] === 'qurancom:12\n' && s1['audio/husarym/001001.mp3'] === 'https://verses.quran.com/Husary_Muallim/mp3/001001.mp3' && hs && hs['001001'].length === 4, JSON.stringify(hs));
  r = run(); const s2 = snap();
  rec('السكربت: التشغيل الثاني لا يغيّر شيئاً', r.status === 0 && JSON.stringify(s1) === JSON.stringify(s2) && /downloaded=0/.test(r.stdout), r.stdout.trim().split('\n').pop());
  r = run({ QC_FIXTURES: path.join(root, 'none') }); const s3 = snap();
  rec('السكربت: الـAPI لا يجيب ← لا تبديل ولا حذف', r.status === 0 && JSON.stringify(s1) === JSON.stringify(s3), r.stdout.trim().split('\n').slice(-2).join(' | '));
  // تغيّر المصدر: لو صار للمنشاوي تلاوة مطابقة تُستبدل ملفاته
  const fx2 = fs.mkdtempSync(path.join(os.tmpdir(), 'qcfx-')); for (const f of fs.readdirSync(FX)) fs.copyFileSync(path.join(FX, f), path.join(fx2, f));
  const rl = JSON.parse(fs.readFileSync(path.join(FX, 'resources_recitations_language_en'), 'utf8')); rl.recitations.push({ id: 8, reciter_name: 'Mohamed Siddiq al-Minshawi', style: 'Mujawwad', translated_name: { name: 'Mohamed Siddiq al-Minshawi' } }); fs.writeFileSync(path.join(fx2, 'resources_recitations_language_en'), JSON.stringify(rl));
  fs.writeFileSync(path.join(fx2, 'recitations_8_by_chapter_1_per_page_50_page_1'), JSON.stringify({ audio_files: [{ verse_key: '1:1', url: 'Minshawi/Mujawwad/mp3/001001.mp3', segments: [[1, 0, 700], [2, 700, 1500], [3, 1500, 2600], [4, 2600, 4100]] }], pagination: { next_page: null } }));
  r = run({ QC_FIXTURES: fx2 }); const s4 = snap();
  rec('السكربت: تغيّر المصدر يستبدل الملفات', s4['audio/minshawi/SOURCE'] === 'qurancom:8\n' && s4['audio/minshawi/001001.mp3'] === 'https://verses.quran.com/Minshawi/Mujawwad/mp3/001001.mp3' && !!s4['audio/minshawi/segments_001.json'] && /source everyayah:Minshawy_Mujawwad_64kbps -> qurancom:8/.test(r.stdout), r.stdout.trim().split('\n').filter(l => /source/.test(l)).join(' | '));
  fs.rmSync(root, { recursive: true, force: true }); fs.rmSync(fx2, { recursive: true, force: true });
} else console.log('SKIP jq غير مثبّت محلياً: اختُبر المنطق المكافئ بـjs فقط');
console.log(fails ? `\n${fails} FAILED` : '\nALL PASS'); process.exit(fails ? 1 : 0);
