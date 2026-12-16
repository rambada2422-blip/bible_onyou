// node tools/test/goshen-journey.js · Three.js scene and journey logic, no browser/GPU.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const T=require('../../web3d/vendor/three.min.js');
class Node extends EventTarget {
  constructor(){super();this.hidden=false;this.style={};this.dataset={};this.classList={add(){},remove(){},toggle(){}};this.nodes={};this.children=[]}
  getBoundingClientRect(){return {width:360,height:400}} focus(){} setAttribute(){} after(){} remove(){} setPointerCapture(){}
  getAttribute(){return '방향'}
  querySelector(k){return this.nodes[k] ||= new Node()}
  querySelectorAll(){return ['n','w','s','e'].map(go=>Object.assign(new Node(),{dataset:{go}}))}
  replaceChildren(...a){this.children=a}
  insertBefore(c){this.children.unshift(c)}
  append(...a){this.children.push(...a)}
  showModal(){this.open=true} close(){this.open=false}
  click(){this.onclick()}
  getContext(){return new Proxy({},{get(){return ()=>({addColorStop(){}})}})}
}
const read=f=>fs.readFileSync(path.join(__dirname,'../../web/expedition/'+f+'.js'),'utf8');
const storage=new Map(),saveKey='onyou.exodus.road.v1';
function start(hash,width,webgl=true){
  const win=new EventTarget(),body=new Node(),doc=new Node(),by=k=>body.querySelector(k);
  let queue=[],clock=100,draws=0;
  Object.assign(doc,{body,createElement:()=>new Node(),getElementById:by});
  const env={window:win,document:doc,location:{hash},innerWidth:width,innerHeight:720,devicePixelRatio:1,
    addEventListener:win.addEventListener.bind(win),requestAnimationFrame:fn=>queue.push(fn),cancelAnimationFrame(){},
    matchMedia:()=>({matches:false}),localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
    Audio:class{pause(){}},Image:class{},assets:{},performance:{now:()=>clock},setInterval,clearInterval,structuredClone,AbortController};
  win.devicePixelRatio=1;win.THREE={...T,WebGLRenderer:class{
    constructor(){if(!webgl)throw Error('No GPU')}
    capabilities={isWebGL2:width!==320};setPixelRatio(){} setSize(){} dispose(){}
    render(scene,camera){
      assert(scene.isScene&&camera.isPerspectiveCamera);
      if(!draws++){scene.updateMatrixWorld();camera.updateMatrixWorld();assert(scene.children.length>20)}
    }
  }};
  vm.runInNewContext(['road-maps','road-art','goshen','road'].map(read).join('\n'),env);
  const step=()=>{clock+=40;const q=queue;queue=[];q.forEach(f=>f(clock))};
  function tour(n){
    const view=body.children.at(-1),get=k=>view.querySelector(k);
    // hidden markup is not parsed by the test DOM.
    get('.story').hidden=true;
    for(let i=0;i<n;i++){
      const act=get('.bottom .act');
      if(act.textContent==='목표로 걷기')act.click();
      for(let i=0;i<200 && act.textContent==='목표로 걷기';i++)step();
      assert.notEqual(act.textContent,'목표로 걷기');act.click();
      assert.equal(get('.story').hidden,false);
      if(n===4){
        const options=get('.story').children[0].children;
        const correct=[1,0,1,0][i];
        options[1-correct].click();assert(get('.story button').hidden);
        options[correct].click();assert(!get('.story button').hidden);
      }
      get('.story button').click();
    }
  }
  function dialog(text){
    function find(node){if(node.textContent===text)return node;for(const child of node.children){const v=find(child);if(v)return v}}
    const button=find(by('rd-dialog-body'));assert(button,text);button.click();
  }
  return {step,by,tour,dialog,draws:()=>draws,key:k=>win.dispatchEvent(Object.assign(new Event('keydown'),{key:k}))};
}
for(const width of [320,390,1024]){
  storage.clear();
  storage.set('onyou.crossing.v1','sentinel');
  const g=start('#goshen',width);
  assert(g.draws());g.tour(4);g.step();
  const act=g.by('rd-act');act.click();act.click();g.dialog('손으로 고르게 누르기');
  for(let i=0;i<3;i++)g.dialog('흙을 한 겹 누르기');
  for(const k of 'dsdwawdd')g.key(k);
  const state=()=>JSON.parse(storage.get(saveKey));
  assert.equal(state().s.delivered,true);assert.equal(state().s.steps,9);
  g.key('z');assert(!state().s.delivered);g.key('d');act.click();
  g.tour(2);g.dialog('관찰 렌즈');g.dialog('다음 현장으로');
  assert.equal(state().i,1);assert.equal(state().gear,'lens');
  const before=storage.get(saveKey);
  assert.equal(start('#goshen',width).draws(),0);
  assert.equal(storage.get(saveKey),before);
  assert.equal(storage.get('onyou.crossing.v1'),'sentinel');
  storage.clear();
  assert.equal(start('#road',width).draws(),0);
  const plain=start('#goshen',width,false);
  plain.by('rd-act').click();assert.equal(state().s.steps,1);
  assert.equal(start('#goshen',width).draws(),0);
  storage.set(saveKey,'broken');
  start('#road',width).by('rd-act').click();
  assert.equal(storage.get(saveKey),'broken');
  console.log('PASS',width);
}
