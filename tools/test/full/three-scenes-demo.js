// 세 장면 시연 · 8~10세 새 게임 한 판 (390×844 터치, 소리 끔). 전체 점검(check.js --full)에 등록되어 있다.
// 게임의 처음 화면(index.html)에서 '열 재앙 원정'을 새로 시작해, 손가락 조작만으로 첫째 재앙부터 유월절의 출발까지 간다.
// 완료 상태를 심지 않고, 장면 주소는 게임이 여는 것만 따른다. 앱을 닫았다 열 때도 언제나 처음 화면으로 돌아온다.
// 다른 재앙은 열 재앙 원정 완주(plague-campaign.js)의 8~10세 길과 같다. 세 장면에서만 따로 짚고 재고 사진을 남긴다:
//  1 첫째 재앙 강기슭: 구덩이 중심의 화면 좌표를 먼저 적고, 빈 모래를 한 번 잘못 짚은 뒤, 적어 둔 좌표를 그대로 다시 짚는다.
//  2 넷째 재앙 고센 담길: 두 번째 장소에서 다른 물건을 짚었다가 그 자리에서 다시 고르고, 도장까지 찍은 뒤 앱을 닫았다 연다.
//  3 유월절 방: 설명을 열기 전에 휴의 관찰경 '떠날 차림'에서 발을 짚고, 방을 나갔다가 원정 화면에서 이어 하기로 돌아온다.
// 떠날 차림 그림은 본편 묶음(tools/build.js)에 들어 있다 (대표 승인 2026-12-08). 시연에서 따로 넣지 않는다.
// 실행: node tools/test/full/three-scenes-demo.js <출력 폴더>   (먼저 node tools/build.js && node tools/build-goshen.js)
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {chromium} = require('playwright');
const {gameOrigin, proxy} = require('../game-server');
const {joystick, walkTo} = require('../mobile-stick');
const S = require('../campaign/scenes');
const {recordFocus} = require('../goshen-focus');

const root = path.join(__dirname, '../../..');
const out = path.resolve(process.argv[2] || path.join(root, 'dist/check/three-scenes-demo'));
const ORDER = ['blood', 'frogs', 'gnats', 'flies', 'livestock', 'boils', 'hail', 'locusts', 'darkness', 'passover'];
const ORDINAL = ['첫째', '둘째', '셋째', '넷째', '다섯째', '여섯째', '일곱째', '여덟째', '아홉째', '열째'];
const AGE = 0;
const asHash = text => createHash('sha256').update(text).digest('hex');
const short = hash => hash.slice(0, 12);

// 점이 다각형(비율 좌표) 안에 있는지.
function inside(poly, x, y) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

// 둘째 재앙 개구리 (scenes.js의 frogs와 같은 손가락 조작, 8~10세).
// 다른 점 하나: 소리를 끈 8~10세는 8:5–6 영상이 끝나면 쉬운 풀이 낭독 없이 곧바로 왕궁(court8)으로 간다(frog-field.js의 film 단계).
// scenes.js는 소리 켠 8~10세를 전제로 영상 뒤에 '다음'을 한 번 더 누르므로, 영상이 끝난 뒤 아직 film일 때만 누른다.
async function frogsMuted(p, cdp, opened = false) {
  const panel = p.locator('#frogPanel');
  const next = () => panel.locator('[data-frog-next]').tap();
  const stage = goal => p.waitForFunction(s => document.querySelector('#frogField').dataset.stage === s, goal);
  const near = (x, z, site) => S.walk(p, cdp, {field:'#frogField', stick:'#frogStick'}, x, z, site);
  const photoFrog = async () => {
    const shutter = p.locator('#frogShutter');
    await shutter.waitFor();
    for (let tries = 0; tries < 3 && await shutter.isVisible(); tries++) {
      await S.tapAtSignal(p, '#frogShutter', open => (document.querySelector('#frogShutter').dataset.window === 'open') === open);
    }
    assert(await shutter.isHidden(), '눈앞 장면을 찍으면 관측틀이 닫혀야 함');
  };
  // opened: 부두의 가족 카드에서 '둘째 재앙으로'로 이미 열린 경우 (2차-02).
  if (!opened) await p.locator('#frogsOpen').tap();
  await p.locator('#frogField').waitFor();
  await next(); await stage('search');
  await near(5.4, -1.5, 'bowl');
  await p.locator('#frogAct').tap(); await stage('photo');
  await photoFrog(); await stage('photoResult');
  await next(); await stage('warning');
  await next(); await stage('film');
  await panel.locator('video').waitFor({state:'detached', timeout:30000});
  if (await p.locator('#frogField').getAttribute('data-stage') === 'film') await next();
  await stage('court8');
  await next(); await stage('court9');
  await next(); await stage('court10');
  await next(); await stage('quiet');
  await near(5.4, -1.5, 'bowl');
  await p.locator('#frogAct').tap(); await stage('empty');
  await next(); await stage('ending');
  await next(); await stage('reward'); await next();
  await stage('family');
}

