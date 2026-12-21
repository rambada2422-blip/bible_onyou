// 후반 원정 · 완주: 세 나이가 각각 새 게임 첫 화면에서 열 재앙 10/10을 지나
// 홍해 → 광야 → 시내산 → 성막 → 연구실 사진 전달까지 '한 저장'으로 끝까지 간다.
// 감독 링크, 화면 바로가기, 완료 상태 넣기를 쓰지 않는다. 앱을 닫았다 열 때도 언제나 처음 화면에서 '이어 하기'로 돌아온다.
// 전반(열 재앙)은 plague-campaign.js의 걸음을 그대로 쓰고, 떠난 뒤를 이 파일이 이어 간다.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');

if (!process.argv[2]) process.argv[2] = 'dist/check/road-complete';   // 전반의 걸음도 화면 사진을 같은 폴더에 남긴다
const first = require('./plague-campaign');
const S = require('../campaign/scenes');
const R = require('../campaign/road-scenes');
const { sinaiToLab, handOver } = require('./road-return');

const out = path.resolve(process.argv[2] || 'dist/check/road-complete');
const STOPS = [['marah', '마라의 물가'], ['elim', '엘림의 샘'], ['manna', '만나를 거두는 아침'], ['sabbath', '여섯째 날과 일곱째 날'], ['rock', '반석에서 흐른 물']];
// 나이마다 고르는 길과, 도중에 하는 일(앱 닫기, 나이 바꾸기)을 다르게 둔다.
const WAYS = {
  0: { route: 'open', brace: false, shade: false, free: [.52, .3], pick: '내가 고른 풍경', scene: 'arrival', closeSea: true, closeLab: true },
  1: { route: 'shelf', brace: true, shade: true, free: [.4, .25], pick: '멀리 선 백성', waver: '내가 고른 풍경', scene: 'witness', closeSea: true, closeShade: true, closeLab: true },
  2: { route: 'open', brace: true, shade: true, free: null, pick: '산 앞에 친 장막', scene: 'arrival', otherAge: 0 }
};

// 녹화할 때의 길: 세 장면(갈림길 고르기, 그늘 기다리기, 같은 사진 건네기)이 끊기지 않게 도중에 앱을 닫지 않는다.
const FILM_WAY = { route: 'shelf', brace: true, shade: true, free: [.52, .3], pick: '내가 고른 풍경', scene: 'arrival' };

