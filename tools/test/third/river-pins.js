// 보조 단위 시험. 과거 저장과 이상 입력 복원 및 지도 사진 형식 검사.
// 실제 브라우저의 촬영·지도·오답·재개는 field3d.js 여호수아 경로에서 별도로 확인한다.
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const BO3D = {};
let raw;
const hooks = {addEventListener(){}};
vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../../../web3d/js/game-save.js'),'utf8'),
  {BO3D, atob, document:hooks, window:hooks,localStorage:{getItem(){return raw;},setItem(k,v){raw=v;}}});
const G={C:{tiers:[{id:'t1'}]},DEX:[],PARTS:[1,2,3],JD:{clues:['bed','ark','people','leader','jericho'].map(id=>({id}))}};
BO3D.gameModules.save(G);
// 형식 확인만을 위한 JPEG 헤더 표본
const head=(w,h)=>'data:image/jpeg;base64,'+Buffer.from([255,216,255,224,0,2,255,192,0,8,8,0,h,0,w,0,255,217]).toString('base64');
const photo=head(220,220);
assert(G.mapPhoto(photo));
for(const invalid of [head(160,160),photo.slice(0,-4),photo+'A'.repeat(262145),'data:image/jpeg;base64,/9j/','',null,{},7]) assert(!G.mapPhoto(invalid));
const read = riverPins=>{
  raw=JSON.stringify({stage:'jordan',tier:'t1',ch:'choeon',parts:0,clues:{ark:photo,bed:photo,leader:''},riverPins});
  const s=G.readProgress();
  assert.equal(s.stage,'jordan');
  return Array.from(s.riverPins);
};
for(const pins of [undefined,null,false,'ark',{},[],['bad','leader',4],Array(6).fill('ark')])assert.deepEqual(read(pins),[]);
assert.deepEqual(read(['ark','ark','bed','leader','people']),['bed','ark']);
console.log('사진 지도 구형·빈·이상·초과 목록, 중복·기록 없는 사진, JPEG 크기·형식 보조 검사 통과');