// 소리를 낼 수 있는 길을 센다(미디어 재생, 음성 합성, 오디오 장치). 게임의 판단은 바꾸지 않는다.
function soundProbe() {
  // 소리를 부른 게임 파일 이름 (스택에서 가장 가까운 게임 파일).
  const caller = () => ((new Error().stack || '').split('\n').slice(2).map(line => (line.match(/\/([\w.-]+\.js):\d+/) || [])[1]).find(Boolean)) || '';
  const hit = (kind, detail) => { try { window.__soundHit(kind, detail || {}).catch(() => {}); } catch (_) { /* 닫히는 창 */ } };
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function (...args) {
    hit('media', {tag:this.tagName.toLowerCase(), muted:this.muted, volume:this.volume, src:String(this.currentSrc || this.src || '').slice(-48)});
    return play.apply(this, args);
  };
  if (window.speechSynthesis) {
    const speak = speechSynthesis.speak.bind(speechSynthesis);
    speechSynthesis.speak = utterance => { hit('speech', {text:String(utterance && utterance.text || '').slice(0, 30)}); return speak(utterance); };
  }
  for (const name of ['AudioContext', 'webkitAudioContext']) {
    const Original = window[name];
    if (!Original || Original.probed) continue;
    const Probed = class extends Original {
      constructor(...args) {
        super(...args);
        hit('context', {state:this.state, from:caller()});
        this.addEventListener('statechange', () => { if (this.state === 'running') hit('running', {}); });
      }
    };
    Probed.probed = true;
    window[name] = Probed;
  }
  // 소리 장치 안에서 실제로 음원(배경음악 버퍼·효과음 발진기)을 시작한 횟수. 버퍼 음원은 자기 start를 따로 가진다.
  for (const Node of [window.AudioScheduledSourceNode, window.AudioBufferSourceNode]) {
    if (!Node || !Object.prototype.hasOwnProperty.call(Node.prototype, 'start')) continue;
    const start = Node.prototype.start;
    Node.prototype.start = function (...args) {
      hit('source', {type:this.constructor.name, seconds:this.buffer ? +this.buffer.duration.toFixed(1) : undefined, from:caller()});
      return start.apply(this, args);
    };
  }
}

const result = {started:new Date().toISOString(), device:'휴대폰 390×844 터치 · deviceScaleFactor 1', age:'8~10세',
  checks:[], measured:{}, sounds:{}, pageErrors:[], consoleErrors:[], shots:[], log:[]};
let scene = '0 처음 화면';