async function secondHalf(h, plan) {
  const { age } = plan, film = !!plan.video, way = film ? FILM_WAY : WAYS[age];
  let p = h.page();
  const cuts = [];
  const log = label => { if (film) cuts.push({ label, at: (Date.now() - p.openedAt) / 1000, video: p.video() }); };
  const road = () => p.evaluate(a => window.OnyouCampaign.roadStatus(a), age);
  // 앱을 닫았다 켠다. 처음 화면의 단추 글을 보고 원정 화면으로 간다.
  async function reopen(label) {
    await h.openApp(); p = h.page();
    assert.equal((await p.locator('#campaign-open').innerText()).trim(), label);
    await p.locator('#campaign-open').tap();
  }
  const crossed = () => p.evaluate(a => JSON.parse(localStorage.getItem('onyou.crossing.campaign.v1.' + a)), age);

  /* 홍해 */
  await reopen('원정 이어 하기 · 홍해');
  assert.equal((await p.locator('#road-rewards').innerText()).trim(), '후반 원정 · 여정 기록 0/5');
  await p.locator('#road-continue').tap();
  await R.coast(p);
  await R.button(p, '물벽 사이 길로 들어서기').tap();
  await p.waitForURL(/expedition\.html#crossing-campaign$/);
  if (way.closeSea) {
    await R.crossing(p, { route: way.route, brace: way.brace, fast: false, until: 58 });
    const middle = await crossed();
    await h.shot('후반-바다-한가운데');
    await reopen('원정 이어 하기 · 홍해');
    assert.match((await p.locator('#campaign-note').innerText()).trim(), /^하던 일 · 물벽 사이 .+ · 건너편까지 \d+ m$/);
    await p.locator('#road-continue').tap();
    await p.waitForURL(/expedition\.html#crossing-campaign$/);
    const again = await crossed();
    assert(Math.abs(again.z - middle.z) < 2 && again.route === way.route, '바다 한가운데 닫았던 자리와 고른 길이 그대로다');
    h.mark('바다 한가운데(' + Math.round(middle.z) + ' m)에서 닫았다 열고 이어 걸음');
  }
  await R.crossing(p, { route: way.route, brace: way.brace, fast: false, log: () => log('fork') });
  const far = await crossed();
  assert.equal(far.ended, true); assert.equal(far.route, way.route);
  await R.button(p, '건너편 물가로 올라서기').tap();
  await p.waitForURL(/#road-sea$/);
  await p.getByRole('heading', { name: '건너편 물가' }).waitFor();
  // 8~10세에게는 쉬운 말('되돌아가'), 다른 나이에게는 원래 말('되짚어')로 보인다.
  const tripLines = await p.locator('.rs-trip li').allInnerTexts();
  assert(tripLines[1].includes((far.back || 0) > 0 ? R.words(age).back(far.back) : R.words(age).still), tripLines.join(' / '));
  await R.plainWords(p, age);
  await R.farBank(p);
  const sea = await R.drum(p);
  assert.equal(sea.first, 'true');
  assert.equal(sea.text, '여정 기록 한 장을 얻었어요. 후반 원정 · 여정 기록 1/5');
  h.mark('홍해 · ' + (way.route === 'shelf' ? '바위 그늘길' : '트인 모랫길') + ' · 되짚음 ' + (far.back || 0) + ' m · 미리암의 소고');

  /* 광야 */
  await R.button(p, '수르 광야로 떠나기').tap();
  await p.locator('#road-gate-go').tap();
  await p.waitForURL(/expedition\.html#desert-campaign$/);
  if (way.shade) {
    const cut = R.SHADE_PATH.indexOf('T') + 1;
    const before = await R.desertSteps(p, R.SHADE_PATH.slice(0, cut), film ? { pace: 800, log: () => log('wait') } : {});
    if (way.closeShade) {
      await h.shot('후반-그늘을-고른-직후');
      await reopen('원정 이어 하기 · 광야');
      assert.match((await p.locator('#campaign-note').innerText()).trim(), /^하던 일 · 수르 광야 · 물 \d모금 · 그늘 기다림 1번$/);
      await p.locator('#road-continue').tap();
      await p.waitForURL(/expedition\.html#desert-campaign$/);
      await p.locator('#rd-act').waitFor();
      assert.equal((await p.locator('#rd-env').innerText()).trim(), before, '그늘을 고른 직후 닫았던 자리가 그대로다');
      h.mark('그늘을 고른 직후 닫았다 열고 이어 걸음');
    }
    await R.desertSteps(p, R.SHADE_PATH.slice(cut), film ? { pace: 800, log: () => log('wait') } : {});
    log('walked');
  } else await R.desertSteps(p, R.SUN_PATH);
  await R.desertArrive(p);
  await p.waitForURL(/#road-desert$/);
  const marah = await R.fieldStop(p, 'marah', { rest: !way.shade });
  for (let i = 1; i < 4; i++) { await R.nextStop(p, STOPS[i][1]); await R.fieldStop(p, STOPS[i][0]); }
  await R.nextStop(p, STOPS[4][1]);
  await R.rock(p);
  const compared = await R.compare(p, { slip: age === 0 });
  assert.equal(compared.text, '여정 기록 한 장을 얻었어요. 후반 원정 · 여정 기록 2/5');
  const desert = (await road()).marks.desert;
  assert.equal(desert.tired, !way.shade);
  h.mark('광야 · ' + (way.shade ? '그늘을 ' + desert.waits + '번 기다림' : '볕길로 곧장') + ' · ' + desert.turns + '걸음 · 물 ' + desert.water + '모금 · 마라에서 ' + marah.steps + '칸');
  await R.button(p, '시내산으로 떠나기').tap();
  await p.getByRole('heading', { name: '시내산 앞의 진영', level: 1 }).waitFor();

  /* 나이를 바꿨다가 돌아온다: 다른 나이는 후반이 열리지 않고, 이 나이의 기록은 그대로다. */
  if (way.otherAge !== undefined) {
    const mine = await road();
    await reopen('원정 이어 하기 · 시내산');
    await p.locator('[data-campaign-mission="frogs"]').tap();
    await p.waitForURL(/river-quay.*#frogs/);
    await p.locator('#age' + way.otherAge).tap();
    await p.locator('#frogsOpen').tap();
    await p.waitForFunction(a => window.OnyouCampaign.tier() === a, way.otherAge);
    await h.openApp(); p = h.page();
    assert.doesNotMatch((await p.locator('#campaign-open').innerText()).trim(), /^원정 이어 하기|^출애굽 원정/, '다른 나이는 아직 후반 원정이 열리지 않는다');
    assert.equal(await p.evaluate(() => window.OnyouCampaign.roadStatus().open), false);
    await p.locator('#campaign-open').tap();
    assert.equal(await p.locator('#road-list').count(), 0);
    await p.locator('#campaign-continue').tap();
    // 강기슭의 저장은 기기에 한 칸이라, 먼저 하던 나이의 가족 카드가 열린다. 그 카드에서 다음 재앙으로 가면 그 나이로 돌아온다.
    await p.waitForURL(/mission=riverbank/);
    await S.button(p, '그 뒤 바로의 반응').tap();
    await p.getByRole('button',{name:/^(나일강 부두로|둘째 재앙으로)$/}) /* 2차-01: 부두가 남았으면 '나일강 부두로' */.tap();
    await p.waitForURL(/river-quay/);
    await p.waitForFunction(a => window.OnyouCampaign.tier() === a, age);
    await reopen('원정 이어 하기 · 시내산');
    assert.deepEqual(await road(), mine, '나이를 바꿨다 돌아와도 후반 기록이 그대로다');
    assert.equal((await h.status()).count, 10);
    await p.locator('#road-continue').tap();
    h.mark('나이를 ' + S.TIERS[way.otherAge] + '로 바꿨다가 돌아옴 · 후반 기록 그대로');
  }

  /* 시내산 · 성막 · 귀환 */
  const picture = { age, free: way.free, pick: way.pick, waver: way.waver, ...(film ? { pace: 1300, log } : {}) };
  const { chosen } = await sinaiToLab(p, picture, name => h.shot('후반-' + name));
  if (way.closeLab) {
    await reopen('원정 이어 하기 · ' + R.words(age).lab);
    assert.equal((await p.locator('#campaign-note').innerText()).trim(), '하던 일 · 연구실에서 최현 박사에게 사진 건네기');
    await p.locator('#road-continue').tap();
    h.mark('사진을 건네기 직전에 닫았다 열고 이어 함');
  }
  const photo = await handOver(p, picture, chosen, async name => {
    await h.shot('후반-' + name);
    if(name !== '사진을-건넸다') return;
    await p.locator('.n7-enter').tap();
    const view=p.locator('.n7-view[open]');
    await view.locator('.n7-toggle:enabled').waitFor();
    const elapsed=()=>view.locator('input[type=range]').evaluate(s=>Number(s.value));
    const started=Date.now();
    await view.getByRole('button',{name:'처음부터',exact:true}).tap();
    await p.waitForFunction(()=>Number(document.querySelector('.n7-view[open] input[type=range]').value)>=1);
    const first=await elapsed();
    await p.waitForFunction(()=>Number(document.querySelector('.n7-view[open] input[type=range]').value)>=5);
    const middle=await elapsed();
    await p.waitForFunction(()=>Number(document.querySelector('.n7-view[open] input[type=range]').value)===10);
    const wall=(Date.now()-started)/1000;
    assert.ok(wall>=9.5 && first>0 && first<middle && middle<10);
    assert.equal(await view.locator('.n7-toggle').innerText(),'다시 보기');
    h.mark('연구실 10초 연출 처음부터 끝까지 1배속 · 실제 '+wall.toFixed(2)+'초, 중간 위치 '+first+'·'+middle+'초');
    await h.shot('엔딩-10초끝');
    await p.locator('.n7-mark').filter({hasText:'건넨 순간'}).tap();
    assert.match(await p.locator('#n7-action').innerText(),/두 손으로 받아요/);
    await h.shot('엔딩-건넨순간');
    await p.locator('.n7-mark').filter({hasText:'내 사진'}).tap();
    assert.match(await p.locator('#n7-action').innerText(),/내 사진/);
    await p.getByRole('button',{name:'연구실로',exact:true}).tap();
    await p.locator('.n7-view').waitFor({state:'detached'});
    await p.getByRole('button',{name:'수첩에 남은 사진 보기',exact:true}).waitFor();
    h.mark('엔딩 연출을 닫고 연구실의 수첩 단추로 돌아옴');
  });
  assert.equal(photo.scene, way.scene);
  h.mark('시내산에서 찍은 사진(' + way.pick + ')을 최현 박사에게 건넴 · 수첩에 같은 사진');

  /* 끝난 뒤: 전반과 후반의 기록이 따로, 그대로 남아 있다. */
  await reopen('출애굽 원정 · 탐험 기록');
  assert.equal((await p.locator('#campaign-rewards').innerText()).trim(), '타임머신 부속 조각 10/10 · 도감 기록 10/10');
  assert.equal((await p.locator('#road-rewards').innerText()).trim(), '후반 원정 · 여정 기록 5/5');
  assert.equal(await p.locator('[data-road-leg]').count(), 5);
  await p.locator('#road-album').tap();
  assert.equal(await R.cropOf(p.locator('#road-photo')), chosen);
  const end = await road();
  assert.equal(end.count, 5); assert.equal(end.finished, true);
  assert.equal((await h.status()).count, 10);
  await h.shot('후반-완주');
  await fs.writeFile(path.join(out,'완주기록.json'),JSON.stringify(await p.evaluate(()=>({
    url:location.href,tier:OnyouCampaign.tier(),
    missions:OnyouCampaign.status(0).done,
    road:OnyouCampaign.roadStatus(0),
    current:document.querySelector('#road-end')?.innerText
  })),null,2));
  console.log('공개 완료 수첩',p.url(),'사진 일치',photo.scene,'후반',end.count,end.finished);
  return { far, desert, marah: marah.steps, photo, cuts };
}

// 녹화한 화면에서 세 장면을 잘라 한 편으로 잇는다. (VIDEO=1 일 때만. 편집은 자르기와 자막뿐이다.)
async function edit(browser, origin, cuts, viewport) {
  const { execFileSync } = require('node:child_process');
  const at = label => cuts.find(c => c.label === label), last = label => cuts.filter(c => c.label === label).pop();
  const scenes = [
    { name: '1 홍해 · 물벽 사이 갈림길에서 길 고르기', from: at('fork').at - 4, to: at('fork').at + 8, video: at('fork').video },
    { name: '2 광야 · 바위 그늘이 옮겨 오기를 기다리기', from: at('wait').at - 4.2, to: last('wait').at + 4.4, video: at('wait').video },
    { name: '3 연구실 · 시내산에서 고른 사진을 건네기', from: at('pick').at - .4, to: at('book').at + 4.5, video: at('pick').video }
  ];
  const page = await browser.newPage({ viewport: { width: viewport.width, height: 60 }, deviceScaleFactor: 1 });
  const parts = [];
  for (const [i, scene] of scenes.entries()) {
    await page.goto(origin + '/index.html');
    await page.evaluate(text => {
      document.body.replaceChildren();
      document.documentElement.style.background = document.body.style.background = 'transparent';
      const bar = document.createElement('div');
      bar.id = 'bar'; bar.textContent = text;
      bar.style.cssText = 'position:fixed;left:0;top:0;right:0;height:34px;line-height:34px;padding:0 12px;font:700 15px "Gowun Dodum",sans-serif;color:#fff;background:rgba(12,18,40,.82);white-space:nowrap;overflow:hidden';
      document.body.append(bar);
    }, scene.name);
    await page.evaluate(() => document.fonts.ready);
    const caption = path.join(out, 'video', 'caption-' + i + '.png');
    await page.locator('#bar').screenshot({ path: caption, omitBackground: true });
    const part = path.join(out, 'video', 'part-' + i + '.mp4');
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(Math.max(0, scene.from)), '-t', String(scene.to - Math.max(0, scene.from)),
      '-i', await scene.video.path(), '-i', caption, '-filter_complex', '[0:v]fps=25[v];[v][1:v]overlay=0:0', '-an',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '24', '-movflags', '+faststart', part]);
    parts.push(part);
  }
  await page.close();
  const list = path.join(out, 'video', 'parts.txt');
  await fs.writeFile(list, parts.map(file => "file '" + file + "'").join('\n') + '\n');
  const film = path.join(out, '후반원정_실제플레이.mp4');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', film]);
  return { film, scenes: scenes.map(scene => scene.name + ' ' + (scene.to - Math.max(0, scene.from)).toFixed(1) + '초') };
}

(async () => {
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({ args: process.env.PLAY_NO_GL === '1' ? ['--disable-webgl'] : ['--enable-unsafe-swiftshader'] });
  try {
    const origin = process.env.PLAY_ORIGIN;
    const only = process.env.CAMPAIGN_AGE;
    const filming = process.env.VIDEO === '1';
    // 완주는 세 나이 모두 휴대폰 세로 화면으로 한다. 태블릿의 후반은 구간 시험(road-sea·road-desert·road-return)이 본다.
    // (전반의 3D 장면은 그림 장치가 없는 시험 기계에서 태블릿 크기로 그리면 초당 13장쯤으로 느려, 박자·걷기 조작이 자주 어긋난다.)
    const SCREENS = { 1: { viewport: { width: 412, height: 915 }, device: '큰 휴대폰 412×915' } };
    const plans = first.PLANS.filter(plan => only === undefined ? !filming || plan.age === 0 : String(plan.age) === only)
      .map(plan => ({ ...plan, ...(SCREENS[plan.age] || {}), ...(filming ? { video: path.join(out, 'video') } : {}) }));
    const results = [];
    for (const plan of plans) {
      // 전반(열 재앙)의 걷기·박자 조작은 화면이 느린 기계에서 가끔 어긋난다. 전반에서 멈추면 새 게임으로 처음부터 다시 한다.
      // (저장을 이어 붙이지 않는다. 완주로 세는 것은 처음부터 끝까지 한 저장으로 간 시도뿐이다.) 후반에서 멈추면 다시 하지 않고 알린다.
      for (let attempt = 1; ; attempt++) {
        let road, reached = false;
        try {
          const result = await first.run(browser, origin, plan, async h => { reached = true; road = await secondHalf(h, plan); });
          results.push({ ...result, road, attempt });
          break;
        } catch (error) {
          if (reached || attempt >= 1) throw error;
          console.log(plan.name, '전반에서 멈춤 (' + attempt + '번째 시도) · ' + String(error.message).split('\n')[0].slice(0, 160) + ' · 새 게임으로 다시 시작');
        }
      }
    }
    for (const r of results) {
      console.log(r.plan.name, r.plan.device, '새 게임 → 열 재앙 10/10 → 홍해 → 광야 → 시내산 → 성막 → 연구실 사진 전달 ·', r.seconds + '초',
        '· 되짚음 ' + (r.road.far.back || 0) + ' m · 광야 ' + r.road.desert.turns + '걸음/물 ' + r.road.desert.water + ' · 사진 ' + r.road.photo.scene +
        ' · ' + r.attempt + '번째 시도');
    }
    if (filming) {
      const made = await edit(browser, origin, results[0].road.cuts, results[0].plan.viewport);
      console.log('실제 플레이 영상 · ' + made.film + ' · ' + made.scenes.join(' / '));
    }
    console.log('후반 원정 완주 · ' + results.length + '개 나이 · 한 저장으로 새 게임부터 연구실까지, 바다 한가운데·그늘 고른 직후·건네기 직전 닫았다 열기, 나이 바꿨다 돌아오기 · no errors');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
