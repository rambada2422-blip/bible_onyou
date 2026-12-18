// Run on the integrated #7 build. The field and its actors are entered normally.
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {controls} = require('../크리스마스_최종품질검증_GPT/verify.cjs');
const [origin, out] = process.argv.slice(2);
const ids = ['choeon','hyu','onwoo'];

function observeActors() {
  Object.defineProperty(window, 'GoshenWorld', {configurable:true, set(api) {
    const create = api.create;
    api.create = function(...args) {
      const models = window.BO3D.models;
      const kid = models.kid;
      window.fieldActors = {};
      models.kid = function(id, ...options) {
        const result = kid.call(this,id,...options);
        const entry = {group:result.group, speed:0};
        fieldActors[id] = entry;
        const update = result.update;
        result.update = function(dt, speed, ...rest) {
          entry.speed = speed;
          return update.call(this, dt, speed, ...rest);
        };
        return result;
      };
      try { return create.apply(this,args); }
      finally { models.kid = kid; }
    };
    Object.defineProperty(window, 'GoshenWorld', {value:api, configurable:true});
  }});
}

// Copy the pose of the actual on-screen actor. Only the inspection camera and
// background change. Keep the live mesh, scene, lights, input and save intact.
function inspectPose({id, kind, yaw}) {
  const {group,speed} = fieldActors[id];
  const T = THREE;
  const actor = group.clone(true);
  actor.position.set(0,0,0);
  actor.rotation.y = 0;
  const studio = new T.Scene();
  studio.background = new T.Color('#f0e4d3');
  studio.add(actor);
  group.parent.children.filter(node => node.isLight).forEach(light => studio.add(light.clone()));
  studio.updateMatrixWorld(true);
  const bounds = new T.Box3().setFromObject(actor);
  const height = bounds.max.y-bounds.min.y;
  const face = kind === 'face';
  // The authored head mesh, including the expression texture, identifies the
  // connected #7 actor and gives a consistent face scale across different ages.
  let faceMesh;
  actor.traverse(mesh => {
    if (mesh.isMesh && mesh.material?.name?.startsWith('trio-face-'+id+'-')) faceMesh = mesh;
  });
  if (!faceMesh) throw Error(id+' 공식 3D 얼굴 재질이 실제 마을 모델에 없습니다.');
  const features = new T.Box3().setFromObject(faceMesh);
  const headHeight = features.max.y-features.min.y;
  const span = face ? headHeight*1.60 : height*1.14;
  const point = face ? features.getCenter(new T.Vector3()) : bounds.getCenter(new T.Vector3());
  const cam = new T.OrthographicCamera(-span/2,span/2,span/2,-span/2,.01,24);
  cam.position.copy(point).add(new T.Vector3(4*Math.sin(yaw),.035,4*Math.cos(yaw)));
  cam.lookAt(point);
  // A single inspection renderer per iframe avoids consuming active WebGL contexts.
  const renderer = window.portraitCameraRenderer ||= new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
  renderer.setSize(384,384,false);
  if (T.sRGBEncoding) renderer.outputEncoding = T.sRGBEncoding;
  renderer.render(studio,cam);
  return {png:renderer.domElement.toDataURL('image/png').split(',')[1], name:group.name,
    design:group.userData.design, material:faceMesh.material.name, speed, height, headHeight, worldPosition:group.position.toArray()};
}

async function run() {
  await fs.mkdir(out,{recursive:true});
  const browser = await chromium.launch({args:['--enable-unsafe-swiftshader']});
  try {
    const summary = [];
    for (const [i,id] of ids.entries()) {
      const context = await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
      try {
        await context.addInitScript(observeActors);
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        await page.goto(origin+'/index.html');
        await page.locator('#title-main').tap();
        await page.locator('.tier').first().tap();
        await page.locator('.char').nth(i).tap();
        await page.getByRole('button',{name:'출발 준비 완료',exact:true}).tap();
        await page.locator('#hub-goshen').tap();
        const frame = await (await page.locator('#village-frame').elementHandle()).contentFrame();
        await frame.waitForFunction(ids => ids.every(id => window.fieldActors?.[id]?.group.parent?.isScene),ids);
        await frame.locator('#gs-me[data-friend="'+id+'"]').waitFor();
        async function grab(kind, angle, label) {
          const result = await frame.evaluate(inspectPose,{id,kind,yaw:angle});
          const {png,...details} = result;
          await fs.writeFile(path.join(out,id+'-'+label+'.png'),Buffer.from(png,'base64'));
          return details;
        }
        const front = await grab('face',0,'front');
        await grab('face',Math.PI/4,'angled');
        await grab('body',0,'body');
        await page.screenshot({path:path.join(out,id+'-field.jpg'),quality:90});
        const stick = await controls(page,frame);
        await stick.steer(-1,0);
        await frame.waitForFunction(id => window.fieldActors[id].speed>.25,id);
        const walking = await grab('body',Math.PI/5,'step');
        await page.screenshot({path:path.join(out,id+'-moving.jpg'),quality:90});
        await stick.release();
        assert(walking.speed>0);
        assert.deepEqual(errors,[]);
        summary.push({id,front,walking});
      } finally { await context.close(); }
    }
    await fs.writeFile(path.join(out,'field.json'),JSON.stringify(summary,null,2));
    console.log('실제 3D 마을의 세 동행과 조이스틱 이동 자세 수집 · no errors');
  } finally { await browser.close(); }
}
module.exports = {observeActors};
if (require.main === module) run().catch(err => { console.error(err); process.exitCode=1; });
