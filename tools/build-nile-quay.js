// Pack the touch game as one offline file, or stream the same media on a static site.
const fs = require('node:fs');
const path = require('node:path');
const buildKilnLookout = require('./build-kiln-lookout');
const root = path.resolve(__dirname, '..');
const { withTrio } = require('./trio-pack');
const web = path.join(root, 'web');
const read = (dir, file) => fs.readFileSync(path.resolve(dir, file), 'utf8');
const mime = { '.jpg':'image/jpeg', '.mp3':'audio/mpeg', '.mp4':'video/mp4', '.webp':'image/webp' };
const observations = ['02','03','05','06','07'].map(n => 'videos/exodus-plagues/plague-' + n + '.mp4');
const quayFilms = [...observations.slice(0,3), 'videos/exodus-palace/02.mp4', 'videos/exodus-palace/03.mp4'];

function asset(dir, file) {
  return 'data:' + mime[path.extname(file)] + ';base64,' + fs.readFileSync(path.resolve(dir,file)).toString('base64');
}

function build(siteDirectory) {
  const output = siteDirectory ? path.resolve(siteDirectory) : path.join(root, 'dist');
  function copyAsset(directory, ref) {
    const target = path.join(output,ref);
    fs.mkdirSync(path.dirname(target),{recursive:true});
    fs.copyFileSync(path.join(directory,ref),target);
    return ref;
  }
  // Future chapters use the same approved clips in the shared build directory.
  for (const file of siteDirectory ? quayFilms : observations) {
    copyAsset(root,file);
  }
  const page = read(web,'river-quay.html')
    .replace(' data-kiln-lookout="kiln-lookout.html"', siteDirectory ? ' data-kiln-lookout="kiln.html"' : '')
    .replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, file) => {
      const css = read(web,file).replace(/url\('([^']+)'\)/g, (_, ref) => "url('" + asset(path.dirname(path.join(web,file)),ref) + "')");
      return '<style>'+css+'</style>';
    })
    .replace(/<script src="([^"]+)"><\/script>/g, (_, file) => {
      let js = withTrio(file, read(web,file)).replace(/(['"])(assets\/(?:palace-watch\/[\w-]+\.jpg|char\/nile-1213\/(?:hyu|choeon|onwoo)-(?:full|avatar)\.webp|audio\/(?:nile-quay|frog-court|dust-court|pastures)\/[\w-]+\.mp3))\1/g,
        (_, quote, ref) => quote + (siteDirectory ? copyAsset(web,ref) : asset(web,ref)) + quote);
      if (!siteDirectory && file === 'js/plague-evidence-film.js') {
        const films = Object.fromEntries(quayFilms.map(ref => [ref, asset(root,ref)]));
        js = 'window.BO.plagueFilmFiles='+JSON.stringify(films)+';\n'+js;
      }
      return '<script>'+js.replace(/<\/script/gi,'<\\/script')+'</script>';
    });
  fs.writeFileSync(path.join(output,siteDirectory ? 'index.html' : 'river-quay.html'),page);
  buildKilnLookout(path.join(output, siteDirectory ? 'kiln.html' : 'kiln-lookout.html'), Boolean(siteDirectory));
  return page;
}
module.exports = build;
if (require.main === module) {
  const [flag,target,...extra] = process.argv.slice(2);
  if (!flag) build();
  else if (flag === '--site' && target && !extra.length) build(target);
  else if (flag === '--offline' && target && extra.length === 1 && ['frogs','dust8','pasture9'].includes(extra[0])) {
    const page = build().replace('<body>', '<body data-entry="'+extra[0]+'">');
    fs.writeFileSync(path.resolve(target),page);
  } else throw Error('Usage: node tools/build-nile-quay.js [--site DIRECTORY | --offline FILE frogs|dust8|pasture9]');
}
