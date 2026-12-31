#!/usr/bin/env node
// node tools/build-site.js
// 독립 실행용 dist 파일은 그대로 둔다. 웹에는 선택한 장면의 미디어만 내려받는다.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {execFileSync} = require('node:child_process');
const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');

function build() {
  for (const task of ['build.js', 'build3d.js']) {
    execFileSync(process.execPath, [path.join(__dirname, task)], {cwd:root, stdio:'inherit'});
  }
  const staging = fs.mkdtempSync(path.join(dist, 'site-'));
  const manifest = new Map();
  const byHash = new Map();
  function write(file, bytes) {
    const digest = sha(bytes);
    if (manifest.has(file)) {
      if (manifest.get(file).sha256 !== digest) throw Error('경로 충돌 ' + file);
      return;
    }
    const out = path.join(staging, file);
    fs.mkdirSync(path.dirname(out), {recursive:true});
    fs.writeFileSync(out, bytes);
    manifest.set(file,{file, bytes:Buffer.byteLength(bytes), sha256:digest});
    byHash.set(digest,file);
  }
  // 이전 주소를 그대로 쓴다. 저작권 표기와 글꼴 이용 조건도 포함한다.
  write('.nojekyll', '');
  write('assets/fonts/OFL.txt', fs.readFileSync(path.join(root,'web/assets/fonts/OFL.txt')));
  write('assets/three.LICENSE.txt', fs.readFileSync(path.join(root,'web3d/vendor/three.LICENSE')));
  for (let n=1;n<=10;n++) {
    const file='assets/score/'+String(n).padStart(2,'0')+'.mp3';
    write(file,fs.readFileSync(path.join(dist,file)));
  }
  const fixed = [
    ...Array.from({length:10}, (_,i) => 'videos/exodus-palace/' + String(i+1).padStart(2,'0') + '.mp4'),
    ...['02','03','05','06','07'].map(n=>'videos/exodus-plagues/plague-'+n+'.mp4'),
    'assets/red-sea/red-sea.mp4', 'assets/red-sea/crossing-crowd.mp4',
    'assets/wilderness/morning-dew.mp4',
    'assets/wilderness/cloud-lift.mp4',
    'assets/jordan-observation.mp4',
    'assets/red-sea/family.mp4'
  ];
  for (const file of fixed) write(file,fs.readFileSync(path.join(dist, file)));
  const crowd = 'assets/red-sea/crowd-21.webp';
  write(crowd,fs.readFileSync(path.join(dist,crowd)));
  // 글꼴, 사진, 낭독과 음악을 내용 해시별로 한 번만 쓴다. 여러 입구에서 같은 파일을 공유한다.
  const ext = {'image/jpeg':'jpg','image/webp':'webp','image/png':'png','font/woff2':'woff2','audio/mpeg':'mp3','video/mp4':'mp4'};
  const uri = /data:(image\/(?:jpeg|webp|png)|font\/woff2|audio\/mpeg|video\/mp4);base64,([a-zA-Z0-9+/]+=*)/g;
  function external(original, mime, encoded) {
    if (encoded.length < 64) return original;
    const bytes = Buffer.from(encoded,'base64');
    const hash = sha(bytes);
    if (byHash.has(hash)) return byHash.get(hash);
    if (mime === 'video/mp4') throw Error('목록에 없는 내장 영상 ' + hash);
    const target = 'media/' + hash.slice(0,24) + '.' + ext[mime];
    write(target,bytes);
    return target;
  }
  const three = fs.readFileSync(path.join(root,'web3d/vendor/three.min.js'),'utf8').trim();
  const threeURL = 'assets/three-' + sha(three).slice(0,16) + '.js';
  write(threeURL,three);
  const friendFaces = {};
  for (const name of ['preview','preview3d','nile','expedition','river-quay','kiln-lookout','goshen']) {
    const file = name+'.html';
    let html = fs.readFileSync(path.join(dist,file),'utf8');
    if (name === 'expedition') {
      // Both frames already have same-origin site entries. The standalone HTML keeps its embedded copies.
      for (const id of ['packed-quay','packed-village']) {
        const start = html.indexOf('<script type="application/json" id="'+id+'">');
        const end = html.indexOf('</script>', start);
        if (start < 0 || end < 0) throw Error('현장 사본 경계를 찾을 수 없습니다: '+id);
        html = html.slice(0,start) + html.slice(end+9);
      }
    }
    html = html.replace(/<script>([\s\S]*?)<\/script>/g, (tag,source) =>
      source.trim() === three ? '<script src="'+threeURL+'"></script>' : tag);
    html = html.replace(uri,external);
    if (name === 'preview') {
      // An SVG embedded via a data URL cannot load nested images. Expose direct
      // URLs for <img> uses, keeping inline SVG viewBoxes for scene coordinates.
      const art = /BO\.art = (\{[^\n]+\});\nBO\.artMeta = /.exec(html);
      if (!art) throw Error('배경 목록을 찾을 수 없습니다.');
      const urls = {};
      for (const [key,svg] of Object.entries(JSON.parse(art[1]))) {
        const ref = /<image href="(media\/[a-z0-9.]+)"/.exec(svg);
        if (ref) urls[key] = ref[1];
      }
      for (const id of require('./character-art').ids) {
        const url = urls[id + '-avatar'];
        if (!url) throw Error('사이트 동행 초상 누락 ' + id);
        friendFaces[id] = url;
      }
      if (!urls.alt02 || !urls['plague-water']) throw Error('사진형 배경 URL 누락');
      html = html.replace(art[0],()=> 'BO.rasterURLs = '+JSON.stringify(urls)+';\n'+art[0]);
      // Serve the first playable document in one navigation. Keep the old address,
      // query and fragment for history, saved links, and relative media URLs.
      const canonical = '<script>try{history.replaceState(history.state,"","./preview.html"+location.search+location.hash)}catch(e){}</script>';
      write('index.html',html.replace('<head>','<head>'+canonical));
    }
    if (name === 'goshen' || name === 'expedition') {
      // The offline game embeds the portrait. The site already has its exact WebP from the title.
      const faces = /window\.GoshenFriendFaces = \{[^\n]*?\};/;
      if (!faces.test(html)) throw Error('현장 동행 초상 목록 누락 ' + name);
      html = html.replace(faces, () => 'window.GoshenFriendFaces = ' + JSON.stringify(friendFaces) + ';');
    }
    if (name === 'expedition') {
      // Only a direct village visit needs Three.js, which the subsequent same-origin iframe reuses.
      html = html.replace('<head>', '<head><script>if(location.hash==="#road-goshen"){const l=document.createElement("link");l.rel="preload";l.as="script";l.href="' + threeURL + '";document.head.append(l)}</script>');
    }
    write(file,html);
  }
  const files = [...manifest.values()].sort((a,b)=>a.file < b.file ? -1 : 1);
  for (const entry of files) {
    if (sha(fs.readFileSync(path.join(staging,entry.file))) !== entry.sha256) throw Error('파일 무결성 오류 ' + entry.file);
  }
  const index = JSON.stringify({format:1,files},null,2)+'\n';
  fs.writeFileSync(path.join(staging,'manifest.json'),index);
  // Publish locally under its own digest. Never merge stale assets from a previous build.
  const dest = path.join(dist,'site-'+sha(index).slice(0,16));
  if (fs.existsSync(dest)) {
    if (fs.readFileSync(path.join(dest,'manifest.json'),'utf8') !== index ||
      files.some(item => sha(fs.readFileSync(path.join(dest,item.file))) !== item.sha256))
      throw Error('기존 빌드가 바뀌었습니다. '+dest);
    fs.rmSync(staging,{recursive:true});
  } else fs.renameSync(staging,dest);
  fs.writeFileSync(path.join(dist,'site-path.txt'), path.basename(dest)+'\n');
  console.log('웹 빌드',dest, '· 첫 문서',manifest.get('preview.html').bytes,'바이트 ·',fixed.length,'편',files.length,'개 파일');
  return dest;
}
if (require.main === module) build();
module.exports = build;
