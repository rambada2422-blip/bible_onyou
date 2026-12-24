// 크리스마스 최종판 고침 104 (12-19) · 갤럭시 '삼성 인터넷'의 다크 모드나 안드로이드 크롬의 '웹사이트 어둡게'처럼
// 브라우저가 밝은 웹 화면을 제 마음대로 어둡게 뒤집는 기능 (강제 다크 모드)이 켜져 있으면, 출애굽기 시간표 (탐험 지도)의
// 모래색 바탕 위쪽이 짙은 갈색으로 바뀌고 피라미드는 밝게 남아 화면이 깨진 것처럼 보였다. 시작 화면·나이 고르기·원정 첫 화면도 어두워졌다.
// 고침: 밝게 그린 문서의 뿌리 선언을 'color-scheme: light'에서 'color-scheme: only light'로 (밝게만 그렸으니 뒤집지 말라는 뜻).
// 이 PC의 크로미움에 강제 다크 모드를 켜고 (--blink-settings=forceDarkModeEnabled=true, 어두운 휴대폰 설정 흉내),
// 같은 화면을 보통 모드와 사진으로 견준다. 고치기 전에는 시간표가 크게 달랐고, 고친 뒤에는 같아야 한다.
// ① 본편 (preview.html) 시작 화면 · 나이 고르기 · 시간표 ② 원정 (expedition.html) 첫 화면 ③ 고센 수첩 (goshen.html) 첫 화면 ④ 나일강 물길 (nile.html) 첫 화면
// ⑤ 글로: 원본 스타일의 밝은 뿌리 선언이 모두 'only light'이고, 묶은 밝은 문서 다섯 (3D 미리보기 포함)도 그렇다.
//    어둡게 그린 두 문서 (작업장 바깥·나일 부두)는 뿌리가 'dark' 그대로다 (어두운 쪽을 지원한다고 밝힌 문서는 브라우저가 뒤집지 않는다).
// ⚠️ 삼성 인터넷이 이 선언을 따르는지는 이 PC에서 확인할 수 없다 (크로미움에서만 확인). 휴대폰 확인표에 칸을 두었다.
// node tools/build.js && node tools/build3d.js && node tools/test/full/force-dark.js [사진 폴더]
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { gameOrigin, proxy } = require('../game-server');

const root = path.resolve(__dirname, '../../..');
const out = path.resolve(process.argv[2] || path.join(root, 'dist/check/force-dark'));
const DARK = ['--blink-settings=forceDarkModeEnabled=true'];
const VIEW = { width: 390, height: 844 };

// 화면 사진 둘의 차이: 화소마다 세 색의 차이 평균 (0~255)과, 색이 크게 바뀐 화소의 몫.
async function difference(page, a, b) {
  return page.evaluate(async ([a, b]) => {
    const load = async src => { const image = new Image(); image.src = 'data:image/png;base64,' + src; await image.decode(); return image; };
    const [x, y] = await Promise.all([load(a), load(b)]);
    if (x.naturalWidth !== y.naturalWidth || x.naturalHeight !== y.naturalHeight) return { mean: 255, changed: 1 };
    const w = x.naturalWidth, h = x.naturalHeight;
    const pixels = image => {
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      context.drawImage(image, 0, 0);
      return context.getImageData(0, 0, w, h).data;
    };
    const p = pixels(x), q = pixels(y);
    let sum = 0, changed = 0;
    for (let i = 0; i < p.length; i += 4) {
      const d = Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]);
      sum += d / 3;
      if (d > 96) changed++;
    }
    return { mean: sum / (w * h), changed: changed / (w * h) };
  }, [a.toString('base64'), b.toString('base64')]);
}

// 한 가지 모드 (보통·강제 다크)로 여섯 화면을 찍는다. 두 모드는 같은 새 기록, 같은 순서로 지난다.
async function shots(mode) {
  const browser = await chromium.launch({ proxy, args: mode === 'dark' ? DARK : [] });
  const origin = await gameOrigin(browser);
  const context = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
    colorScheme: mode === 'dark' ? 'dark' : 'light', reducedMotion: 'reduce' });
  // 원정은 한 파일로 묶은 판을 연다 (게임 서버의 /expedition.html은 원본이다).
  await context.route('**/expedition.html', route => route.continue({ url: origin + '/dist/expedition.html' })); // 파일이 커서 가로채 보내면(fulfill) 브라우저 도구의 한도 100MiB를 넘는다
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(mode + ' pageerror: ' + error.message));
  const result = {};
  const shoot = async name => {
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(700);
    const buffer = await page.screenshot({ animations: 'disabled', caret: 'hide' });
    fs.writeFileSync(path.join(out, mode + '-' + name + '.png'), buffer);
    result[name] = buffer;
  };
  const button = name => page.getByRole('button', { name, exact: true }).first();
  try {
    // ① 본편: 시작 화면 → 나이 고르기 → 시간표 (탐험 지도).
    await page.goto(origin + '/preview.html');
    await button('탐험 시작').waitFor({ timeout: 30000 });
    await shoot('1-title');
    await button('탐험 시작').click();
    await page.locator('.tier').first().waitFor();
    await shoot('2-age');
    await page.locator('.tier').first().click();
    await button('출발 준비 완료').click();
    await page.locator('.hub .node.play').first().waitFor();
    await shoot('3-timeline');
    // ② 원정 첫 화면.
    await page.goto(origin + '/expedition.html');
    await page.waitForLoadState('load');
    await shoot('4-expedition');
    // ③ 고센 수첩 첫 화면.
    await page.goto(origin + '/goshen.html');
    await page.waitForLoadState('load');
    await shoot('5-goshen');
    // ④ 나일강 물길 첫 화면.
    await page.goto(origin + '/nile.html');
    await page.waitForLoadState('load');
    await shoot('6-nile');
    assert.deepEqual(errors, [], '화면 오류');
    return { result, page, browser };
  } catch (error) {
    await browser.close();
    throw error;
  }
}

