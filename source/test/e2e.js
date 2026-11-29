const { chromium } = require('/opt/npm-tools/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=/home/claude/maqam/test/tone147.wav', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, permissions: ['microphone'] });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
  await p.goto('http://localhost:8123/#lessons'); await p.waitForTimeout(1500);
  await p.screenshot({ path: 'test/s1_lessons.png' });
  // library sheet
  await p.click('#tabs button[data-v=lib]'); await p.click('[data-open=bayati]'); await p.waitForTimeout(400); await p.screenshot({ path: 'test/s2_bayati.png' });
  await p.click('[data-close]');
  // train: live qarar
  await p.click('#tabs button[data-v=train]'); await p.selectOption('#tEx', 'qarar'); await p.click('#bLive');
  await p.waitForTimeout(6000); await p.screenshot({ path: 'test/s3_live.png' });
  await p.waitForTimeout(8000);
  console.log('LIVE result:', (await p.textContent('#result')).slice(0, 160));
  // upload bayati scale
  await p.selectOption('#tEx', 'scale'); await p.setInputFiles('#fUp', 'test/bayati_upload.wav'); await p.waitForTimeout(4000);
  console.log('UPLOAD result:', (await p.textContent('#result')).replace(/\s+/g, ' ').slice(0, 400));
  await p.screenshot({ path: 'test/s4_upload.png', fullPage: true });
  // free saba
  await p.selectOption('#tMaqam', 'saba'); await p.selectOption('#tEx', 'free'); await p.setInputFiles('#fUp', 'test/saba_free.wav'); await p.waitForTimeout(4000);
  console.log('FREE result:', (await p.textContent('#result')).replace(/\s+/g, ' ').slice(0, 300));
  // free result tonic "first" retry
  const fb = await p.$('[data-tonic=first]'); if (fb) { await fb.click(); await p.waitForTimeout(500); console.log('FREE first-tonic:', (await p.textContent('#result')).replace(/\s+/g, ' ').slice(0, 200)); }
  // range lesson
  await p.click('#tabs button[data-v=lessons]'); await p.click('[data-lesson="0"]'); await p.setInputFiles('#fRange', 'test/range.wav'); await p.waitForTimeout(3000);
  console.log('RANGE:', (await p.textContent('#rangeOut')).replace(/\s+/g, ' ').slice(0, 250));
  await p.screenshot({ path: 'test/s5_range.png' });
  await p.click('[data-close]');
  // ear quiz
  await p.click('#tabs button[data-v=ear]'); await p.click('[data-q=new]'); await p.waitForTimeout(500); await p.click('.opt >> nth=0'); await p.waitForTimeout(300); await p.screenshot({ path: 'test/s6_ear.png' });
  // dark mode chart
  await p.evaluate(() => document.documentElement.dataset.theme = 'dark'); await p.click('#tabs button[data-v=train]'); await p.selectOption('#tMaqam', 'rast'); await p.selectOption('#tEx', 'sayr'); await p.click('#bListen'); await p.waitForTimeout(4500); await p.screenshot({ path: 'test/s7_dark_listen.png' });
  // settings
  await p.click('#qChip'); await p.waitForTimeout(300); await p.screenshot({ path: 'test/s8_settings.png' });
  // overflow check
  const ov = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  console.log('horizontal overflow:', ov, '\nERRORS:', errs.length ? errs : 'none');
  await b.close();
})();
