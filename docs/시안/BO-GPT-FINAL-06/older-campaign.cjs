// The ordinary campaign's built-in age-specific input plans, against the extracted ZIP.
const path=require('node:path');
const [origin,out,age]=process.argv.slice(2);
if(!['127.0.0.1','localhost'].includes(new URL(origin).hostname)||!['1','2'].includes(age))throw Error('local origin, output and age 1 or 2 required');
const root=path.resolve(__dirname,'../../..');
require(path.join(root,'tools/test/game-server')).gameOrigin=async()=>origin;
process.env.CAMPAIGN_AGE=age;
process.argv=[process.execPath,path.join(root,'tools/test/full/road-complete.js'),path.resolve(out)];
const first=require(path.join(root,'tools/test/full/plague-campaign'));
const run=first.run;
first.run=(browser,url,plan,onward)=>run({async newContext(options){
  const c=await browser.newContext(options);
  try{
    const p=await c.newPage();
    await p.goto(origin+'/index.html');
    await p.locator('#title-main').tap();await p.locator('.tier').nth(plan.age).tap();
    await p.locator('.char').nth(plan.age).tap();await p.getByRole('button',{name:'출발 준비 완료'}).tap();
    await p.locator('#hub-goshen').waitFor();
    console.log('정상 선택으로 시작',await p.locator('.hub-head .who').innerText());
    await p.close();return c;
  }catch(error){await c.close();throw error;}
}},url,plan,onward);
require(process.argv[1]);
