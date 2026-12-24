/* 세 친구의 새 모델을 한 파일 묶음에 넣는다. 묶음 도구들이 함께 쓴다.
 * trio-swap.js를 끼워 넣는 자리 바로 앞에 window.OnyouCast(이름 -> data: 주소)를 적는다.
 * tools/build-site.js는 이 data: 주소를 media/*.glb 파일 하나로 빼내고 주소만 남긴다.
 */
const fs = require('node:fs'), path = require('node:path');
const assets = path.resolve(__dirname, '../web3d/assets');
const glb = file => 'data:model/gltf-binary;base64,' + fs.readFileSync(path.join(assets, file + '.glb')).toString('base64');
const trio = () => Object.fromEntries(['choeon', 'hyu', 'onwoo'].map(id => [id, glb('trio/' + id)]));
// 끼워 넣을 코드. trio-swap.js가 아니면 그대로 돌려준다.
const own = 'window.OnyouCast = Object.assign(window.OnyouCast || {}, ';
const withTrio = (file, code) => /(^|\/)trio-swap\.js$/.test(file) ? own + JSON.stringify(trio()) + ');\n' + code : code;
/* 원정 한 파일에는 부두와 고센이 창으로 함께 들어 있다. 모델은 바깥 문서에 한 벌만 두고(shelf) 두 창이 빌려 읽는다(borrow). */
const shelf = () => '<script type="application/json" id="packed-trio">' + JSON.stringify(trio()) + '</script>';
function borrow(html) {
  const mine = own + JSON.stringify(trio()) + ');', parts = html.split(mine);
  if (parts.length !== 2) throw Error('창에 든 세 친구 모델은 한 벌이어야 합니다: ' + (parts.length - 1));
  return parts.join("window.OnyouCast = JSON.parse(window.parent.document.getElementById('packed-trio').textContent);");
}
module.exports = { glb, trio, withTrio, shelf, borrow };
