import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import thirdParty from './licenses/third-party.json';

export default defineConfig(({ mode }) => {
  const official = mode === 'playable-three';
  const integrated = mode === 'playable-two' || official;
  const playable = mode === 'first-playable' || integrated;
  const lab = official ? 'first-playable-3-lab' : integrated ? 'first-playable-2-lab' : playable ? 'first-playable-lab' : mode === 'environment-art' ? 'environment-art-lab' : 'character-integration-lab';
  return {
    root: fileURLToPath(new URL(playable ? './labs/forest-9b1/' : `./${lab}/`, import.meta.url)),
    publicDir: false,
    base: './',
    build: { outDir: fileURLToPath(new URL(`./dist/${lab}/`,import.meta.url)), emptyOutDir: true },
    plugins: [{
      name: 'first-playable-shell',
      transformIndexHtml: {
        order: 'pre',
        handler(html) {
          if (!playable) return html;
          if(integrated) html=html.replace('<main>', '<body data-integrated="true"><main>')
            .replace('<button id="wind" hidden>', '<button id="camp" hidden>回營地</button><button id="wind" hidden>');
          return html.replace('<title>', `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src ${official ? "'self' blob:" : "'none'"}; img-src data: ${official ? 'blob:' : ''}; base-uri 'none'; form-action 'none'"><title>`)
            .replace('<main>', '<link rel="stylesheet" href="../../first-playable-lab/style.css"><main>')
            .replace('<button id="mute"', '<output id="performance" aria-label="顯示模式"></output><select id="quality" aria-label="畫質"><option value="high">High</option><option value="low">Low</option></select><button id="mute"')
            .replace('<section id="arena">', '<section id="arena"><output id="boss-note" aria-live="polite"></output>')
            .replace('<!-- BUNDLE -->', '<script type="module" src="../../first-playable-lab/entry.ts"></script>');
        },
      },
    }, {
      name: 'character-preview-license',
      apply: 'build',
      generateBundle() {
        const root = new URL('./node_modules/three/', import.meta.url);
        const entry = thirdParty.packages.find(pkg => pkg.name === 'three')!;
        if (JSON.parse(readFileSync(new URL('package.json', root), 'utf8')).version !== entry.version) {
          this.error('Review Three.js license before building the preview.');
        }
        this.emitFile({ type: 'asset', fileName: entry.notice, source: readFileSync(new URL('LICENSE', root)) });
        this.emitFile({ type: 'asset', fileName: 'licenses/third-party.json', source: JSON.stringify(thirdParty, null, 2) });
      },
    }],
  };
});
