'use strict';
// 겉 SVG 로드 성공과 실제 그림 출력은 다를 수 있다. 읽기 전용 색상 분포 및 화면상 중첩 참조를 확인한다.
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const [url,out]=process.argv.slice(2);
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
  try{
    const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url().slice(0,128));});
    const tap=label=>p.getByRole('button',{name:label,exact:true}).tap();
    await p.goto(url);
    const sample=async sel=>p.evaluate(async sel=>{
      const canvas=document.createElement('canvas');canvas.width=96;canvas.height=96;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      const records=[];
      async function check(img,name){
        let sections=0,colors=0,opaque=0,nested=false;
        if(img.src.startsWith('data:image/svg+xml')){
          const decoded=decodeURIComponent(img.src.slice(img.src.indexOf(',')+1));
          nested=/<image\b[^>]*(?:href|src)="(?!data:|#)/.test(decoded);
        }
        await img.decode();
        ctx.clearRect(0,0,96,96);ctx.drawImage(img,0,0,96,96);
        const data=ctx.getImageData(0,0,96,96).data,shades=new Set();
        for(let y=0;y<96;y+=24)for(let x=0;x<96;x+=24){
          let ink=false;
          for(let row=y;row<y+24;row++)for(let col=x;col<x+24;col++){
            const k=(96*row+col)*4;
            if(data[k+3]>48){ink=true;opaque++;shades.add((data[k]>>3)*1024+(data[k+1]>>3)*32+(data[k+2]>>3));}
          }
          if(ink)sections++;
        }
        colors=shades.size;
        records.push({name,sections,colors,opaque,nested,width:img.naturalWidth,height:img.naturalHeight,
          pass:!nested&&colors>5&&opaque>50});
      }
      if(sel===null){
        // 화면 경로와 별도의 그림 도우미 시험. 진행값에는 손대지 않는다.
        for(const key of Object.keys(BO.art))await check(BO.app2d.pic(key,'',''),key);
      }else{
        for(const [index,node] of [...document.querySelectorAll(sel)].entries()){
          if(node.tagName==='IMG')await check(node,sel+' '+index);
          else if(node.localName==='image'){
            const r=node.getBoundingClientRect(),s=node.ownerSVGElement.getBoundingClientRect();
            const img=new Image();img.src=node.href.baseVal;await check(img,sel+' '+index);
            const last=records.at(-1);
            last.inFrame=Math.min(r.right,s.right)>Math.max(r.left,s.left)&&Math.min(r.bottom,s.bottom)>Math.max(r.top,s.top);
            last.pass=last.pass&&last.inFrame;
          }
        }
      }
      return records;
    },sel);
    const base=await sample(null);
    console.log('기본 그림',base.length,'문제',base.filter(x=>!x.pass).map(x=>x.name));
    await tap('탐험 시작');await p.locator('.tier').nth(1).tap();await tap('출발 준비 완료');
    await tap('목적지 다시 고르기');await tap('여호수아');await p.locator('.by-album-open').tap();
    const cards=await sample('.by-slide img,.by-slide svg image');
    await p.screenshot({path:path.join(out,'메모.jpg'),quality:94});
    await tap('백성의 발자국 따라가기');await p.locator('.by-ford').waitFor();
    const river=await sample('.by-ford img,.by-ford svg image');
    await p.screenshot({path:path.join(out,'발자국.jpg'),quality:94});
    console.log('세 사진과 발자국',cards.concat(river).map(x=>[x.opaque,x.colors,x.nested,x.pass]));
    await fs.writeFile(path.join(out,'화면판정.json'),JSON.stringify({url,base,cards,river,errors},null,2));
    assert.deepEqual(errors,[]);assert(base.length>=28&&base.every(r=>r.pass));
    assert(cards.length>=3&&cards.every(r=>r.pass));assert(river.length&&river.every(r=>r.pass));
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
