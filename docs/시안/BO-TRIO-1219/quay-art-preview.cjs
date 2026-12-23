// Render the approved 2D art in a local browser mock-up for #7. It does not edit the game or the ZIP.
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');

async function previewQuay(page, origin) {
  if (!['127.0.0.1','localhost'].includes(new URL(origin).hostname)) throw Error('로컬 검수 전용');
  const sources = [];
  for (const id of ['hyu','choeon','onwoo']) {
    const row = {};
    for (const kind of ['avatar','full']) {
      const data = await fs.readFile(path.join(__dirname,'../../../web/assets/char/nile-1213',id+'-'+kind+'.webp'));
      row[kind] = 'media/'+crypto.createHash('sha256').update(data).digest('hex').slice(0,24)+'.webp';
    }
    sources.push(row);
  }

  // Keep hit boxes, the guard, residents, labels and the game's action callbacks.
  // Use the full figures on the map and the original face crops in the picker.
  const source = `
    const prototypeFiles = ${JSON.stringify(sources)};
    const images = prototypeFiles.map(row=>Object.fromEntries(Object.entries(row).map(([kind,src])=>{
      const image=new Image(); image.src=src; return [kind,image];
    })));
    function approvedActor(g,x,y,i,h,gesture) {
      const originalHeights = [690,640,727];
      const factor = h/originalHeights[i];
      const low = gesture==='low' ? .80 : 1;
      const step = gesture==='stride' ? -.035 : gesture==='other' ? .035 : 0;
      const image=images[i].full;
      if (!image.complete || !image.naturalWidth) return;
      g.save(); g.translate(x,y); g.rotate(step);
      g.drawImage(image,-225*factor,-750*factor*low,450*factor,780*factor*low);
      if(gesture==='wave' || gesture==='nose'){
        g.strokeStyle = gesture==='wave' ? '#ffe59b' : '#ab7757';
        g.lineWidth=Math.max(1,h*.035); g.lineCap='round';
        for(let n=0;n<2;n++){
          g.beginPath(); g.arc(h*.16,-h*.76,h*(.09+n*.055),-.95,.15); g.stroke();
        }
      }
      g.restore();
    }
    function approvedFace(canvas,i) {
      const image=images[i].avatar;
      function paint(){
        const g=canvas.getContext('2d'), size=Math.min(canvas.width,canvas.height);
        g.clearRect(0,0,canvas.width,canvas.height); g.save();
        g.beginPath(); g.arc(canvas.width/2,canvas.height/2,size/2,0,Math.PI*2); g.clip();
        g.drawImage(image,(canvas.width-size)/2,(canvas.height-size)/2,size,size); g.restore();
      }
      if(image.complete && image.naturalWidth) paint();
      else image.addEventListener('load',paint,{once:true});
    }
  `;
  function change(html,match,replacement) {
    if(html.split(match).length!==2) throw Error('시제품과 현재 부두 코드의 검사 지점이 다릅니다.');
    return html.replace(match,()=>replacement);
  }
  const target=new URL(origin+'/river-quay.html');
  await page.route(url=>url.origin===target.origin && url.pathname===target.pathname,async route=>{
    const res=await route.fetch();
    let html=await res.text();
    html=change(html,'  function actor(g,x,y,i,h,gesture){',source+'\n  function actor(g,x,y,i,h,gesture){');
    html=change(html,'    stamp(g,child(i,gesture),x,y,h);','    if(i<3) approvedActor(g,x,y,i,h,gesture); else stamp(g,child(i,gesture),x,y,h);');
    html=change(html,"actor(g,67,132,i,116,'wave');","approvedFace(portrait,i);");
    await route.fulfill({response:res,body:html});
  });
}
module.exports={previewQuay};
