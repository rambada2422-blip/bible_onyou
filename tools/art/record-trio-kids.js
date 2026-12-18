/* 새 세 친구(trio-kids.js) 확인 영상: 정면 대기 → 한 바퀴 돌려 보기(정면·사선·옆·뒤) → 걷기(옆·사선) → 달리기 → 멈춤
 * → 제자리 돌기(게임 상한 8rad/s) → 손 뻗기·누르기·손 흔들기.
 * 프레임을 1/30초씩 정해진 간격으로 그려 PNG로 모은 뒤 ffmpeg로 mp4를 만든다 (실시간 녹화가 아니므로 느린 컴퓨터에서도 끊기지 않는다).
 * 바닥에 25cm 격자를 깔아 디딘 발이 미끄러지는지 눈으로 볼 수 있다.
 *   node tools/art/record-trio-kids.js <출력폴더> [choeon,hyu,onwoo] [폭x높이]
 * 결과: <출력폴더>/<id>.mp4 */
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '../..');
const out = path.resolve(process.argv[2] || 'dist/trio-video');
const ids = (process.argv[3] || 'choeon,hyu,onwoo').split(',');
const [W, H] = (process.argv[4] || '540x960').split('x').map(Number);
const NAMES = { choeon: '최온', hyu: '휴', onwoo: '온우' };
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  page.on('pageerror', e => console.error('page error:', e.message));
  await page.exposeFunction('saveShots', (dir, start, shots) => {
    shots.forEach((u, k) => fs.writeFileSync(path.join(dir, String(start + k).padStart(5, '0') + '.png'), Buffer.from(u.split(',')[1], 'base64')));
    return true;
  });
  await page.setContent('<html><body style="margin:0;background:#000"></body></html>');
  for (const f of ['web3d/vendor/three.min.js', 'web3d/js/models.js', 'web3d/js/models-kids.js', 'web3d/js/trio-kids.js']) await page.addScriptTag({ path: path.join(root, f) });
  await page.evaluate(({ W, H }) => {
    const T = THREE;
    BO3D.models.config.srgbOutput = true;
    const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    r.outputEncoding = T.sRGBEncoding; r.setSize(W, H); r.setClearColor(0xf6ead8);
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
    const sc = new T.Scene(); sc.fog = new T.Fog(0xf6ead8, 9, 22);
    sc.add(new T.HemisphereLight(0xfff4e2, 0xb79f88, 0.85));
    const sun = new T.DirectionalLight(0xffeedd, 0.95); sun.position.set(-2.5, 5, 3.5); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 0.5, far: 15 });
    sc.add(sun); sc.add(sun.target);
    // 25cm 격자 바닥
    const g = document.createElement('canvas'); g.width = g.height = 256; const x = g.getContext('2d');
    x.fillStyle = '#E8D3B0'; x.fillRect(0, 0, 256, 256); x.strokeStyle = 'rgba(120,90,60,.45)'; x.lineWidth = 3; x.strokeRect(0, 0, 256, 256);
    const tex = new T.CanvasTexture(g); tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(160, 160); tex.encoding = T.sRGBEncoding; tex.anisotropy = 8;
    const ground = new T.Mesh(new T.PlaneGeometry(40, 40), new T.MeshStandardMaterial({ map: tex, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; sc.add(ground);
    const cam = new T.PerspectiveCamera(30, W / H, 0.1, 60);
    const label = document.createElement('canvas'); label.width = W; label.height = H;
    window.REC = { T, r, sc, sun, cam, label, kid: null };
  }, { W, H });

  for (const id of ids) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trio-' + id + '-'));
    // 장면 계획: [이름, 초, 카메라 방위(도, 0 = 정면), 속도, 초당 회전, 몸짓]
    const plan = [
      ['정면 · 대기', 2.5, () => 0, 0],
      ['돌려 보기 · 정면 → 사선 → 옆 → 뒤', 5, t => t / 5 * 360, 0],
      ['걷기 · 옆', 3.5, () => 90, 1.2],
      ['걷기 · 사선', 2.5, () => 40, 1.2],
      ['걷기 · 뒤', 2, () => 180, 1.2],
      ['달리기 · 옆', 3, () => 90, 2.9],
      ['멈춤', 1.5, () => 60, 0],
      ['제자리 돌기 · 반 바퀴씩', 2.6, () => 35, 0, t => (t < 0.39 ? 8 : t > 1.2 && t < 1.59 ? -8 : 0)],
      ['손 뻗기', 1.6, () => 35, 0, null, 'reach'],
      ['누르기', 1.6, () => 35, 0, null, 'press'],
      ['손 흔들기', 2, () => 25, 0, null, 'wave']
    ];
    await page.evaluate(async ({ id, name, plan, dir }) => {
      const { T, r, sc, sun, cam, label } = REC;
      if (REC.kid) sc.remove(REC.kid.group);
      const kid = BO3D.models.kid(id, {}); REC.kid = kid;
      kid.group.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      sc.add(kid.group);
      const H = kid.size.height, dt = 1 / 30;
      let yaw = 0, n = 0;
      const shots = [];
      const ctx = label.getContext('2d');
      for (const [title, seconds, camAz, speed, spinFn, act] of plan) {
        const spin = spinFn ? new Function('return ' + spinFn)() : null, az = new Function('return ' + camAz)();
        for (let i = 0, m = Math.round(seconds * 30); i < m; i++) {
          const t = i * dt;
          if (act && i === 0) kid.act(act);
          if (spin) yaw += spin(t) * dt;
          kid.group.rotation.y = yaw;
          kid.group.position.x += Math.sin(yaw) * speed * dt; kid.group.position.z += Math.cos(yaw) * speed * dt;
          kid.update(dt, speed);
          const p = kid.group.position, a = (az(t) * Math.PI) / 180 + (speed ? yaw : 0), d = H * 2.55;
          cam.position.set(p.x + Math.sin(a) * d, H * 0.62, p.z + Math.cos(a) * d);
          cam.lookAt(p.x, H * 0.5, p.z);
          sun.position.set(p.x - 2.5, 5, p.z + 3.5); sun.target.position.copy(p);
          r.render(sc, cam);
          ctx.clearRect(0, 0, label.width, label.height);
          ctx.drawImage(r.domElement, 0, 0);
          ctx.fillStyle = 'rgba(40,30,25,.72)'; ctx.fillRect(0, 0, label.width, 64);
          ctx.fillStyle = '#fff'; ctx.font = 'bold 26px sans-serif'; ctx.fillText(name + ' · ' + title, 18, 30);
          ctx.font = '18px sans-serif'; ctx.fillText('속도 ' + speed.toFixed(1) + ' m/s · 바닥 격자 25cm · 새 3D 모델 (trio-kids.js)', 18, 54);
          shots.push(label.toDataURL('image/png'));
          if (shots.length >= 30) { await window.saveShots(dir, n, shots.splice(0)); n += 30; }
        }
      }
      if (shots.length) await window.saveShots(dir, n, shots.splice(0));
      return true;
    }, { id, name: NAMES[id], plan: plan.map(p => [p[0], p[1], String(p[2]), p[3], p[4] ? String(p[4]) : null, p[5] || null]), dir });
    const file = path.join(out, id + '.mp4');
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', path.join(dir, '%05d.png'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '27', '-movflags', '+faststart', file]);
    fs.rmSync(dir, { recursive: true, force: true });
    console.log('wrote', path.relative(root, file), (fs.statSync(file).size / 1024).toFixed(0) + 'KB');
  }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
