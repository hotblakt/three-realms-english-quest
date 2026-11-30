import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { validateRegistry } from './mission-control/registry.mjs';
import thirdParty from './licenses/third-party.json';

export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? '/three-realms-english-quest/' : '/',
  plugins: [{
    name: 'validate-public-mission-control',
    buildStart() {
      validateRegistry(JSON.parse(readFileSync(new URL('./mission-control/tasks.json', import.meta.url), 'utf8')));
    },
  }, {
    name: 'publish-third-party-licenses',
    apply: 'build',
    generateBundle() {
      for (const { name, version, notice } of thirdParty.packages) {
        const packageRoot = new URL(`./node_modules/${name}/`, import.meta.url);
        const installed = JSON.parse(readFileSync(new URL('package.json', packageRoot), 'utf8'));
        if (installed.version !== version) this.error(`Review the license for ${name}@${installed.version}`);
        this.emitFile({ type: 'asset', fileName: notice,
          source: readFileSync(new URL('LICENSE', packageRoot)) });
      }
      this.emitFile({ type: 'asset', fileName: 'licenses/third-party.json',
        source: readFileSync(new URL('./licenses/third-party.json', import.meta.url)) });
    },
  }, {
    name: 'forest-shared-inline-startup',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        const marker = '  <!-- forest-startup -->\n';
        return html.includes(marker) ? html.replace(marker,
          readFileSync(new URL('./forest-batch-b-preview/startup-inline.html', import.meta.url), 'utf8')) : html;
      },
    },
  }],
  build: {
    rollupOptions: {
      input: {
        missionControl: fileURLToPath(new URL('./mission-control/index.html', import.meta.url)),
        game: fileURLToPath(new URL('./index.html', import.meta.url)),
        workbench: fileURLToPath(new URL('./art-workbench/index.html', import.meta.url)),
        forestDiagnostics: fileURLToPath(new URL('./forest-diagnostics/index.html', import.meta.url)),
        forestBatchBPreview: fileURLToPath(new URL('./forest-batch-b-preview/index.html', import.meta.url)),
        forestBatchCPreview: fileURLToPath(new URL('./forest-batch-c-preview/index.html', import.meta.url)),
        mangaRenderingLab: fileURLToPath(new URL('./manga-rendering-lab/index.html', import.meta.url)),
        forest3dLab: fileURLToPath(new URL('./forest-3d-lab/index.html', import.meta.url)),
        forestCinematicPreview: fileURLToPath(new URL('./forest-cinematic-preview/index.html', import.meta.url)),
        forestV3Preview: fileURLToPath(new URL('./forest-v3-preview/index.html', import.meta.url)),
        forestPreview: fileURLToPath(new URL('./forest-preview/index.html', import.meta.url)),
      },
    },
  },
}));
