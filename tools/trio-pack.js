/* 세 친구의 새 모델을 한 파일 묶음에 넣는다. 묶음 도구들이 함께 쓴다.
 * trio-swap.js를 끼워 넣는 자리 바로 앞에 window.OnyouCast(이름 -> data: 주소)를 적는다.
 * tools/build-site.js는 이 data: 주소를 media/*.glb 파일 하나로 빼내고 주소만 남긴다.
 */
const fs = require('node:fs'), path = require('node:path');
const assets = path.resolve(__dirname, '../web3d/assets');
const glb = file => 'data:model/gltf-binary;base64,' + fs.readFileSync(path.join(assets, file + '.glb')).toString('base64');
const trio = () => Object.fromEntries(['choeon', 'hyu', 'onwoo'].map(id => [id, glb('trio/' + id)]));
// 끼워 넣을 코드. trio-swap.js가 아니면 그대로 돌려준다.
const withTrio = (file, code) => /(^|\/)trio-swap\.js$/.test(file) ? 'window.OnyouCast = Object.assign(window.OnyouCast || {}, ' + JSON.stringify(trio()) + ');\n' + code : code;
module.exports = { glb, trio, withTrio };
