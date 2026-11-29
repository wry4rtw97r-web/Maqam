const { chromium } = require('/opt/npm-tools/node_modules/playwright');
async function run(file, ex, waitMs, shot) {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=' + file + '%noloop', '--autoplay-policy=no-user-gesture-required'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, permissions: ['microphone'] })).newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8123/#train'); await p.waitForTimeout(600);
  await p.selectOption('#tEx', ex); await p.click('#bLive'); await p.waitForTimeout(waitMs * 0.45);
  if (shot) await p.screenshot({ path: shot });
  await p.waitForTimeout(waitMs * 0.55);
  if (await p.$eval('#bLive', e => e.textContent.includes('إيقاف'))) await p.click('#bLive');
  await p.waitForTimeout(1500);
  const res = (await p.textContent('#result')).replace(/\s+/g, ' ').slice(0, 230);
  const hear = await p.$eval('#bHearMe', e => !e.hidden).catch(() => 'none');
  console.log(ex, '|', res, '| hearMe visible:', hear, '| errors:', errs.length ? errs : 'none');
  if (hear === true) { await p.click('#bHearMe'); await p.waitForTimeout(3000); if (shot) await p.screenshot({ path: shot.replace('.png', '_replay.png') }); }
  await b.close();
}
(async () => {
  await run('/home/claude/maqam/test/follow.wav', 'scale', 34000, 'test/s10_follow.png');

})();
