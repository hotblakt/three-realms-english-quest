const fs = require('node:fs');
const path = require('node:path');
const {build} = require('esbuild');

async function main() {
  const output = process.argv[2];
  if (!output) throw new Error('Usage: node labs/forest-9b1/build.cjs <output.html> [--verify]');
  const root = path.resolve(__dirname, '../..');
  const entry = path.join(__dirname, 'game.js');
  const assets = {};
  for (const name of ['atlas', 'north', 'east', 'south', 'west']) {
    const file = name === 'atlas' ? 'forest-v3-preview/assets/enemy-v001.webp' : 'public/eiku-composition/'+name+'.webp';
    assets[name] = 'data:image/webp;base64,'+fs.readFileSync(path.join(root,file)).toString('base64');
  }
  assets.frames = JSON.parse(fs.readFileSync(path.join(root,'forest-v3-preview/assets/enemy-v001.json'),'utf8')).frames;
  const options = {
    entryPoints: [entry], bundle: true, write: false, format: 'iife', platform: 'browser',
    define: { ASSETS: JSON.stringify(assets) },
  };
  // Only the legacy VM test needs internal access. The shipped HTML contains no test hooks.
  if (process.argv.includes('--verify')) {
    delete options.entryPoints;
    options.stdin = {
      sourcefile: entry, resolveDir: __dirname,
      contents: fs.readFileSync(entry, 'utf8')+'\nglobalThis.inspect = expression => eval(expression);\n',
    };
    options.logOverride = { 'direct-eval': 'silent' };
  }
  const {outputFiles: [bundle]} = await build(options);
  const template = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const script = '<script>\n"use strict";\n'+bundle.text.replace(/<\/script/gi, '<\\/script')+'\n</script>';
  fs.writeFileSync(output, template.replace('<!-- BUNDLE -->', () => script));
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
