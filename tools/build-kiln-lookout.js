// Pack the sixth-plague lookout as a standalone mobile game or a page of the existing site.
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const { withTrio } = require('./trio-pack');
const web = path.join(root, 'web');
const types = {'.jpg':'image/jpeg', '.woff2':'font/woff2', '.mp3':'audio/mpeg', '.mp4':'video/mp4'};

function build(outputFile, hosted = false) {
  outputFile = path.resolve(outputFile);
  const outputDir = path.dirname(outputFile);
  fs.mkdirSync(outputDir, {recursive:true});
  function media(directory, reference) {
    const source = path.resolve(directory, reference);
    if (!hosted) return 'data:' + types[path.extname(source)] + ';base64,' + fs.readFileSync(source).toString('base64');
    const base = source.startsWith(web + path.sep) ? web : root;
    const relative = path.relative(base, source).split(path.sep).join('/');
    const dest = path.join(outputDir,relative);
    fs.mkdirSync(path.dirname(dest), {recursive:true});
    fs.copyFileSync(source,dest);
    return relative;
  }
  const page = fs.readFileSync(path.join(web,'kiln-lookout.html'), 'utf8')
    .replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, ref) => {
      const file = path.join(web,ref);
      const css = fs.readFileSync(file,'utf8').replace(/url\('([^']+)'\)/g,
        (_, asset) => "url('" + media(path.dirname(file), asset) + "')");
      return '<style>' + css + '</style>';
    })
    .replace(/<script src="([^"]+)"><\/script>/g, (_, ref) => {
      const script = withTrio(ref, fs.readFileSync(path.join(web,ref),'utf8'));
      const bundled = script.replace(/(['"])((?:\.\/)?assets\/[\w./-]+\.(?:jpg|mp3)|\.\.\/videos\/(?:exodus-plagues\/plague-06|exodus-palace\/06)\.mp4)\1/g,
        (_, quote, asset) => quote + media(web, asset) + quote);
      return '<script>' + bundled.replace(/<\/script/gi,'<\\/script') + '</script>';
    });
  const licenses = ['web3d/vendor/three.LICENSE','web/assets/fonts/OFL.txt']
    .map(file => fs.readFileSync(path.join(root,file),'utf8')).join('\n');
  fs.writeFileSync(outputFile,page.replace('</body>','<!--\n' + licenses.replace(/--/g,'- -') + '\n-->\n</body>'));
}
module.exports = build;
if (require.main === module) {
  const [flag, dest, ...extra] = process.argv.slice(2);
  if (!flag) build(path.join(root,'dist/kiln-lookout.html'));
  else if (flag === '--offline' && dest && !extra.length) build(dest);
  else if (flag === '--site' && dest && !extra.length) build(path.join(dest,'kiln.html'), true);
  else throw new Error('Usage: node tools/build-kiln-lookout.js [--offline FILE | --site DIRECTORY]');
}
