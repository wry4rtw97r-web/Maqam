// 2:4:6 drill and free-mode lengthening warning vs. background noise level (live fake mic)
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const W = f => '/home/claude/maqam/test/review/wav/' + f;
async function run(f, ex, seed, ms) {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required', '--use-file-for-fake-audio-capture=' + W(f) + '%noloop'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ['microphone'] });
  await ctx.addInitScript(s => localStorage.setItem('maqam-trainer-v1', s), JSON.stringify({ healthAck: true, micCheck: { reliable: true, drop: 0, at: 1 }, qarar: 147, follow: false, speed: 1, ...seed }));
  const p = await ctx.newPage(); await p.goto('http://localhost:8123/#train'); await p.waitForTimeout(500); await p.selectOption('#tEx', ex); await p.click('#bLive');
  await p.waitForTimeout(ms); const live = await p.evaluate(() => !!__T.sess);
  if (live) { await p.click('#bLive'); await p.waitForTimeout(600); }
  const r = await p.evaluate(() => ({ madd: __T.lastMadd, runs: window.__last && window.__last.vad.runs.map(r => [+r.t0.toFixed(2), +r.t1.toFixed(2)]), longs: window.__last && window.__last.longs.map(x => [+x.t.toFixed(2), +x.d.toFixed(2)]), txt: document.querySelector('#result').innerText.replace(/\s+/g, ' ').slice(0, 70) }));
  await b.close(); return { live, ...r };
}
(async () => {
  for (const db of [66, 60, 56, 52, 48, 42]) { const r = await run(`n_madd_${db}.wav`, 'madd246', {}, 9500); console.log(`2:4:6 noise −${db} dBFS: auto-finished=${!r.live} ${r.madd ? 'r4=' + r.madd.r4.toFixed(2) + ' r6=' + r.madd.r6.toFixed(2) : 'NO RESULT'} runs=${JSON.stringify(r.runs)} «${r.txt}»`); }
  for (const db of [66, 48]) { const r = await run(`n_long_${db}.wav`, 'free', { maddCal: { '1': { d2: 0.33, d4: 0.67, d6: 1.0, r4: 2, r6: 3, ok: true } } }, 7500); console.log(`free, d6=1.0, runs 0.9 s + 1.5 s, noise −${db}: warnings ${JSON.stringify(r.longs)} vad runs ${JSON.stringify(r.runs)}`); }
})();
