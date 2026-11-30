import { configureCombatFeel, observeRun, setPresenter } from '../labs/forest-9b1/game.js';
import { visualFixture } from './visual-fixture';
import { visualProfile } from './visual-profile';
import { createPresentation } from './presentation';

const display = document.querySelector<HTMLOutputElement>('#performance')!;
const quality = document.querySelector<HTMLSelectElement>('#quality')!;
const canvas = document.querySelector<HTMLCanvasElement>('#arena canvas')!;
const { width, height } = canvas;
const params = new URLSearchParams(location.search);
const lab = document.body.dataset.visualLab === 'true';
const after = lab || params.get('feel') === 'after';
const visual = visualProfile(params, lab, after);
const fixture = lab ? visualFixture(params.get('fixture')) : undefined;
configureCombatFeel(after, params.has('measure'));
const comparison = document.createElement('span');
comparison.textContent = visual.label;
display.before(comparison);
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
  if (fixture) document.querySelector<HTMLElement>('#panel')!.hidden = false;
  quality.hidden = true;
  display.value = 'Canvas 模式';
}

if (params.get('renderer') !== 'canvas') {
  try {
    presentation = createPresentation(canvas, quality, display, after, visual.settings);
    if (presentation) {
      const presenter = presentation;
      if (fixture) {
        document.querySelector<HTMLElement>('#panel')!.hidden = true;
        document.querySelector<HTMLElement>('#stage')!.textContent = '固定鏡頭';
        setPresenter(frame => presenter.render({ ...fixture, delta: frame.delta }));
      } else {
        setPresenter(presenter.render);
      }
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
