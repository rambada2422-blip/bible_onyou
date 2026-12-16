// Read-only source review aid. Local Git objects only. A match is evidence of
// identity or prior distribution, never proof of ownership or publication rights.
'use strict';
const path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'../../..');
const base='bafe2a8',deployed='db0200a';
const output=process.argv[2];
if(!output)throw Error('Provide a separate evidence directory.');
fs.mkdirSync(output,{recursive:true});
const git=(...args)=>execFileSync('git',args,{cwd:root,maxBuffer:192*1024*1024});
const diff=(...args)=>git('diff','--no-ext-diff',...args,base,'--','web','web3d','videos').toString();
const normalize=t=>t.replace(/[\t\r\n]+/g,' ').trim();
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const save=(file,rows)=>fs.writeFileSync(path.join(output,file),rows.map(r=>r.join('\t')).join('\n')+'\n');
const list=[...new Set([...diff('--name-only','-z').split('\0'),...git('ls-files','--others','--exclude-standard','-z','--','web','web3d','videos').toString().split('\0')])].filter(Boolean).sort();
const existing=new Set(git('ls-tree','-rz','--name-only',base).toString().split('\0'));
const read=file=>fs.readFileSync(path.join(root,file));
const meta=[],assets=new Map(),lines=[],flags=[],labels=[];
for(const file of list){
  if(!fs.existsSync(path.join(root,file))){meta.push([file,'삭제']);continue;}
  const data=read(file);meta.push([file,sha(data)]);
  if(!/\.(?:js|css|html|svg|json|md)$/.test(file)){
    assets.set(sha(data),{file,bytes:data.length,where:[]});continue;
  }
  const source=existing.has(file)?git('show',base+':'+file).toString():'';
  const raw=git('diff','--no-ext-diff','-U0',base,'--',file).toString();
  const changed=[];
  if(!source)data.toString().split('\n').forEach((s,i)=>changed.push([i+1,s]));
  else{
    let line=0;
    for(const s of raw.split('\n')){
      const h=/^@@ .*?\+(\d+)/.exec(s);
      if(h)line=Number(h[1]);
      else if(s.startsWith('+')&&!s.startsWith('+++'))changed.push([line++,s.slice(1)]);
      else if(s.startsWith(' '))line++;
    }
  }
  for(const [num,s] of changed){
    const ref=file+':'+num;
    if(/[가-힣]/.test(s))lines.push([ref,normalize(s)]);
    if(/https?:|fetch\(|\.sendBeacon|geolocation|WebSocket|XMLHttpRequest|\bgetUserMedia\b|\.open\(|localStorage\.setItem|\binnerHTML\b|new Audio\b|speechSynthesis|\beval\(/.test(s))flags.push([ref,normalize(s)]);
    if(/^\s*(\/\/|\/\*|\*)/.test(s))continue;
    for(const item of s.matchAll(/(['"`])((?:\\.|(?!\1).)+?)\1/g)){
      const literal=normalize(item[2]);
      if(/[가-힣]/.test(literal)&&!source.includes(literal))labels.push([ref,literal]);
    }
  }
}
for(const name of git('ls-tree','--name-only',deployed).toString().split('\n').filter(f=>/\.html$/.test(f))){
  const html=git('show',deployed+':'+name).toString();
  for(const m of html.matchAll(/data:[\w+.-]+\/[\w+.-]+;base64,([a-zA-Z0-9+/]+=*)/g)){
    if(m[1].length<64)continue;
    const asset=assets.get(sha(Buffer.from(m[1],'base64')));
    if(asset&&!asset.where.includes(name))asset.where.push(name);
  }
  const text=html.replace(/data:[\w+.-]+\/[\w+.-]+;base64,[a-zA-Z0-9+/]+=*/g,'');
  for(const row of labels)if(!row[2]&&text.includes(row[1]))row[2]=name;
}
save('changed.tsv',meta);save('lines.tsv',lines);save('review.tsv',labels);save('interfaces.tsv',flags);
save('assets.tsv',[...assets].map(([hash,{file,bytes,where}])=>[file,bytes,hash,where.join(',')||'별도 확인']));
console.log(JSON.stringify({base,deployed,head:git('rev-parse','HEAD').toString().trim(),tree:'worktree · includes uncommitted changes',files:list.length,changedLinesWithHangul:lines.length,possibleLiterals:labels.length,sameTextInOldRelease:labels.filter(r=>r[2]).length,possibleInterfaces:flags.length,nonSource:assets.size,sameBytesInOldRelease:[...assets.values()].filter(a=>a.where.length).length}));
