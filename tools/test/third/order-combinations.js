'use strict';
// 화면을 직접 누른 결과와 분리한 구성요소 보조 검사. 사용자 상태나 정답 데이터를 읽지 않는다.
// node tools/test/third/order-combinations.js http://127.0.0.1:.../bible_onyou/ 결과폴더
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const [base,out]=process.argv.slice(2);
(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser=await chromium.launch();
  try{
    const page=await browser.newPage();
    await page.goto(base+'preview.html');
    await page.waitForFunction(()=>typeof BO.orderQuestion==='function');
    const results=[];
    for(const n of [3,4,5,6]){
      const row=await page.evaluate(count=>{
        const el=BO.app2d.el;
        function *perms(rest){
          if(!rest.length){yield [];return;}
          for(const index of rest)for(const p of perms(rest.filter(x=>x!==index)))yield [index,...p];
        }
        const ids=Array.from({length:count},(_,i)=>i);
        const q={items:ids.map(i=>'조각'+i),ref:'가상',prompt:'검사용'};
        const ui={el,goodNote:()=>el('b',{},'일치'),lookNote:()=>el('i',{},'재시도')};
        let permutations=0,checks=0,correct=0,forward=0,backward=0,same=0;
        for(const raw of perms(ids)){
          if(raw.every((x,i)=>x===i))continue;
          permutations++;
          for(let from=0;from<count;from++){
            for(let to=0;to<count;to++){
              const expected=raw.slice();
              const [item]=expected.splice(from,1);expected.splice(to,0,item);
              const ok=expected.every((x,i)=>x===i);
              let done=0;
              const nodes=BO.orderQuestion(q,()=>done++,ui);
              const root=el('div',{},nodes);
              const opts=[];
              for(const b of root.querySelectorAll('.opt'))opts[Number(b.lastChild.textContent.slice(2))]=b;
              for(const k of raw)opts[k].click();
              if(done!==0)throw Error('틀린 순서 통과');
              opts[item].click();
              const choice=root.querySelectorAll('.order-places button');
              if(choice.length!==count||done!==0)throw Error('번호 수');
              choice[to].click();choice[to].click();
              if(root.querySelector('.order-places')||done!==Number(ok))throw Error('동일 번호 연속 입력');
              for(const [j,id]of expected.entries()){
                const b=opts[id];
                if(b.querySelector('.num').textContent!==String(j+1)||b.getAttribute('aria-pressed')!=='true'||b.disabled!==ok)throw Error(JSON.stringify({raw,from,to,expected}));
              }
              if(ok)correct++;
              else{
                opts[item].click();
                const oldButton=root.querySelector('.order-places button');
                root.querySelector('.btn.plain').click();
                oldButton.click();
                if(done||root.querySelector('.order-places, [aria-pressed=true]'))throw Error('초기화 뒤 이전 입력 잔류');
              }
              checks++;if(from>to)forward++;else if(from<to)backward++;else same++;
            }
          }
        }
        return {count,permutations,checks,correct,forward,backward,same};
      },n);
      const factorial=k=>k<=1?1:k*factorial(k-1);
      assert.equal(row.checks,(factorial(n)-1)*n*n);
      assert.equal(row.correct,n*(n-1));
      assert.equal(row.forward,row.backward);
      console.log(JSON.stringify(row));results.push(row);
    }
    await fs.writeFile(path.join(out,'자리조합.json'),JSON.stringify(results,null,2)+'\n');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
