import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import thirdParty from './licenses/third-party.json';

export default defineConfig(({ mode }) => {
  const v12 = mode === 'eiku-v12';
  const anime = mode === 'eiku-anime-v2';
  const convergence = v12 || anime || mode === 'eiku-convergence';
  return {
    root: fileURLToPath(new URL('./character-integration-lab/', import.meta.url)),
    publicDir: false,
    base: './',
    build: { outDir: v12 ? '../dist/eiku-v12' : anime ? '../dist/eiku-anime-v2' : convergence ? '../dist/eiku-convergence-lab' : mode === 'eiku-premium' ? '../dist/eiku-premium-lab' : '../dist/character-integration-lab', emptyOutDir: true },
    plugins: [{
      name: 'eiku-review-model-policy',
      transformIndexHtml(html: string) {
        return convergence ? html.replace('connect-src blob:;', "connect-src 'self' blob:;") : html;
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
