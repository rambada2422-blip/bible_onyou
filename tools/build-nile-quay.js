// Pack the same touch game for a local browser or a private static review.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const web = path.join(root, 'web');
const read = (dir, file) => fs.readFileSync(path.resolve(dir, file), 'utf8');
const mime = {'.jpg':'image/jpeg','.mp3':'audio/mpeg'};
function asset(dir, file) {
  return 'data:' + mime[path.extname(file)] + ';base64,' + fs.readFileSync(path.resolve(dir,file)).toString('base64');
}
function build() {
  const page = read(web,'river-quay.html')
    .replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, file) => {
      const css = read(web,file).replace(/url\('([^']+)'\)/g, (_, ref) => "url('" + asset(path.dirname(path.join(web,file)),ref) + "')");
      return '<style>'+css+'</style>';
    })
    .replace(/<script src="([^"]+)"><\/script>/g, (_, file) => {
      const js = read(web,file).replace(/'(assets\/palace-watch\/magicians\.jpg)'/g, (_, ref) => "'"+asset(web,ref)+"'").replace(/'(assets\/audio\/nile-quay\/[^']+\.mp3)'/g, (_, ref) => "'"+asset(web,ref)+"'");
      return '<script>'+js.replace(/<\/script/gi,'<\\/script')+'</script>';
    });
  fs.mkdirSync(path.join(root,'dist'),{recursive:true});
  fs.writeFileSync(path.join(root,'dist/river-quay.html'),page);
  return page;
}
module.exports=build;
if(require.main===module)build();
