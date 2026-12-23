// The site and both offline games read the same six model renders.
const fs=require('node:fs'), path=require('node:path');
const ids=['choeon','hyu','onwoo'];
function picture(id,kind) {
  if(!ids.includes(id)||!['avatar','full'].includes(kind))throw Error('알 수 없는 인물 그림');
  const file=path.join(__dirname,'../web/assets/char/nile-1213',id+'-'+kind+'.webp');
  const data=fs.readFileSync(file).toString('base64');
  const [w,h]=kind==='avatar'?[384,384]:[450,780];
  const clip=id+(kind==='avatar'?'-av-clip':'-full-clip');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'" data-model="nile-1213"><defs><clipPath id="'+clip+'"><rect width="'+w+'" height="'+h+'" rx="'+(kind==='avatar'?w/2:0)+'"/></clipPath></defs><image href="data:image/webp;base64,'+data+'" width="'+w+'" height="'+h+'" clip-path="url(#'+clip+')"/></svg>';
}
module.exports={ids,picture};
