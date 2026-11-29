const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const fs = require('fs');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=/home/claude/maqam/test/user_saba.wav%noloop', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, permissions: ['microphone'] });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  // محاكاة مصدر التلاوة ونص الآية (لا إنترنت في بيئة الاختبار)
  await p.route('https://everyayah.com/**', r => r.fulfill({ status: 200, body: fs.readFileSync('test/saba_free.wav'), headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'audio/wav' } }));
  await p.route('https://api.alquran.cloud/**', r => r.fulfill({ status: 200, body: JSON.stringify({ data: { text: '﻿بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ' } }), headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' } }));
  await p.goto('http://localhost:8123/#train'); await p.waitForTimeout(500);
  await p.click('[data-src=qari]'); await p.waitForTimeout(5000);
  console.log('TEXT:', await p.textContent('#qText'));
  console.log('LOADED:', (await p.textContent('#result')).replace(/\s+/g, ' ').slice(0, 160));
  await p.screenshot({ path: 'test/s11_qari.png' });
  await p.click('#bLive'); await p.waitForTimeout(19000);
  if (await p.$eval('#bLive', e => e.textContent.includes('إيقاف'))) await p.click('#bLive');
  await p.waitForTimeout(800);
  console.log('IMITATE:', (await p.textContent('#result')).replace(/\s+/g, ' ').slice(0, 160));
  await p.screenshot({ path: 'test/s12_qari_done.png' });
  // fallback when the source refuses CORS
  await p.unroute('https://everyayah.com/**'); await p.route('https://everyayah.com/**', r => r.abort()); await p.route('https://cdn.islamic.network/**', r => r.abort());
  await p.selectOption('#qAyah', '2'); await p.waitForTimeout(1500);
  console.log('FALLBACK:', (await p.textContent('#result')).replace(/\s+/g, ' ').slice(0, 120));
  // lessons: breathing guide, lesson count
  await p.click('#tabs button[data-v=lessons]'); console.log('LESSONS:', await p.$$eval('[data-lesson] b', e => e.map(x => x.textContent).join(' | ')));
  await p.click('[data-lesson="1"]'); await p.click('[data-breathe]'); await p.waitForTimeout(2200); console.log('BREATH:', (await p.textContent('#breathBox')).replace(/\s+/g, ' '));
  console.log('ERRORS:', errs.length ? errs : 'none'); await b.close();
})();
