import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import thirdParty from './licenses/third-party.json';

export default defineConfig(({ mode }) => {
  const lab = mode === 'environment-art' ? 'environment-art-lab' : 'character-integration-lab';
  return {
    root: fileURLToPath(new URL(`./${lab}/`, import.meta.url)),
    publicDir: false,
    base: './',
    build: { outDir: `../dist/${lab}`, emptyOutDir: true },
    plugins: [{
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
