const { chromium } = require('/opt/npm-tools/node_modules/playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=/home/claude/maqam/test/user_saba.wav%noloop', '--autoplay-policy=no-user-gesture-required'] });
  const p = await (await b.newContext({ permissions: ['microphone'] })).newPage();
  await p.route('https://everyayah.com/**', r => r.fulfill({ status: 200, body: fs.readFileSync('test/saba_free.wav'), headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'audio/wav' } }));
  await p.route('https://api.alquran.cloud/**', r => r.fulfill({ status: 200, body: '{"data":{"text":"x"}}', headers: { 'Access-Control-Allow-Origin': '*' } }));
  await p.goto('http://localhost:8123/#train'); await p.click('[data-src=qari]'); await p.waitForTimeout(4000);
  await p.click('#bLive'); await p.waitForTimeout(19000); if (await p.$eval('#bLive', e => e.textContent.includes('إيقاف'))) await p.click('#bLive'); await p.waitForTimeout(500);
  const r = await p.evaluate(() => { const s = window.__last; const ref = s.ref.filter(x => x.c != null); const v = s.voice.filter(x => x.c != null && x.t >= 0);
    const fr = a => a.length ? a[0].t.toFixed(2) + '..' + a[a.length - 1].t.toFixed(2) : '-';
    // lag estimate: compare first note change times
    const firstJump = a => { for (let i = 1; i < a.length; i++) if (Math.abs(a[i].c - a[i - 1].c) > 100) return a[i].t.toFixed(2); };
    return { ref: fr(ref), voice: fr(v), refJump: firstJump(ref), voiceJump: firstJump(v), sampleV: v.slice(0, 40).filter((_, i) => i % 8 === 0).map(x => Math.round(x.c)), sampleR: ref.slice(0, 30).filter((_, i) => i % 6 === 0).map(x => Math.round(x.c)) }; });
  console.log(JSON.stringify(r)); await b.close();
})();
