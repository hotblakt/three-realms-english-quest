const fs = require('node:fs');
const path = require('node:path');
const {stripTypeScriptTypes} = require('node:module');
const names = [
  'domain/contracts.ts','domain/tuning.ts','domain/combatV2.ts','domain/progression.ts',
  'domain/enemy.ts','domain/encounter.ts','audio.ts','geometry.js','speech.js','game.js',
];
const root = path.resolve(__dirname,'../..');
const sourcePath = name => name.startsWith('domain/') ? 'src/forest-v3/'+name :
  name === 'audio.ts' ? 'forest-v3-preview/audio.ts' : 'labs/forest-9b1/'+name;
const keys = new Map(names.map(name => [sourcePath(name),name]));
const chunks = [];
for (const name of names) {
  const raw = fs.readFileSync(path.join(root,sourcePath(name)),'utf8');
  const source = name.endsWith('.ts') ? stripTypeScriptTypes(raw,{mode:'transform'}) : raw;
  const exports = [];
  const code = source.replace(/^import\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)['"];?\s*$/gm,
    (_,bindings,ref) => 'const {'+bindings+'} = modules['+JSON.stringify(keys.get(path.posix.normalize(path.posix.join(path.posix.dirname(sourcePath(name)),ref))))+'];')
    .replace(/^export (?:async )?(?:function|class|const|let) (\w+)/gm,(declaration,key)=>{
      exports.push(key); return declaration.slice(7);
    });
  if (/^(import|export) /m.test(code)) throw new Error('Unsupported declaration: '+name);
  chunks.push('modules['+JSON.stringify(name)+']=(()=>{\n'+code+'\nreturn {'+exports.join(',')+'};\n})();');
}
const assets = {};
for (const name of ['atlas','north','east','south','west']) {
  const file = name === 'atlas' ? 'forest-v3-preview/assets/enemy-v001.webp' : 'public/eiku-composition/'+name+'.webp';
  assets[name] = 'data:image/webp;base64,'+fs.readFileSync(path.join(root,file)).toString('base64');
}
assets.frames = JSON.parse(fs.readFileSync(path.join(root,'forest-v3-preview/assets/enemy-v001.json'),'utf8')).frames;
const template = fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const script = '<script>\n"use strict";\nconst modules=Object.create(null);\nconst ASSETS='+JSON.stringify(assets)+';\n'+chunks.join('\n')+'\n</script>';
fs.writeFileSync(process.argv[2],template.replace('<!-- BUNDLE -->',()=>script));
