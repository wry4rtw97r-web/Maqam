const { chromium } = require('/opt/npm-tools/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=/home/claude/maqam/test/range.wav', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, permissions: ['microphone'] });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await p.goto('http://localhost:8123/#lessons'); await p.waitForTimeout(800);
  await p.click('[data-lesson="0"]'); await p.click('[data-rangelive]'); await p.waitForTimeout(5000);
  console.log('RANGE live (mid):', (await p.textContent('#rangeOut')).trim().slice(0, 40));
  await p.waitForTimeout(11500);
  console.log('RANGE live (end):', (await p.textContent('#rangeOut')).replace(/\s+/g, ' ').slice(0, 160));
  await p.click('[data-setq]'); await p.waitForTimeout(300);
  console.log('qarar chip:', await p.textContent('#qText'));
  await p.click('[data-close]').catch(() => {});
  await p.click('#tabs button[data-v=train]'); await p.selectOption('#tEx', 'scale'); await p.click('#bLive'); await p.waitForTimeout(7000);
  await p.screenshot({ path: 'test/s9_live_scale.png' });
  console.log('buttons:', (await p.textContent('#v-train .grid2:nth-of-type(2)').catch(() => '')).replace(/\s+/g, ' '));
  console.log('ERRORS:', errs.length ? errs : 'none'); await b.close();
})();
