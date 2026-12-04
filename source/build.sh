#!/bin/bash
set -e
cd "$(dirname "$0")"
node src/data_build.js >/dev/null
python3 - <<'PY'
s=open('src/shell.html',encoding='utf8').read()
d=open('src/data.js',encoding='utf8').read(); p=open('src/pitch.js',encoding='utf8').read().replace("if (typeof module !== 'undefined') module.exports = Pitch;","")
a=open('src/app.js',encoding='utf8').read()
c=open('src/contour.js',encoding='utf8').read().replace("if (typeof module !== 'undefined') module.exports = { CT, median, segments, guessMaqam, peakdet, holdsOf, tonicOf, confOf, maqamFit, pitchHist, EST, maqamEst, estFeat, estJoin, estProb, estTheo, estNotes, EST_DRIFT, estSurf, estRun };","")
e=open('src/ess.js',encoding='utf8').read().replace("if (typeof module !== 'undefined') module.exports = Ess;","")
s=s.replace('<!--DATA-->','<script>\n'+d+'</script>').replace('<!--APP-->','<script>\n'+p+'\n'+c+'\n'+e+'\n'+a+'</script>')
open('dist/index.html','w',encoding='utf8').write(s)
# ٦٫٩: عامل إسنشيا (يُحمَّل عند الحاجة فقط)
w=open('src/ess_worker.js',encoding='utf8').read()
open('dist/ess-worker.js','w',encoding='utf8').write(e+'\n'+w)
PY
# ٦٫٩: Essentia.js (AGPL-3.0) كما هي مع رخصتها؛ لا تُصغَّر ولا تُحذف ترويساتها
mkdir -p dist/vendor/essentia && cp vendor/essentia/LICENSE vendor/essentia/essentia-wasm.web.js vendor/essentia/essentia-wasm.wasm vendor/essentia/README.md dist/vendor/essentia/
cat > dist/manifest.webmanifest <<'M'
{"name":"مدرّب المقامات","short_name":"المقامات","lang":"ar","dir":"rtl","start_url":"./","scope":"./","display":"standalone","background_color":"#fdfcf8","theme_color":"#1f4aa8","icons":[{"src":"icon-192.png","sizes":"192x192","type":"image/png"},{"src":"icon-512.png","sizes":"512x512","type":"image/png","purpose":"any maskable"}]}
M
cat > dist/sw.js <<'W'
const C='maqam-v8.4',VC='maqam-vendor-essentia-2.1b6';
self.addEventListener('install',e=>{self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x!==VC).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;const u=new URL(e.request.url);if(u.origin!==location.origin&&!/fonts\.(googleapis|gstatic)\.com/.test(u.host))return;
// ٦٫٩: مكتبة إسنشيا ثابتة (لا تتغيّر مع إصدار التطبيق): من الذاكرة أولاً، وتُحفظ بعد أول استعمال في ذاكرة مستقلة لا تُمسح عند التحديث
if(/\/vendor\/essentia\//.test(u.pathname)){e.respondWith(caches.open(VC).then(c=>c.match(e.request,{ignoreSearch:true}).then(h=>h||fetch(e.request).then(r=>{if(r.ok)c.put(e.request,r.clone()).catch(()=>{});return r}))));return}
// ٧٫٦: ملف الصوت البشري ثابت داخل الإصدار: من ذاكرة الإصدار أولاً فلا يُنزَّل عند كل فتح (ويُجدَّد مع رقم الإصدار)
if(/\/voice\//.test(u.pathname)){e.respondWith(caches.open(C).then(c=>c.match(e.request,{ignoreSearch:true}).then(h=>h||fetch(e.request).then(r=>{if(r.ok)c.put(e.request,r.clone()).catch(()=>{});return r}))));return}
e.respondWith(fetch(e.request,{cache:'no-store'}).then(r=>{if(r.ok&&!/\/audio\/test\.txt$/.test(u.pathname)){const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp)).catch(()=>{})}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||(e.request.mode==='navigate'?caches.match('./index.html'):Response.error()))))});
W
# ٦٫٣: تلاوات على الموقع نفسه (لا تحتاج CORS): قائمة الملفات، وسير عمل GitHub يجلبها إلى audio/{id}/{SSSAAA}.mp3
mkdir -p dist/audio dist/.github/workflows dist/.github/scripts
cp src/github/scripts/entries.jq src/github/scripts/recitation_id.jq src/github/scripts/fetch_audio.sh dist/.github/scripts/ && chmod +x dist/.github/scripts/fetch_audio.sh
printf 'ok' > dist/audio/test.txt
# ٧٫٦: الصوت البشري للنغمات (ملف صغير في voice/ عند جذر المستودع، ليس من تلاوة) — يُنسخ إلى dist للاختبار المحلي
mkdir -p dist/voice && cp ../voice/* dist/voice/ 2>/dev/null || true
touch dist/.nojekyll
node - <<'JS'
const fs = require('fs'), src = fs.readFileSync('src/app.js', 'utf8');
const grab = name => { const m = src.match(new RegExp('const ' + name + ' = (\\[[\\s\\S]*?\\]);')); if (!m) throw new Error('no ' + name); return eval(m[1]); };
const QURAN = grab('QURAN'), RECITERS = grab('RECITERS'), pad3 = n => String(n).padStart(3, '0');
const ids = ['basit', 'minshawi', 'husarym'], lines = [];
for (const id of ids) { const rc = RECITERS.find(r => r.id === id); if (!rc) throw new Error('no reciter ' + id);
  for (const su of QURAN) for (let a = 1; a <= su.count; a++) { const k = pad3(su.n) + pad3(a); lines.push(`${id} ${k} https://everyayah.com/data/${rc.ea}/${k}.mp3`); } }
fs.writeFileSync('dist/audio_manifest.txt', lines.join('\n') + '\n');
// ٦٫٦: أسماء القرّاء وأساليبهم في Quran.com (تعابير نمطية) ليجلب سير العمل التوقيتات والصوت من المصدر نفسه
fs.writeFileSync('dist/.github/scripts/reciters.tsv', '# id\tname-regex\tstyle-regex\n' + ids.map(id => RECITERS.find(r => r.id === id)).filter(r => r.qc).map(r => [r.id, ...r.qc].join('\t')).join('\n') + '\n');
console.log('manifest', lines.length, 'files');
JS
cat > dist/.github/workflows/fetch-audio.yml <<'Y'
# يجلب تلاوات القرّاء المذكورة في audio_manifest.txt إلى audio/{id}/{SSSAAA}.mp3 على الموقع نفسه،
# فيحلّلها التطبيق دون الحاجة إلى إذن CORS من المصدر. ٦٫٦: حين توجد تلاوة مطابقة في Quran.com
# يُجلب الصوت منها مع توقيتات الكلمات (audio/{id}/segments_{SSS}.json) من التسجيل نفسه، وإلا من everyayah.
# مصدر كل قارئ في audio/{id}/SOURCE؛ إن تغيّر استُبدلت ملفاته. لا يُنزَّل ملف موجود مرة أخرى.
name: fetch-audio
on:
  workflow_dispatch:
  push:
    paths-ignore:
      - 'audio/**'
permissions:
  contents: write
  pages: write
concurrency:
  group: fetch-audio
  cancel-in-progress: false
jobs:
  fetch:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Fetch word timings (Quran.com) and audio
        run: |
          jq --version
          bash .github/scripts/fetch_audio.sh audio_manifest.txt
      - name: Commit new files
        id: commit
        run: |
          git config user.name "github-actions[bot]"
          git config user.email "41898299+github-actions[bot]@users.noreply.github.com"
          git add -A audio
          if git diff --cached --quiet; then
            echo "nothing new"
          else
            git commit -m "Update reciter audio and word timings"
            git push
            echo "pushed=1" >> "$GITHUB_OUTPUT"
          fi
      # دفعات GITHUB_TOKEN لا تُطلق بناء GitHub Pages، فيُطلب البناء صراحةً (إن كان النشر من فرع)
      - name: Request a Pages build
        if: steps.commit.outputs.pushed == '1'
        env:
          GH_TOKEN: ${{ github.token }}
        run: gh api -X POST "repos/${{ github.repository }}/pages/builds" || echo "::warning::Pages build request failed; push any commit to republish"
Y
echo built $(wc -c < dist/index.html) bytes
