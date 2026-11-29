import { observeRun, setPresenter } from '../labs/forest-9b1/game.js';
import { createPresentation } from './presentation';

const display = document.querySelector<HTMLOutputElement>('#performance')!;
const quality = document.querySelector<HTMLSelectElement>('#quality')!;
const canvas = document.querySelector<HTMLCanvasElement>('#arena canvas')!;
const { width, height } = canvas;
const params = new URLSearchParams(location.search);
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
    presentation = createPresentation(canvas, quality, display);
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
