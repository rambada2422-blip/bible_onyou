/* 휴대폰 링크 한 개로 현장과 승인 풀이 음성을 함께 연다. */
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const source = path.join(root, 'web/goshen');
const read = file => fs.readFileSync(path.resolve(source, file), 'utf8');
const script = code => '<script>\n' + code.replace(/<\/script/gi, '<\\/script') + '\n</script>';
function buildGoshen() {
  const audio = fs.readFileSync(path.join(root, 'web/assets/audio/palace/04-02.mp3')).toString('base64');
  const riverReading = fs.readFileSync(path.join(root, 'web/assets/audio/palace/01-06.mp3')).toString('base64');
  const frogReading = fs.readFileSync(path.join(root, 'web/assets/audio/palace/02-02.mp3')).toString('base64');
  const frogYard = fs.readFileSync(path.join(root,'web/assets/palace-watch/frog-yard.jpg')).toString('base64');
  const photo = fs.readFileSync(path.join(root, 'web/assets/bg/plague-goshen.jpg')).toString('base64');
  const dustClips={};
  for(const name of ['shepherd','magicians','dust-king']){
    dustClips[name]='data:image/jpeg;base64,'+fs.readFileSync(path.join(root,'web/assets/palace-watch',name+'.jpg')).toString('base64');
  }
  dustClips.reading='data:audio/mpeg;base64,'+fs.readFileSync(path.join(root,'web/assets/audio/palace/03-01.mp3')).toString('base64');
  const cattleClips={};
  for(const name of ['cattle-before','cattle-king']){
    cattleClips[name]='data:image/jpeg;base64,'+fs.readFileSync(path.join(root,'web/assets/palace-watch',name+'.jpg')).toString('base64');
  }
  cattleClips.reading='data:audio/mpeg;base64,'+fs.readFileSync(path.join(root,'web/assets/audio/palace/05-02.mp3')).toString('base64');
  const environment = script([
    'window.CattleClips = '+JSON.stringify(cattleClips)+';',
    'window.DustClips = '+JSON.stringify(dustClips)+';',
    `window.FrogClips = {yard:'data:image/jpeg;base64,${frogYard}',reading:'data:audio/mpeg;base64,${frogReading}'};`,
    `window.RiverClips = {reading:'data:audio/mpeg;base64,${riverReading}'};`,
    `window.GoshenLegacyImage = 'data:image/jpeg;base64,${photo}';`,
    'window.GoshenPacked = true;',
    `window.GoshenYoungAudio = 'data:audio/mpeg;base64,${audio}';`
  ].join('\n'));
  const html = read('index.html')
    .replace(/<link\b[^>]*\bhref=["'](?:\.\/)?style\.css["'][^>]*>/i, () => '<style>' + read('style.css') + '</style>')
    .replace(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*><\/script>/gi, (_, file) => script(read(file)))
    .replace('</head>', () => environment + '</head>');
  if (!html.includes('window.GoshenPacked') || /<(script|link)\b[^>]+(?:src|href)=["'](?:\.\/)?(?:world\.js|style\.css)["']/.test(html)) {
    throw new Error('고센 묶음에 외부 코드 참조가 남았습니다.');
  }
  const dist = path.join(root, 'dist');
  fs.mkdirSync(dist, {recursive:true});
  fs.writeFileSync(path.join(dist, 'goshen.html'), html);
}
module.exports = buildGoshen;
if (require.main === module) buildGoshen();
