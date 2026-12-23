// Export the recovered Nile game models, including their real field tools, under a common camera.
const fs = require('node:fs/promises'), path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname,'../..');
const out = process.argv[2];
if (!out) throw new Error('출력 폴더를 지정하세요.');
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser = await chromium.launch({args:['--enable-unsafe-swiftshader']});
  try {
    const p = await browser.newPage();
    await p.setContent('<canvas></canvas>');
    await p.addScriptTag({path:path.join(root,'web3d/vendor/three.min.js')});
    await p.evaluate(()=>{window.BO3D={models:{}};});
    await p.addScriptTag({path:path.join(root,'web3d/js/goshen-kids.js')});
    for(const id of ['choeon','hyu','onwoo']) {
      const pictures = await p.evaluate(id=>{
        const T=THREE, model=BO3D.models.goshenKid(id,true), scene=new T.Scene();
        const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
        renderer.setClearColor(0,0);scene.add(model.group);
        scene.add(new T.HemisphereLight(0xfff6e8,0xaf9c93,.72));
        const key=new T.DirectionalLight(0xffefd8,.82);key.position.set(-2,3,4);scene.add(key);
        const rim=new T.DirectionalLight(0xffcf86,.38);rim.position.set(2,2,-1);scene.add(rim);
        const {head,limbs,item}=model.parts;
        const arm=limbs[0].a, right=limbs[1].a;
        arm.upper.rotation.x=-.42; arm.lower.rotation.x=-.70; arm.upper.rotation.z=-.24;
        right.lower.rotation.x=-.28;item.visible=true;
        if(id!=='choeon'){item.rotation.x=1.24;item.rotation.z=-.24;}
        const heading=id==='onwoo'?-.17:.16;
        model.group.rotation.y=heading;scene.updateMatrixWorld(true);
        const eye=head.getWorldPosition(new T.Vector3());
        const bounds=new T.Box3().setFromObject(model.group);
        const total=bounds.max.y-bounds.min.y;
        function frame(w,h,span,y) {
          renderer.setSize(w,h);
          const half=span/2,camera=new T.OrthographicCamera(-half*w/h,half*w/h,half,-half,.1,12);
          camera.position.set(.03,y+.025,3);camera.lookAt(0,y,0);renderer.render(scene,camera);
          return renderer.domElement.toDataURL('image/png').split(',')[1];
        }
        const result={full:frame(450,780,total*1.12,(bounds.min.y+bounds.max.y)/2),
          avatar:frame(384,384,.56,eye.y-.075)};
        // First column at rest, then four phases of the real walking rig in each board direction.
        const tile=96,sheet=document.createElement('canvas');
        sheet.width=tile*5; sheet.height=tile*4;
        const ink=sheet.getContext('2d'),directions=[Math.PI/4,-Math.PI/4,-3*Math.PI/4,3*Math.PI/4];
        const span=total*1.18;
        const cam=new T.OrthographicCamera(-span/2,span/2,span/2,-span/2,.1,12);
        cam.position.set(0,total*.52+1.1,3);cam.lookAt(0,total*.52,0);
        renderer.setSize(tile,tile);
        for(const [row,yaw] of directions.entries()){
          const walker=BO3D.models.goshenKid(id,false);
          scene.remove(model.group);scene.add(walker.group);
          walker.group.rotation.y=yaw;
          for(let col=0;col<5;col++){
            if(col)for(let tick=0;tick<8;tick++)walker.update(1/60,2);
            renderer.render(scene,cam);
            ink.drawImage(renderer.domElement,col*tile,row*tile);
          }
          scene.remove(walker.group);
        }
        result.walk=sheet.toDataURL('image/png').split(',')[1];
        renderer.dispose();renderer.forceContextLoss();return result;
      },id);
      for (const [kind,bytes] of Object.entries(pictures))
        await fs.writeFile(path.join(out,id+'-'+kind+'.png'),Buffer.from(bytes,'base64'));
    }
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