async function main() {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({proxy, args:['--enable-unsafe-swiftshader']});
  const started = Date.now();
  let p, cdp;
  const mark = text => { const at = Math.round((Date.now() - started) / 1000); result.log.push(at + '초 ' + text); console.log(at + '초', text); };
  const check = (name, ok, value) => {
    result.checks.push({scene, name, ok:Boolean(ok), value});
    console.log((ok ? '  ✅ ' : '  ❌ ') + name + (value === undefined ? '' : ' · ' + (typeof value === 'string' ? value : JSON.stringify(value))));
    assert(ok, scene + ' · ' + name + (value === undefined ? '' : ' · ' + JSON.stringify(value)));
  };
  const shoot = async name => {
    const file = path.join(out, name + '.png');
    await p.screenshot({path:file});
    result.shots.push(file);
  };
  try {
    const origin = await gameOrigin(browser);
    const context = await browser.newContext({viewport:{width:390, height:844}, hasTouch:true, isMobile:true, deviceScaleFactor:1});
    await context.exposeBinding('__soundHit', (source, kind, detail) => {
      const row = result.sounds[scene] = result.sounds[scene] || {media:0, mutedMedia:0, speech:0, context:0, running:0, source:0, examples:[]};
      if (kind === 'media' && (detail.muted || detail.volume === 0)) row.mutedMedia++;
      else row[kind] = (row[kind] || 0) + 1;
      if (row.examples.length < 10) row.examples.push(kind + ' ' + JSON.stringify(detail));
    });
    await context.addInitScript(soundProbe);
    // 대표 승인 전 그림: 이 시연의 브라우저에만 넣는다. 묶음은 window.BO = window.BO || {}로 시작해 이 값이 남는다.
    await S.watchGoshenFrames(context);

    const status = () => p.evaluate(a => window.OnyouCampaign.status(a), AGE);
    const count = async () => (await status()).count;
    async function openApp() {
      if (p) await p.close();
      p = await context.newPage();
      p.setDefaultTimeout(30000); p.setDefaultNavigationTimeout(60000);
      p.on('pageerror', error => result.pageErrors.push(scene + ' · ' + error.message));
      p.on('console', message => {
        if (message.type() === 'error' && result.consoleErrors.length < 30) result.consoleErrors.push(scene + ' · ' + message.text().slice(0, 160));
      });
      cdp = await context.newCDPSession(p);
      await p.goto(origin + '/index.html');
      // 처음 화면의 큰 단추는 하나다 (2차-02). 원정을 시작하기 전에는 원정 단추가 '다른 탐험' 접기 안에 있다.
      await p.locator('#title-more').waitFor({state:'attached'});
      if (!await p.locator('#campaign-open').isVisible()) await p.locator('#title-more > summary').tap();
      await p.locator('#campaign-open').waitFor();
    }
    // 앱을 닫았다가 다시 켜고, 원정 화면에서 이어 한다 (plague-campaign.js와 같은 길).
    async function comeBack(index, midway) {
      await openApp();
      assert.equal((await p.locator('#campaign-open').innerText()).trim(), '열 재앙 원정 이어 하기 · ' + ORDINAL[index] + ' 재앙');
      await p.locator('#campaign-open').tap();
      const note = (await p.locator('#campaign-note').innerText()).trim();
      if (midway) assert.match(note, /^하던 일 · \S/, ORDINAL[index] + ' 재앙에서 하던 일이 보여야 함: ' + note);
      assert.equal((await status()).current.id, ORDER[index]);
      await p.locator('#campaign-continue').tap();
      mark('앱을 닫았다 열고 ' + ORDINAL[index] + ' 재앙으로 복귀' + (midway ? ' · ' + note : ''));
    }
    async function earned(index) {
      const now = await status();
      assert.equal(now.count, index + 1, ORDINAL[index] + ' 재앙 뒤 마친 재앙 수');
      assert.deepEqual(Object.keys(now.done).sort(), ORDER.slice(0, index + 1).sort(), '재앙을 건너뛰지 않아야 함');
      assert.equal(now.parts, index + 1); assert.equal(now.entries, index + 1);
      mark(ORDINAL[index] + ' 재앙 완료 · 조각 ' + now.parts + ' · 도감 ' + now.entries);
    }
    // 패널이 자리 잡을 때까지 기다린 뒤의 상자.
    async function steadyBox(locator) {
      let last = null;
      for (let i = 0; i < 40; i++) {
        const box = await locator.boundingBox();
        if (box && last && ['x', 'y', 'width', 'height'].every(k => Math.abs(box[k] - last[k]) < .01)) return box;
        last = box;
        await p.waitForTimeout(120);
      }
      throw new Error('상자가 멈추지 않음 ' + JSON.stringify(last));
    }

    await openApp();
    assert.equal((await p.locator('#campaign-open').innerText()).trim(), '열 재앙 원정 · 첫째 재앙부터');
    await p.locator('#campaign-open').tap();
    assert.equal(await p.locator('[data-campaign-mission]').count(), 1, '새 저장에서는 첫째 재앙만 열려 있어야 함');
    await p.locator('#campaign-continue').tap();
    mark('새 게임 · 원정 화면에서 첫째 재앙 시작');

    /* ── 1 첫째 재앙 · 강기슭 ── */
    scene = '1 첫째 재앙 · 강기슭';
    await p.waitForURL(/mission=riverbank/);
    // 아이가 첫 메뉴에서 소리를 끄고 나이를 고른다. 이 설정이 원정의 다음 장면으로 이어진다.
    await S.button(p, '소리 끄기').tap();
    await S.button(p, '소리 켜기').waitFor();
    await S.button(p, S.TIERS[AGE]).tap();
    await p.waitForFunction(() => window.borderProbe.frame);
    check('첫 메뉴에서 소리를 끄면 원정 기록도 소리 끔', (await p.evaluate(() => window.OnyouCampaign.sound())) === false);
    {
      const stick = await joystick(p);
      try {
        const go = place => { const [x, z] = {river:[-4, .5], bank:[4, .5]}[place]; return walkTo(p, stick, x, z, .4, place); };
        for (const place of ['river', 'bank']) {
          await go(place);
          await S.button(p, place === 'river' ? '강물 바라보기' : '파낸 땅 살피기').tap();
          await recordFocus(p);
          await S.button(p, '다시 걷기').tap();
        }
        await go('bank'); await S.button(p, '강기슭 사진 찍기').tap();
      } finally { await stick.dispose(); }
    }
    await p.getByRole('heading', {name:'사진에서 파낸 땅을 짚어 봐요'}).waitFor();
    await p.waitForFunction(() => { const i = document.querySelector('.gs-pick-photo img'); return i && i.complete && i.naturalWidth > 0; });
    const photoImage = p.locator('.gs-pick-photo img');
    const before = await steadyBox(photoImage);
    const riverPhoto = await p.evaluate(() => JSON.parse(localStorage.bo_riverbank_v1).photo);
    const cx = riverPhoto.outline.reduce((s, v) => s + v[0], 0) / riverPhoto.outline.length;
    const cy = riverPhoto.outline.reduce((s, v) => s + v[1], 0) / riverPhoto.outline.length;
    check('구덩이 중심(꼭짓점 평균)이 구덩이 안', inside(riverPhoto.outline, cx, cy), [+cx.toFixed(3), +cy.toFixed(3)]);
    // ① 구덩이 중심의 화면 좌표를 먼저 적어 둔다. 다시 짚을 때 새로 재지 않는다.
    const pit = {x:Math.round(before.x + before.width * cx), y:Math.round(before.y + before.height * cy)};
    const emptyAt = [[.08, .1], [.15, .12], [.9, .12], [.1, .9], [.9, .9]].find(([x, y]) => !inside(riverPhoto.outline, x, y));
    check('구덩이 밖 빈 모래 자리', Boolean(emptyAt), emptyAt);
    const empty = {x:Math.round(before.x + before.width * emptyAt[0]), y:Math.round(before.y + before.height * emptyAt[1])};
    result.measured.riverbank = {photoBox:{x:+before.x.toFixed(1), y:+before.y.toFixed(1), width:+before.width.toFixed(1), height:+before.height.toFixed(1)},
      pitRatio:[+cx.toFixed(3), +cy.toFixed(3)], pitScreen:pit, emptyRatio:emptyAt, emptyScreen:empty};
    // ② 빈 모래를 일부러 짚는다.
    const wrongAt = Date.now();
    await p.touchscreen.tap(empty.x, empty.y);
    await p.getByText(/다시 살펴봐요/).waitFor();
    const ripples = await p.locator('.gs-pick-ripple').count();
    const hintText = (await p.locator('.gs-pick-hint').innerText()).trim();
    await shoot('1-1-강기슭-빈모래-힌트');
    const after = await photoImage.boundingBox();
    const shift = {dx:+(after.x - before.x).toFixed(2), dy:+(after.y - before.y).toFixed(2),
      dw:+(after.width - before.width).toFixed(2), dh:+(after.height - before.height).toFixed(2)};
    Object.assign(result.measured.riverbank, {hint:hintText, ripples, shift});
    check("빈 모래를 짚으면 '다시 살펴봐요…' 힌트", /^다시 살펴봐요/.test(hintText), hintText);
    check('빈 모래 자리에 모래 원(.gs-pick-ripple)', ripples >= 1, ripples);
    check('힌트가 떠도 사진이 움직이지 않음 (px)', Object.values(shift).every(v => Math.abs(v) < .5), shift);
    check('빗나가도 기록은 사진 단계 그대로', (await p.evaluate(() => JSON.parse(localStorage.bo_riverbank_v1).phase)) === 'photo');
    // ③ 처음 적은 좌표를 그대로 다시 짚는다.
    await p.waitForTimeout(1000);
    const retapAt = Date.now();
    await p.touchscreen.tap(pit.x, pit.y);
    await p.getByRole('heading', {name:'강기슭에 남긴 한 장'}).waitFor();
    result.measured.riverbank.ms = {wrongToRetap:retapAt - wrongAt, retapToFamily:Date.now() - retapAt};
    check("적어 둔 좌표를 다시 짚으면 가족 카드 '강기슭에 남긴 한 장'", true, pit);
    const familySrc = await p.locator('.gs-photo').getAttribute('src');
    check('가족 카드 사진(.gs-photo)이 방금 찍은 사진과 같음', familySrc === riverPhoto.image, 'sha256 ' + short(asHash(familySrc || '')));
    await p.waitForTimeout(500);
    await shoot('1-2-강기슭-가족카드');
    check('강기슭만 마치면 첫째 재앙은 아직 (부두가 남음)', (await count()) === 0 && (await status()).firstStage === 'quay');
    // 강기슭의 보상을 받은 순간 앱을 닫는다. 원정은 첫째 재앙의 두 번째 장소(나일강 부두)로 이어진다 (2차-02).
    scene = '1 첫째 재앙 · 나일강 부두';
    await comeBack(0, true);
    await S.quay(p, cdp, AGE);
    check('부두에서도 소리 끔이 이어짐', (await p.evaluate(() => JSON.parse(localStorage.getItem('onyou.nile-quay.v1')).sound)) === false);
    await earned(0);
    await p.locator('#frogContinue').tap();

    /* 2 개구리 */
    scene = '2 둘째 재앙 · 개구리';
    await frogsMuted(p, cdp, true); await earned(1);
    assert.equal(await p.evaluate(a => JSON.parse(localStorage.getItem('onyou.frog-court.v2.' + a)).completed, AGE), true);
    await p.locator('#dustContinue').tap();

    /* 3 이 (도중에 앱을 닫는다) */
    scene = '3 셋째 재앙 · 티끌';
    await S.dust(p, cdp, AGE, {lamp:true, stop:true});
    assert.equal(await count(), 2, '도중에 닫으면 아직 보상이 없어야 함');
    await comeBack(2, true);
    await p.locator('#dustOpen').tap();
    await S.dust(p, cdp, AGE, {resume:true});
    await earned(2);
    assert.equal((await p.locator('#goshenContinue').innerText()).trim(), '넷째 재앙 · 고센 담길로');
    await p.locator('#goshenContinue').tap();

    /* ── 4 넷째 재앙 · 고센 담길 + 휴의 두 장 사진첩 ── */
    scene = '4 넷째 재앙 · 고센 담길';
    await p.waitForURL(/goshen/);
    await p.waitForFunction(() => window.borderProbe.frame, null, {timeout:60000});
    check('앞 재앙에서 소리 끈 채 담길에 도착', (await p.locator('#gs-sound').getAttribute('aria-label')) === '소리 켜기');
    const gsave = () => p.evaluate(() => JSON.parse(localStorage.getItem('bo_goshen_v1')));
    const phase = name => p.waitForFunction(v => JSON.parse(localStorage.getItem('bo_goshen_v1'))?.run?.phase === v, name);
    let album;
    {
      const stick = await joystick(p), action = p.locator('#gs-action');
      try {
        await walkTo(p, stick, -4.8, 0); await action.tap();
        await walkTo(p, stick, 4.5, 0); await action.tap();
        await phase('load');
        // 끈 당기기 (scenes.js의 tightenStrap과 같다): 표식이 밝은 칸 가운데 올 때 누른다.
        await walkTo(p, stick, 0, 1.4);
        await action.tap();
        const bar = p.locator('#gs-timing');
        await bar.waitFor({state:'visible'});
        const rect = await action.boundingBox();
        for (let attempt = 0; attempt < 8 && await bar.isVisible(); attempt++) {
          await p.waitForFunction(() => {
            const needle = document.querySelector('.gs-needle').getBoundingClientRect();
            const target = document.querySelector('.gs-target').getBoundingClientRect();
            const x = needle.x + needle.width / 2;
            return x > target.x + target.width * .30 && x < target.x + target.width * .70;
          }, null, {polling:'raf', timeout:10000});
          await p.touchscreen.tap(rect.x + rect.width / 2, rect.y + rect.height / 2);
        }
        await bar.waitFor({state:'hidden'});
        await phase('carry');
        await walkTo(p, stick, 4.5, 0); await action.tap(); await phase('album');
      } finally { await stick.dispose(); }
    }
    // 휴의 두 장 사진첩 (scenes.js의 goshenAlbum, 8~10세: 그릇, 두 번째 장소에서 가방끈을 한 번 짚음, 손가락으로 문지르기).
    {
      const subject = 'bowl', other = 'cord';
      await p.locator('.ga-scene canvas').waitFor();
      const startPlace = await p.locator('.ga-scene').getAttribute('data-place');
      await p.locator('.ga-spot[data-id="' + subject + '"]').tap();
      await p.locator('.ga-spot[data-id="' + subject + '"][aria-pressed="true"]').waitFor();
      await S.button(p, '사진 찍기').tap();
      await p.locator('.ga-thumb').waitFor();
      const firstShot = (await gsave()).run.album.photos[0];
      check('첫 장소에서 그릇 첫 사진', firstShot.place === startPlace && firstShot.id === subject, startPlace + ' · ' + firstShot.id);
      await p.locator('.ga-tray .primary').tap();
      const secondPlace = startPlace === 'egypt' ? 'goshen' : 'egypt';
      await p.locator('.ga-scene[data-place="' + secondPlace + '"]').waitFor();
      // 두 번째 장소에서 일부러 다른 물건(가방끈)을 짚는다.
      await p.locator('.ga-spot[data-id="' + other + '"]').tap();
      const feedback = p.locator('.ga-feedback', {hasText:'첫 사진은'});
      await feedback.waitFor();
      const feedbackText = (await feedback.innerText()).trim();
      const kept = (await gsave()).run.album;
      check('다른 물건을 짚어도 첫 사진은 그대로 (한 장, 같은 사진, 초점 없음)',
        kept.photos.length === 1 && kept.photos[0].url === firstShot.url && kept.focus === null, feedbackText);
      check('카메라의 첫 인화지(.ga-thumb)도 그대로', (await p.locator('.ga-thumb').getAttribute('src')) === firstShot.url);
      check('가방끈은 골라지지 않음', (await p.locator('.ga-spot[data-id="' + other + '"]').getAttribute('aria-pressed')) !== 'true');
      await p.waitForTimeout(350);
      await shoot('2-1-고센-다른물건-다시고르기');
      await S.button(p, '사진 찍기').tap();
      await p.locator('.ga-feedback', {hasText:'먼저 톡 짚어요'}).waitFor();
      check('고르지 않고 찍으면 찍히지 않음', (await gsave()).run.album.photos.length === 1);
      // 같은 화면에서 그릇을 다시 고른다.
      await p.locator('.ga-spot[data-id="' + subject + '"]').tap();
      await p.locator('.ga-spot[data-id="' + subject + '"][aria-pressed="true"]').waitFor();
      check('같은 장소에서 다시 고름', (await p.locator('.ga-scene').getAttribute('data-place')) === secondPlace, secondPlace);
      await S.button(p, '사진 찍기').tap();
      const photos = p.locator('.ga-photos');
      await photos.waitFor();
      const box = await photos.boundingBox(), y = box.y + box.height / 2;
      const rub = await context.newCDPSession(p);
      try {
        await rub.send('Input.dispatchTouchEvent', {type:'touchStart', touchPoints:[{x:box.x + box.width * .5, y}]});
        for (let i = 1; i <= 10; i++) await rub.send('Input.dispatchTouchEvent', {type:'touchMove', touchPoints:[{x:box.x + box.width * (.5 + .38 * i / 10), y}]});
        await rub.send('Input.dispatchTouchEvent', {type:'touchEnd', touchPoints:[]});
      } finally { await rub.detach(); }
      await p.locator('.ga-stickers').waitFor();
      check('두 장을 손가락으로 문질러 견줌', (await gsave()).run.album.compared === true);
      await p.locator('.ga-stickers button[data-mark="wing"]').tap();
      const split = (await gsave()).run.album.split;
      const layer = p.locator('.ga-ink'), r = await layer.boundingBox();
      await layer.tap({position:{x:r.width * Math.max(.05, split / 100 * .4), y:r.height * .45}});
      await S.button(p, '수첩에 끼우기').waitFor();
      album = (await gsave()).run.album;
      check('애굽 사진에 날갯짓 도장', album.stamp.kind === 'wing' && album.stamp.place === 'egypt', album.stamp);
      check('두 장 모두 그릇', album.photos.map(x => x.id).join() === 'bowl,bowl');
      await S.button(p, '수첩에 끼우기').tap();
    }
    await phase('read');
    await S.button(p, '가족 카드에 담기').tap();
    await p.getByRole('heading', {name:'고센 기록 완성'}).waitFor();
    // 패널의 두 장(애굽·고센 순서)을 해시로 읽는다 (goshen-border.js의 pairHashes).
    async function pairHashes() {
      const pair = p.locator('#gs-panel .ga-pair').first();
      await pair.locator('img').first().waitFor();
      const sources = await pair.locator('img').evaluateAll(nodes => Promise.all(nodes.map(async n => {
        await n.decode();
        if (n.naturalWidth < 120 || n.naturalHeight < 80) throw new Error('사진이 작거나 해독되지 않음');
        return n.getAttribute('src');
      })));
      sources.forEach(src => assert.match(src, /^data:image\/jpeg;base64,/));
      return sources.map(asHash);
    }
    const urls = ['egypt', 'goshen'].map(place => asHash(album.photos.find(x => x.place === place).url));
    let panel = p.locator('#gs-panel');
    const cardBefore = {hashes:await pairHashes(), stamps:await panel.locator('.ga-pair .ga-stamp').count(),
      imgs:await panel.locator('.ga-pair img').count(), title:(await p.locator('#gs-title').innerText().catch(() => '')).trim()};
    const cardText = await panel.innerText();
    check('가족 카드에 방금 찍은 두 장 (애굽·고센)', cardBefore.imgs === 2 && cardBefore.hashes.join() === urls.join(), cardBefore.hashes.map(short));
    check('가족 카드에 도장 하나', cardBefore.stamps === 1);
    const rewardLine = (cardText.match(/타임머신 부속 조각[^\n]*/) || [''])[0];
    const summaryLine = (cardText.match(/그릇 두 장[^\n]*/) || [''])[0];
    check('가족 카드의 보상 줄', rewardLine === '타임머신 부속 조각 1개와 도감 기록 1개를 얻었어요.', rewardLine);
    check('가족 카드의 사진 요약', /그릇 두 장 · 애굽 집 앞에 날갯짓 도장/.test(summaryLine), summaryLine);
    await p.waitForTimeout(400);
    await shoot('2-2-고센-도장-두장-가족카드');
    await earned(3);
    const savedReward = (await gsave()).reward;
    await S.button(p, '내 도감 열기').tap();
    const journalBefore = ((await panel.innerText()).match(/부속 조각[^\n]*/) || [''])[0];
    check('도감: 부속 조각 1개 · 기본 도감 기록 1개', /부속 조각 1개 · 기본 도감 기록 1개/.test(journalBefore), journalBefore);
    await S.button(p, '1분 가족 카드').tap();
    const before4 = await status();
    // 앱을 닫고 처음 화면에서 다시 연다. 원정 화면의 넷째 재앙 줄(다시 보기)로 담길의 가족 카드를 연다.
    await openApp();
    const openLabel = (await p.locator('#campaign-open').innerText()).trim();
    check("처음 화면 단추 '이어 하기 · 다섯째 재앙'", openLabel === '열 재앙 원정 이어 하기 · 다섯째 재앙', openLabel);
    await p.locator('#campaign-open').tap();
    const hubRewards = (await p.locator('#campaign-rewards').innerText()).trim();
    const after4 = await status();
    check('다시 연 원정 화면의 보상 줄', hubRewards === '타임머신 부속 조각 4/10 · 도감 기록 4/10', hubRewards);
    await p.locator('[data-campaign-mission="flies"]').tap();
    await p.waitForURL(/goshen/);
    panel = p.locator('#gs-panel');
    await panel.locator('.ga-pair').waitFor();
    const reopenTitle = (await p.locator('#gs-title').innerText().catch(() => '')).trim();
    const cardAfter = {hashes:await pairHashes(), stamps:await panel.locator('.ga-pair .ga-stamp').count(), imgs:await panel.locator('.ga-pair img').count()};
    const reopenText = await panel.innerText();
    const rewardAfter = (await gsave()).reward;
    const countAfter = await p.evaluate(a => window.OnyouCampaign.status(a).count, AGE);
    check('다시 연 가족 카드의 두 장 (해시 같음)', cardAfter.hashes.join() === urls.join(), cardAfter.hashes.map(short));
    check('다시 연 가족 카드의 도장 하나', cardAfter.stamps === 1);
    check('저장된 보상(사진·도장) 그대로', JSON.stringify(rewardAfter) === JSON.stringify(savedReward));
    check('사진 요약 그대로', reopenText.includes(summaryLine), summaryLine);
    await p.waitForTimeout(400);
    await shoot('2-3-고센-다시연-가족카드');
    await S.button(p, '내 도감 열기').tap();
    const journalAfter = ((await panel.innerText()).match(/부속 조각[^\n]*/) || [''])[0];
    check('다시 연 도감의 보상 줄 그대로', journalAfter === journalBefore, journalAfter);
    check('원정 기록 수 그대로 (조각·도감)', before4.count === 4 && after4.count === 4 && countAfter === 4 &&
      after4.parts === before4.parts && after4.entries === before4.entries, {before:before4.count, after:after4.count, goshenPage:countAfter});
    result.measured.goshen = {firstPlace:album.photos[0].place, feedback:(result.checks.find(c => c.name.startsWith('다른 물건'))||{}).value,
      photoHashes:urls.map(short), stamp:album.stamp, titleBefore:cardBefore.title, titleAfter:reopenTitle,
      rewardLineBefore:rewardLine, summaryLine, journalBefore, journalAfter, hubRewards,
      campaignCount:{before:before4.count, after:after4.count, goshenPageAfter:countAfter}};
    await S.button(p, '1분 가족 카드').tap();
    mark('넷째 재앙 가족 카드를 앱을 닫았다 연 뒤에도 같게 확인');
    await S.button(p, '다섯째 재앙으로').tap();
    await p.waitForURL(/river-quay.*#pasture9/);

    /* 5 가축 */
    scene = '5 다섯째 재앙 · 두 목장';
    await p.locator('#pastureOpen').tap();
    await S.pastures(p, cdp, AGE, {wrongHoist:false, stopAtReward:false});
    await earned(4);
    await S.button(p, '여섯째 재앙 · 작업장 바깥').tap();

    /* 6 독종 */
    scene = '6 여섯째 재앙 · 작업장';
    await S.kiln(p, cdp, AGE, {stopAtReward:false}); await earned(5);
    await p.locator('#kilnContinue').tap();

    /* 7 우박 */
    scene = '7 일곱째 재앙 · 우박';
    let card = await S.hail(p, {shade:true, double:true});
    assert.equal(card.first, 'true'); await earned(6);
    await p.locator('#campaign-reward[data-mission="hail"]').waitFor();
    // 보상 화면에서 앱을 닫는다.
    scene = '8 여덟째 재앙 · 메뚜기';
    await comeBack(7, false);

    /* 8 메뚜기 */
    card = await S.locusts(p, {double:false});
    assert.equal(card.first, 'true'); await earned(7);
    await p.locator('#campaign-next').tap();

    /* 9 흑암 */
    scene = '9 아홉째 재앙 · 흑암';
    card = await S.darkness(p);
    assert.equal(card.first, 'true'); await earned(8);
    assert.match(card.kit, /기름 등불 맞대기/); assert.match(card.kit, /가리개 맞추기/);
    assert.match(card.kit, /밝은 집 옆에서 등불과 가리개로 장비함 안의 새긴 글을 읽었어요/);
    await p.locator('#campaign-family').tap();
    const family = p.locator('#campaign-family-card');
    await family.waitFor();
    const childCard = await family.innerText();
    assert.match(childCard, /흑암이 있는 동안 어디에 빛이 있었나요\?/);
    assert.match(childCard, /이스라엘 자손이 사는 곳에는 빛이 있었어요\./);
    await p.locator('#campaign-family-turn').tap();
    await p.locator('#campaign-family-card[data-view="parent"]').waitFor();
    assert.match(await family.innerText(), /보호자 해설 · 출 10:21–29/);
    await p.locator('#campaign-next').tap();

    /* ── 10 유월절 방 (원정의 준비한 집) ── */
    scene = '10 유월절 방';
    await p.locator('.po-meal').waitFor();
    const tour = () => p.evaluate(() => JSON.parse(localStorage.getItem('bo_demo_v1')).passover.tourRoom);
    const chipsFound = () => p.locator('.po-chips li.found').allInnerTexts();
    // 묶지 않은 web/ 실행(이 시연의 index.html)은 그림 파일 경로, 한 파일 묶음은 data URL이다. 그림이 실제로 열리는지는 아래에서 본다.
    check('유월절 방에 떠날 차림 그림이 들어 있음 (BO.passoverAttire)', await p.evaluate(() => /^data:image\/jpeg;base64,|^assets\/passover\/attire\.jpg$/.test(window.BO && window.BO.passoverAttire || '')));
    check('처음 들어온 방: 찾은 단서 0', (await tour()).seen === 0 && (await chipsFound()).length === 0);
    // 핀(✦)이나 말씀 단추를 먼저 누르지 않고, 휴의 관찰경부터 연다.
    await S.button(p, '휴의 관찰경').tap();
    let lens = p.locator('dialog.po-lens[open]');
    await lens.waitFor();
    const lensName = () => lens.locator('.po-lens-name').innerText();
    check('관찰경은 고르기 전에 설명을 보이지 않음', (await lensName()) === '가까이 볼 곳을 골라 보세요.' &&
      !/짙은 붉은 자국|무교병|지팡이/.test(await lens.innerText()), await lensName());
    await S.button(p, '떠날 차림').tap();
    await lens.locator('.po-attire').waitFor({state:'visible'});
    await p.waitForFunction(() => { const i = document.querySelector('dialog.po-lens[open] .po-attire img'); return i && i.complete && i.naturalWidth > 0; });
    const frame = await steadyBox(lens.locator('.po-lens-frame'));
    check("'떠날 차림'을 누르면 세로 그림이 열림", (await lensName()) === '그림에서 떠날 준비가 된 곳을 짚어 보세요.' && frame.height > frame.width,
      {frame:{w:Math.round(frame.width), h:Math.round(frame.height)}});
    check('이름 단추만으로는 기록하지 않음', (await tour()).seen === 0);
    const foot = {x:Math.round(frame.x + frame.width * .32), y:Math.round(frame.y + frame.height * .87)};
    await p.touchscreen.tap(foot.x, foot.y);
    await lens.locator('.po-mark[data-part="foot"]').waitFor();
    await p.waitForTimeout(800);
    const footRoom = await tour();
    check('발을 짚으면 연필 동그라미(.po-mark[data-part=foot])', (await lens.locator('.po-mark').evaluateAll(g => g.map(x => x.dataset.part))).join() === 'foot');
    check("관찰경 글 '발에 신을 신었어요.'", (await lensName()) === '발에 신을 신었어요.');
    check('떠날 차림 한 칸 기록 (tourRoom.seen 4)', footRoom.seen === 4, {seen:footRoom.seen, foot:footRoom.attire && footRoom.attire.foot});
    check('짚은 뒤에도 말씀 두루마리가 저절로 열리지 않음', (await p.locator('dialog[open]').count()) === 1);
    await shoot('3-1-유월절-관찰경-발찾음');
    await S.button(p, '방 전체 보기').tap();
    await p.locator('dialog.po-lens').waitFor({state:'detached'});
    check('방으로 돌아오면 단서 한 칸', (await chipsFound()).join() === '✓ 떠날 차림', await chipsFound());
    // 방의 뒤로 단추로 나가 원정 화면에서 이어 하기로 돌아온다.
    await S.button(p, '← 원정 화면').tap();
    await p.locator('#campaign-continue').waitFor();
    const passoverNote = (await p.locator('#campaign-note').innerText()).trim();
    const continueLabel = (await p.locator('#campaign-continue').innerText()).trim();
    check('원정 화면에 하던 일 한 줄', /^하던 일 · /.test(passoverNote), passoverNote);
    await p.locator('#campaign-continue').tap();
    await p.locator('.po-meal').waitFor();
    await p.waitForTimeout(300);
    const backRoom = await tour();
    const chips = await chipsFound();
    const allChips = await p.locator('.po-chips li').allInnerTexts();
    check("돌아온 방: 찾은 단서는 '✓ 떠날 차림' 한 칸", chips.length === 1 && chips[0] === '✓ 떠날 차림', allChips);
    check('돌아온 방: tourRoom.seen 4', backRoom.seen === 4, backRoom.seen);
    const nextLabel = (await p.locator('.po-meal .po-body > button').first().innerText().catch(() => '')).trim();
    await p.locator('.po-chips').scrollIntoViewIfNeeded();
    await p.waitForTimeout(300);
    await shoot('3-2-유월절-돌아온방-한칸');
    await S.button(p, '휴의 관찰경').tap();
    lens = p.locator('dialog.po-lens[open]');
    await lens.waitFor();
    await lens.locator('.po-attire').waitFor({state:'visible'});
    await p.waitForTimeout(500);
    const marksBack = await lens.locator('.po-mark').evaluateAll(g => g.map(x => x.dataset.part));
    check('다시 연 관찰경: 발 동그라미가 그대로', marksBack.join() === 'foot', marksBack);
    check("다시 연 관찰경 글 '발에 신을 신었어요.'", (await lensName()) === '발에 신을 신었어요.', await lensName());
    await shoot('3-3-유월절-돌아온관찰경-동그라미');
    result.measured.passover = {lensFrame:{w:Math.round(frame.width), h:Math.round(frame.height)}, footTap:foot,
      savedFoot:footRoom.attire && footRoom.attire.foot, seenAfterFoot:footRoom.seen, campaignNote:passoverNote, continueLabel,
      chipsAfterReturn:allChips, seenAfterReturn:backRoom.seen, nextButton:nextLabel, marksAfterReturn:marksBack};
    await S.button(p, '방 전체 보기').tap();
    await p.locator('dialog.po-lens').waitFor({state:'detached'});
    mark('유월절 방: 떠날 차림 발 찾기, 방을 나갔다 돌아와도 한 칸과 동그라미');
    await S.passoverRoom(p);
    scene = '10 유월절 · 그 밤과 출발';
    card = await S.midnight(p, {late:false});
    assert.equal(card.first, 'true'); await earned(9);
    assert.equal(card.route, 'near');
    await p.locator('#campaign-next').tap();
    await p.locator('.po-journey').waitFor();
    await S.depart(p);
    const end = await status();
    assert.equal(end.departed, true); assert.equal(end.finished, true); assert.equal(end.count, 10);
    const finalRewards = (await p.locator('#campaign-rewards').innerText()).trim();
    assert.equal(finalRewards, '타임머신 부속 조각 10/10 · 도감 기록 10/10');
    result.measured.final = {count:end.count, rewards:finalRewards};
    mark('유월절의 밤을 지나 출발 · ' + finalRewards);
    // 첫 메뉴에서 소리를 끈 아이에게는 첫째 재앙부터 출발까지 어떤 소리도 나지 않는다 (일곱째~열째 왕궁·유월절 방의 음악과 셔터 포함).
    const heard = Object.entries(result.sounds).filter(([, row]) => row.media || row.speech || row.running || row.source);
    check('소리를 끈 아이에게 첫째~열째 소리 0', heard.length === 0, heard.length ? heard.map(([name, row]) => name + ' 음원 ' + row.source).join(' / ') : '없음');
    assert.deepEqual(result.pageErrors, [], '페이지 오류');
    result.ok = true;
  } catch (error) {
    result.ok = false;
    result.failure = {scene, message:error.message};
    if (p) {
      await p.screenshot({path:path.join(out, '실패.png')}).catch(() => {});
      result.failure.screen = (await p.locator('body').innerText().catch(() => '')).slice(0, 900);
      result.failure.url = p.url();
    }
    throw error;
  } finally {
    result.seconds = Math.round((Date.now() - started) / 1000);
    await fs.writeFile(path.join(out, 'result.json'), JSON.stringify(result, null, 2));
    await browser.close();
    console.log('걸린 시간', result.seconds + '초', '· 결과', path.join(out, 'result.json'));
  }
}

main().then(() => {
  const heard = Object.entries(result.sounds).filter(([, row]) => row.media || row.speech || row.running || row.source);
  console.log('소리:', heard.length ? heard.map(([name, row]) => name + ' ' + JSON.stringify({media:row.media, speech:row.speech, context:row.context, running:row.running, source:row.source})).join(' / ') : '없음');
  console.log('세 장면 시연 · 8~10세 새 게임 → 열 재앙 → 유월절 출발 · ' + result.checks.length + '개 확인 통과 · no errors');
}).catch(error => {
  console.error(error);
  if (result.failure && result.failure.screen) console.error('화면 글:', result.failure.screen);
  process.exit(1);
});
