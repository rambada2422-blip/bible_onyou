/* 휴대폰 링크 한 개로 현장과 승인 풀이 음성을 함께 연다. */
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const { withTrio } = require('./trio-pack');
const source = path.join(root, 'web/goshen');
const read = file => fs.readFileSync(path.resolve(source, file), 'utf8');
const script = code => '<script>\n' + code.replace(/<\/script/gi, '<\\/script') + '\n</script>';
function pack(environment) {
  const html = read('index.html')
    .replace(/<link\b[^>]*\bhref=["'](?:\.\/)?style\.css["'][^>]*>/i, () => '<style>' + read('style.css') + '</style>')
    .replace(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*><\/script>/gi, (_, file) => script(withTrio(file, read(file))))
    .replace('</head>', () => environment + '</head>');
  if (!html.includes('window.GoshenPacked') || /<(script|link)\b[^>]+(?:src|href)=["'](?:\.\/)?(?:world\.js|style\.css)["']/.test(html)) {
    throw new Error('고센 묶음에 외부 코드 참조가 남았습니다.');
  }
  return html;
}
// 원정 지도(dist/expedition.html)의 마을 창에 넣는 사본 (최종판 P5). 마을은 사진·낭독 파일을 쓰지 않으므로 넣지 않는다.
// 마을 안내 상자의 고른 친구 초상 (GPT 최종 품질 검증 P2-1). 2D 처음 화면과 같은 그림. 두 묶음 모두 넣는다:
// 원정 지도를 #road-goshen으로 바로 열면 마을 창이 묶음 사본보다 먼저 옆의 goshen.html을 연다.
function friendFaces() {
  const faces = {};
  const characters = require('./character-art');
  for (const id of characters.ids) faces[id] = 'data:image/svg+xml;base64,' + Buffer.from(characters.picture(id,'avatar')).toString('base64');
  return 'window.GoshenFriendFaces = ' + JSON.stringify(faces) + ';';
}
function villageCopy() {
  return pack(script(["window.GoshenPacked = true;", "window.GoshenOpen = 'village';", friendFaces()].join('\n')));
}
function buildGoshen() {
  const audio = fs.readFileSync(path.join(root, 'web/assets/audio/palace/04-02.mp3')).toString('base64');
  const riverReading = fs.readFileSync(path.join(root, 'web/assets/audio/palace/01-06.mp3')).toString('base64');
  const photo = fs.readFileSync(path.join(root, 'web/assets/bg/plague-goshen.jpg')).toString('base64');
  const album = {};
  for (const key of ['egypt', 'goshen']) album[key] = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(root, 'web/assets/goshen-album', key + '.jpg')).toString('base64');
  const riverPit = fs.readFileSync(path.join(root, 'web/assets/plague-details/river-pit.png')).toString('base64');
  // WebGL이 없는 기기의 강기슭 그림 현장 (최종판 P0)이 쓰는 강물 그림.
  const riverWater = fs.readFileSync(path.join(root, 'web/assets/bg/plague-water.jpg')).toString('base64');
  const mapFriends = {};
  for (const id of require('./character-art').ids) {
    const file = path.join(root, 'web/assets/char/nile-1213', id+'-full.webp');
    mapFriends[id] = 'data:image/webp;base64,' + fs.readFileSync(file).toString('base64');
  }
  const environment = script([
    `window.RiverPitDetail = 'data:image/png;base64,${riverPit}';`,
    `window.RiverWaterPhoto = 'data:image/jpeg;base64,${riverWater}';`,
    `window.RiverClips = {reading:'data:audio/mpeg;base64,${riverReading}'};`,
    `window.GoshenLegacyImage = 'data:image/jpeg;base64,${photo}';`,
    `window.GoshenAlbumImages = ${JSON.stringify(album)};`,
    `window.GoshenMapFriends = ${JSON.stringify(mapFriends)};`,
    'window.GoshenPacked = true;',
    `window.GoshenYoungAudio = 'data:audio/mpeg;base64,${audio}';`,
    friendFaces()
  ].join('\n'));
  const html = pack(environment);
  const dist = path.join(root, 'dist');
  fs.mkdirSync(dist, {recursive:true});
  fs.writeFileSync(path.join(dist, 'goshen.html'), html);
}
buildGoshen.villageCopy = villageCopy;
buildGoshen.friendFaces = friendFaces;
module.exports = buildGoshen;
if (require.main === module) buildGoshen();
