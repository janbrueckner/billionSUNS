// Legt die selbst erzeugten Oberflächen (js/bodies.js) vorab als Bilder ab, damit die App sie beim Start nicht
// berechnen muss (das dauerte zusammen rund 3 s). Ergebnis: data/tex/proc/<Körper>.jpg, 512 × 256, gleiche Abbildung
// wie im Browser berechnet. Nach jeder Änderung an SHAPES oder an der Textur-Rechnung erneut ausführen.
// Aufruf (im Repo): node tools/bake_bodies.cjs   (braucht Playwright mit Chromium)
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path');

(async () => {
  const root = path.resolve(__dirname, '..'), port = 8790 + Math.floor(Math.random() * 100);
  const srv = spawn('python3', ['-m', 'http.server', String(port)], { cwd: root, stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 1200));
  const b = await chromium.launch();
  try {
    const p = await b.newPage();
    await p.goto(`http://localhost:${port}/index.html`);
    const out = await p.evaluate(async () => {
      const m = await import('./js/bodies.js'), res = [];
      for (const key of Object.keys(m.SHAPES)) {
        const c = m.procTexCanvas(key, 512);
        res.push([m.procTexFile(key), c.toDataURL('image/jpeg', 0.92)]);
      }
      return res;
    });
    fs.mkdirSync(path.join(root, 'data/tex/proc'), { recursive: true });
    for (const [file, url] of out) {
      const buf = Buffer.from(url.split(',')[1], 'base64');
      fs.writeFileSync(path.join(root, file), buf);
      console.log(file, buf.length, 'Bytes');
    }
  } finally { await b.close(); srv.kill(); }
})();
