import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {resolve, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';

const lab = new URL('./', import.meta.url);
const assets = [
  '../../forest-v3-preview/assets/enemy-v001.webp',
  '../../public/forest-preview-textures/ground.webp',
  '../../public/forest-preview-textures/torii.webp',
  ...['east', 'south', 'west', 'north'].map(direction => '../../public/eiku-composition/' + direction + '.webp'),
];
const embedded = Object.fromEntries(await Promise.all(assets.map(async path => {
  const bytes = await readFile(new URL(path, lab));
  return [path, 'data:image/webp;base64,' + bytes.toString('base64')];
})));
const bundle = await build({
  entryPoints: [fileURLToPath(new URL('game.js', lab))],
  bundle: true,
  minify: true,
  write: false,
  target: 'safari16',
  format: 'iife',
  define: {SLICE_EMBEDDED_ASSETS: JSON.stringify(embedded)},
});
const [shell, styles] = await Promise.all(['index.html', 'style.css'].map(path => readFile(new URL(path, lab), 'utf8')));
const html = shell
  .replace('<link rel="stylesheet" href="./style.css">', () => '<style>' + styles + '</style>')
  .replace('<script type="module" src="./game.js"></script>', () => '<script>' + bundle.outputFiles[0].text + '</script>');
const destination = resolve(process.argv[2] ?? 'dist/game-fun-renaissance.html');
await mkdir(dirname(destination), {recursive: true});
await writeFile(destination, html);
console.log(destination);
