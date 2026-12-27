// Film: Schreiben → Halten → Übergang → Druckschrift, zweimal echt, dann der Übergang 4× langsamer
const { chromium } = require('playwright')
const { spawn } = require('child_process')
;(async () => {
  const cfg = JSON.parse(process.argv[2])
  const out = process.argv[3]
  const W = cfg.W, H = cfg.H, FPS = 30
  const b = await chromium.launch()
  const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })
  p.on('pageerror', (e) => console.log('ERR', e.message))
  await p.goto('http://localhost:8765/page.html')
  await p.evaluate((a) => window.setup(a), cfg.setup)
  const msMax = await p.evaluate((vs) => Math.max(...vs.map((v) => window.VARIANTS[v].ms)), cfg.setup.rows.map((r) => r.variant))
  const writeEnd = await p.evaluate(() => window.writeEnd())
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] })
  const shot = async () => ff.stdin.write(await p.screenshot({ type: 'jpeg', quality: 92 }))
  const cycle = writeEnd + 350 + msMax + 1100
  for (let rep = 0; rep < 2; rep++)
    for (let w = -300; w < cycle; w += 1000 / FPS) { await p.evaluate(([w]) => window.frame(w, 1, ''), [w]); await shot() }
  // langsam: nur der Übergang
  const SL = 4
  for (let u = -500; u < msMax * SL + 1200; u += 1000 / FPS) {
    await p.evaluate(([u, s]) => { window.frameMorph(u / s); document.getElementById('phase').textContent = 'Übergang 4× langsamer' }, [u, SL]); await shot()
  }
  ff.stdin.end()
  await new Promise((r) => ff.on('close', r))
  await b.close()
  console.log('ok', out)
})()