function rootSchemes(text) {
  // ':root'나 'html' 규칙 안의 color-scheme 값들을 규칙마다 모은다.
  const blocks = [];
  for (const match of text.matchAll(/(^|[}\s;])((?::root|html)\s*)\{([^}]*)\}/g)) {
    const values = [...match[3].matchAll(/color-scheme\s*:\s*([^;}]+)/g)].map(m => m[1].trim().replace(/\s+/g, ' '));
    if (values.length) blocks.push(values);
  }
  return blocks;
}
function files(dir, pattern) {
  const list = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) { if (entry.name !== 'vendor') list.push(...files(file, pattern)); }
    else if (pattern.test(entry.name)) list.push(file);
  }
  return list;
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  // 글 읽기와 사진 견주기를 둘 다 하고, 어긋난 것을 끝에 모아 알린다 (고치기 전 판에서 둘 다 걸리는지 보려고).
  const problems = [];
  const check = (ok, message) => { if (!ok) problems.push(message); };
  let normal, dark;
  try {
    // ⑤ 글로 본다.
    const light = [], darkRoots = [];
    for (const file of [...files(path.join(root, 'web'), /\.css$/), ...files(path.join(root, 'web3d'), /\.css$/)]) {
      for (const values of rootSchemes(fs.readFileSync(file, 'utf8'))) {
        const last = values[values.length - 1];
        const name = path.relative(root, file);
        if (/\bdark\b/.test(last)) darkRoots.push(name);
        else light.push(name + ' · ' + values.join(' → '));
      }
    }
    const wrong = light.filter(line => !/(→|·) only light$/.test(line));
    check(wrong.length === 0, "밝게 그린 뿌리 선언의 마지막 값이 'only light'가 아니다: " + wrong.join(', '));
    check(light.length >= 3, `밝은 뿌리 선언 ${light.length}곳 (본편·고센·원정 셋 이상이어야 글 읽기가 제대로 된 것)`);
    check(darkRoots.some(name => name.endsWith('kiln-lookout.css')) && darkRoots.some(name => name.endsWith('quay.css')),
      "어둡게 그린 작업장 바깥·나일 부두의 뿌리 선언은 'dark' 그대로여야 한다");
    console.log(`원본 스타일 · 밝은 뿌리 선언 ${light.length}곳 (${light.join(' / ')}) · 어두운 뿌리 ${darkRoots.length}곳 (${darkRoots.join(', ')})`);
    for (const name of ['preview.html', 'goshen.html', 'expedition.html', 'nile.html', 'preview3d.html']) {
      const file = path.join(root, 'dist', name);
      assert(fs.existsSync(file), `dist/${name}이 없다 (먼저 node tools/build.js와 node tools/build3d.js)`);
      check(/color-scheme\s*:\s*only\s+light/.test(fs.readFileSync(file, 'utf8')), `dist/${name}에 'color-scheme: only light'가 없다`);
    }
    for (const name of ['kiln-lookout.html', 'river-quay.html']) {
      check(/color-scheme\s*:\s*dark/.test(fs.readFileSync(path.join(root, 'dist', name), 'utf8')), `dist/${name}의 어두운 뿌리 선언이 사라졌다`);
    }

    // ①~④ 사진으로 견준다.
    normal = await shots('normal');
    dark = await shots('dark');
    const lines = [];
    for (const name of Object.keys(normal.result)) {
      const { mean, changed } = await difference(normal.page, normal.result[name], dark.result[name]);
      const line = `${name} 평균 차이 ${mean.toFixed(2)} · 크게 바뀐 화소 ${(changed * 100).toFixed(2)}%`;
      lines.push(line);
      check(mean <= 1.5 && changed <= 0.01, '강제 다크 모드에서 화면이 바뀌었다 · ' + line + ' (사진: ' + out + ')');
    }
    console.log('강제 다크 모드와 보통 모드의 사진 차이 · ' + lines.join(' / '));
    assert.deepEqual(problems, [], '어긋난 곳');
    console.log("밝게 그린 문서는 모두 'only light', 강제 다크 모드에서도 밝은 화면 그대로 · no errors");
  } catch (error) {
    console.error('강제 다크 모드 시험 실패 · ' + error.message);
    process.exitCode = 1;
  } finally {
    if (normal) await normal.browser.close();
    if (dark) await dark.browser.close();
  }
})();
