const { chromium } = require('/opt/npm-tools/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' }); const p = await b.newPage();
  await p.goto('http://localhost:8123/');
  const r = await p.evaluate(async () => {
    async function render(kind, f) {
      const c = new OfflineAudioContext(1, 48000 * 1.5, 48000), g = c.createGain(), lp = c.createBiquadFilter(); lp.type = 'lowpass'; g.connect(c.destination); lp.connect(g);
      const t0 = 0.05, dur = 1.2, end = t0 + dur, vol = 0.22;
      const env = v => { g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(v, t0 + 0.09); g.gain.setValueAtTime(v, end - 0.12); g.gain.linearRampToValueAtTime(0.0001, end + 0.06); };
      if (kind === 'voice') { const src = c.createOscillator(); src.type = 'sawtooth'; src.frequency.value = f; const sc = f > 250 ? 1.17 : 1, pre = c.createGain(); src.connect(pre);
        [[730, 8, 1], [1090, 10, 0.5], [2440, 14, 0.2], [3300, 16, 0.08]].forEach(([fr, q, a]) => { const bp = c.createBiquadFilter(), ga = c.createGain(); bp.type = 'bandpass'; bp.frequency.value = fr * sc; bp.Q.value = q; ga.gain.value = a * 1.6; pre.connect(bp); bp.connect(ga); ga.connect(g); });
        lp.frequency.value = Math.min(1400, f * 3.2); const body = c.createGain(); body.gain.value = 0.32; pre.connect(lp); lp.disconnect(); lp.connect(body); body.connect(g); env(vol * 1.25); src.start(t0); src.stop(end + 0.1); }
      else { const o1 = c.createOscillator(), o2 = c.createOscillator(); o1.type = 'sine'; o2.type = 'triangle'; o1.frequency.value = f; o2.frequency.value = f; const m2 = c.createGain(); m2.gain.value = 0.35; o1.connect(lp); o2.connect(m2); m2.connect(lp); lp.frequency.value = f * 6; env(vol); o1.start(t0); o2.start(t0); o1.stop(end); o2.stop(end); }
      const d = (await c.startRendering()).getChannelData(0); let s = 0, pk = 0; for (let i = 9600; i < 48000; i++) { s += d[i] * d[i]; pk = Math.max(pk, Math.abs(d[i])); } return { rms: Math.sqrt(s / 38400).toFixed(3), peak: pk.toFixed(2) };
    }
    return { voice147: await render('voice', 147), voice294: await render('voice', 294), oldNey147: await render('ney', 147) };
  });
  console.log(JSON.stringify(r)); await b.close();
})();
