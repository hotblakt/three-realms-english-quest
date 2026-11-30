import { configureAdventure, configureCombatFeel, observeRun, setPresenter } from '../labs/forest-9b1/game.js';
import { visualProfile } from './visual-profile';
import { createPresentation } from './presentation';

const display = document.querySelector<HTMLOutputElement>('#performance')!;
const quality = document.querySelector<HTMLSelectElement>('#quality')!;
const canvas = document.querySelector<HTMLCanvasElement>('#arena canvas')!;
const { width, height } = canvas;
const params = new URLSearchParams(location.search);
const integrated = document.body.dataset.integrated === 'true';
const after = integrated || params.get('feel') === 'after';
const id = params.get('visual');
const experiment = id === 'balanced' || id === 'recovery';
const visual = integrated ? visualProfile(new URLSearchParams({ visual: experiment ? id : 'baseline' }), true, true) : undefined;
if (integrated) configureAdventure(params.get('persistence') === 'experimental');
configureCombatFeel(after, params.has('measure'));
const comparison = document.createElement('span');
comparison.textContent = integrated ? (experiment ? visual!.label : '') : after ? 'After' : 'Before';
if (comparison.textContent) display.before(comparison);
let presentation: ReturnType<typeof createPresentation> = null;

function canvasFallback() {
  presentation?.dispose();
  presentation = null;
  setPresenter(undefined);
  const substitute = canvas.cloneNode(false) as HTMLCanvasElement;
  substitute.width = width;
  substitute.height = height;
  canvas.replaceWith(substitute);
  document.getElementById('boss-note')!.textContent = '';
  quality.hidden = true;
  display.value = 'Canvas 模式';
}

if (params.get('renderer') !== 'canvas') {
  try {
    presentation = createPresentation(canvas, quality, display, after, visual && { visual: visual.settings, experimentalAnimation: params.get('animation') === 'experimental' });
    if (presentation) {
      setPresenter(presentation.render);
      canvas.addEventListener('webglcontextlost', event => {
        event.preventDefault();
        canvasFallback();
      }, { once: true });
    } else canvasFallback();
  } catch {
    canvasFallback();
  }
} else canvasFallback();

if (params.has('measure')) Object.assign(window, {
  playableProbe: () => ({ gameplay: observeRun(), render: presentation?.probe() ?? null }),
  playableCapture: () => presentation?.capture(),
});
window.addEventListener('pagehide', event => { if (!event.persisted) presentation?.dispose(); });
document.body.dataset.ready = 'true';
