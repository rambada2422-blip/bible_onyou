// 세 친구 3D 모델(web3d/js/trio-kids.js)을 원화와 같은 크기로 찍는다. (BO-TRIO-3D)
//   node tools/art/render-trio-kids.js <출력 폴더> [faces|bodies|walk|all]
// faces: 인물마다 정면·45도 얼굴 (같은 크기) + 원화 얼굴을 한 장에 나란히 (faces-compare.png)
// bodies: 인물마다 정면·45도·뒤 전신 + 원화 전신 (bodies-compare.png)
// walk: 걷기·달리기 한 주기의 옆모습 띠 (walk-<id>.png)
const fs = require('node:fs/promises'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '../..');
const out = process.argv[2], what = process.argv[3] || 'all';
if (!out) throw new Error('출력 폴더를 지정하세요.');
const ART = path.join(root, 'docs/시안/BO-TRIO-1219/Onyou-Trio-1213.webp');
// 원화에서 인물마다 얼굴과 전신을 자른 자리 (1536×1024 기준)
const ART_FACE = { choeon: [258, 128, 200], hyu: [632, 52, 196], onwoo: [1102, 8, 180] };     // x, y, 한 변
const ART_BODY = { choeon: [70, 100, 470, 920], hyu: [540, 30, 420, 980], onwoo: [1010, 0, 470, 1024] };

(async () => {
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const page = await browser.newPage({ viewport: { width: 800, height: 800 } });
    page.on('console', m => { if (m.type() === 'error') console.error('page:', m.text()); });
    page.on('pageerror', e => console.error('page error:', e.message));
    await page.setContent('<html><body style="margin:0;background:#fff"></body></html>');
    await page.addScriptTag({ path: path.join(root, 'web3d/vendor/three.min.js') });
    await page.addScriptTag({ path: path.join(root, 'web3d/js/models.js') });
    await page.addScriptTag({ path: path.join(root, 'web3d/js/trio-kids.js') });
    const art = 'data:image/webp;base64,' + (await fs.readFile(ART)).toString('base64');
    const result = await page.evaluate(async ({ what, art, ART_FACE, ART_BODY }) => {
      const T = THREE;
      BO3D.models.config.srgbOutput = true;
      const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
      renderer.outputEncoding = T.sRGBEncoding;
      renderer.setClearColor(0xfbf1e4, 1);
      const scene = new T.Scene();
      scene.add(new T.HemisphereLight(0xfff4e2, 0xb79f88, 0.95));
      const key = new T.DirectionalLight(0xffeedd, 0.95); key.position.set(-2.2, 3.5, 4); scene.add(key);
      const rim = new T.DirectionalLight(0xffd59a, 0.45); rim.position.set(2.5, 2.2, -2.5); scene.add(rim);
      const ids = ['choeon', 'hyu', 'onwoo'];
      const img = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = art; });
      function shot(model, w, h, yaw, centerY, span, pitch = 0) {
        renderer.setSize(w, h);
        model.group.rotation.y = yaw;
        scene.add(model.group); scene.updateMatrixWorld(true);
        const cam = new T.OrthographicCamera(-span / 2 * w / h, span / 2 * w / h, span / 2, -span / 2, 0.05, 20);
        cam.position.set(0, centerY + Math.sin(pitch) * 4, Math.cos(pitch) * 4); cam.lookAt(0, centerY, 0);
        renderer.render(scene, cam);
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        c.getContext('2d').drawImage(renderer.domElement, 0, 0);
        scene.remove(model.group);
        return c;
      }
      function label(g, text, x, y) { g.fillStyle = '#3b2a20'; g.font = 'bold 22px sans-serif'; g.fillText(text, x, y); }
      const pics = {};
      if (what === 'faces' || what === 'all') {
        const S = 360, sheet = document.createElement('canvas'); sheet.width = S * 3 + 40; sheet.height = (S + 40) * 3;
        const g = sheet.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, sheet.width, sheet.height);
        ids.forEach((id, row) => {
          const m = BO3D.models.trioKid(id); m.update(0.016, 0);
          m.parts.head.updateMatrixWorld(true);
          const hy = m.size.height - m.size.headHeight * 0.5, span = m.size.headHeight * 1.75;
          const a = ART_FACE[id];
          g.drawImage(img, a[0], a[1], a[2], a[2], 0, row * (S + 40) + 30, S, S);
          g.drawImage(shot(m, S, S, 0, hy, span), S + 20, row * (S + 40) + 30);
          g.drawImage(shot(m, S, S, -Math.PI / 4, hy, span), 2 * S + 40, row * (S + 40) + 30);
          label(g, id + ' · 원화', 6, row * (S + 40) + 22); label(g, '3D 정면', S + 26, row * (S + 40) + 22); label(g, '3D 45도', 2 * S + 46, row * (S + 40) + 22);
        });
        pics['faces-compare'] = sheet.toDataURL('image/png');
      }
      if (what === 'bodies' || what === 'all') {
        const W = 300, Hh = 640, sheet = document.createElement('canvas'); sheet.width = W * 4 + 60; sheet.height = (Hh + 40) * 3;
        const g = sheet.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, sheet.width, sheet.height);
        ids.forEach((id, row) => {
          const m = BO3D.models.trioKid(id); m.update(0.016, 0);
          const span = 1.95, cy = 0.9;
          const b = ART_BODY[id], sc = Math.min(W / b[2], Hh / b[3]);
          g.drawImage(img, b[0], b[1], b[2], b[3], (W - b[2] * sc) / 2, row * (Hh + 40) + 30 + (Hh - b[3] * sc), b[2] * sc, b[3] * sc);
          [[0, '정면'], [-Math.PI / 4, '45도'], [Math.PI, '뒤']].forEach(([yaw, name], k) => {
            g.drawImage(shot(m, W, Hh, yaw, cy, span), (k + 1) * (W + 20), row * (Hh + 40) + 30);
            label(g, name, (k + 1) * (W + 20) + 6, row * (Hh + 40) + 22);
          });
          label(g, id + ' · 원화', 6, row * (Hh + 40) + 22);
        });
        pics['bodies-compare'] = sheet.toDataURL('image/png');
      }
      if (what === 'walk' || what === 'all') {
        ids.forEach(id => {
          const W = 200, Hh = 420, n = 8, sheet = document.createElement('canvas'); sheet.width = W * n; sheet.height = Hh * 2;
          const g = sheet.getContext('2d');
          [[1.2, 0], [2.7, 1]].forEach(([speed, row]) => {
            const m = BO3D.models.trioKid(id);
            for (let i = 0; i < 90; i++) m.update(1 / 60, speed);
            for (let k = 0; k < n; k++) {
              for (let i = 0; i < 5; i++) m.update(1 / 60, speed);
              g.drawImage(shot(m, W, Hh, Math.PI / 2, 0.88, 1.9), k * W, row * Hh);
            }
          });
          pics['walk-' + id] = sheet.toDataURL('image/png');
        });
      }
      return pics;
    }, { what, art, ART_FACE, ART_BODY });
    for (const [name, url] of Object.entries(result)) {
      await fs.writeFile(path.join(out, name + '.png'), Buffer.from(url.split(',')[1], 'base64'));
      console.log('wrote', name + '.png');
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
