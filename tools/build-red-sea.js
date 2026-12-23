/* 홍해 한 구간(web/red-sea)을 한 파일로 묶는다.
 *   dist/red-sea.html       본편 옆에 두는 판. 처음 화면·이야기 이어 가기로 돌아간다.
 *   dist/red-sea-alone.html 이 파일 하나만 보내도 열리는 판. 돌아갈 화면이 없으므로 그 단추만 감춘다.
 */
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const source = path.join(root, 'web/red-sea');
const read = file => fs.readFileSync(path.resolve(source, file), 'utf8');
const data = (mime, file) => 'data:' + mime + ';base64,' + fs.readFileSync(path.join(root, file)).toString('base64');
const script = code => '<script>\n' + code.trim().replace(/<\/script/gi, '<\\/script') + '\n</script>';
function pack(alone) {
  const faces = {};
  for (const id of require('./character-art').ids) faces[id] = data('image/webp', 'web/assets/char/nile-1213/' + id + '-avatar.webp');
  const css = read('style.css').replace(/url\("\.\.\/assets\/fonts\/([\w-]+\.woff2)"\)/g, (_, name) => 'url("' + data('font/woff2', 'web/assets/fonts/' + name) + '")');
  const env = script([
    'window.RedSeaPacked = true;', alone ? 'window.RedSeaAlone = true;' : '',
    'window.RedSeaFaces = ' + JSON.stringify(faces) + ';',
    'window.RedSeaMusic = "' + data('audio/mpeg', 'web/assets/audio/score/red-sea-passage.mp3') + '";'
  ].filter(Boolean).join('\n'));
  const html = read('index.html')
    .replace(/<link\b[^>]*\bhref="\.\/style\.css"[^>]*>/, () => '<style>\n/*\n' + fs.readFileSync(path.join(root, 'web/assets/fonts/OFL.txt'), 'utf8') + '\n*/\n' + css + '</style>')
    .replace(/<script src="([^"]+)"><\/script>/g, (_, file) => script(read(file)))
    .replace('</head>', () => env + '\n</head>');
  if (/<script[^>]+src=|<link[^>]+stylesheet|url\("\.\.\//.test(html.replace(/<script>[\s\S]*?<\/script>/g, ''))) throw Error('홍해 묶음에 바깥 파일 참조가 남았습니다.');
  return html;
}
function buildRedSea() {
  const dist = path.join(root, 'dist');
  fs.mkdirSync(dist, { recursive: true });
  fs.writeFileSync(path.join(dist, 'red-sea.html'), pack(false));
  fs.writeFileSync(path.join(dist, 'red-sea-alone.html'), pack(true));
}
module.exports = buildRedSea;
if (require.main === module) buildRedSea();
