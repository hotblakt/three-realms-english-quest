import * as T from 'three';
import { createForest, heightAt } from '../forest-3d-lab/environment';
import { groundContact } from '../forest-3d-lab/actors';
import { playerStart } from '../forest-3d-lab/rules';
import { disposeTree, readCharacter } from './asset';
import { makeMangaVariant } from './manga';

const canvas = document.querySelector<HTMLCanvasElement>('#world')!;
const status = document.querySelector<HTMLOutputElement>('#status')!;
const metrics = document.querySelector<HTMLOutputElement>('#metrics')!;
const filePicker = document.querySelector<HTMLInputElement>('#model')!;
const mode = document.querySelector<HTMLSelectElement>('#mode')!;
const quality = document.querySelector<HTMLSelectElement>('#quality')!;
const view = document.querySelector<HTMLSelectElement>('#view')!;
const angle = document.querySelector<HTMLSelectElement>('#angle')!;
const width = document.querySelector<HTMLInputElement>('#width')!;
const cut = document.querySelector<HTMLInputElement>('#cut')!;
const unload = document.querySelector<HTMLButtonElement>('#unload')!;
const measure = document.querySelector<HTMLButtonElement>('#measure')!;

const eiku = import.meta.env.MODE === 'eiku-premium';
const eikuSha256 = '945ae41a1564456c81c8cd6af83547e7691de2840e1721ac9077f2f6603703b6';
const front = document.querySelector<HTMLSelectElement>('#front')!;
if (eiku) {
  document.title = 'Three Realms · Eiku 漫畫渲染';
  document.querySelector('h1')!.textContent = 'Eiku 漫畫渲染';
  mode.replaceChildren(new Option('A · 原始材質', 'A'), new Option('B · Premium Manga C', 'B'),
    new Option('C · Eiku 精修', 'C', true, true));
  front.closest('label')!.hidden = false;
  front.value = '90';
  angle.add(new Option('正面候選 (−60°)', '-60'));
  angle.add(new Option('斜角候選 (−35°)', '-35'));
  angle.value = '-60';
  view.add(new Option('臉部特寫', 'face'));
  const inspectView = document.querySelector<HTMLButtonElement>('#inspect-view')!;
  inspectView.hidden = false;
  inspectView.addEventListener('click', () => { document.body.dataset.capture = ''; });
  canvas.addEventListener('click', () => { delete document.body.dataset.capture; });
  status.value = '從裝置選擇已封存的正式 Eiku V1.0 GLB。';
}

const params = new URLSearchParams(location.search);
if (params.has('capture') && !eiku) document.body.dataset.capture = '';

function launch() {
  const context = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' });
  if (!context) throw new Error('此瀏覽器目前無法啟用 WebGL2。');
  const renderer = new T.WebGLRenderer({ canvas, context });
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.22;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new T.Scene();
  scene.background = new T.Color(0x90a99e);
  scene.fog = new T.FogExp2(0x8caaa1, 0.045);
  scene.add(new T.HemisphereLight(0xc6e3ef, 0x423924, 2.1));
  const sun = new T.DirectionalLight(0xffdb9d, 2.45);
  sun.position.set(-7, 13, 7);
  sun.target.position.set(-1, 0, -1);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 0.5, far: 29 });
  sun.shadow.bias = -0.00035;
  sun.shadow.normalBias = 0.055;
  sun.shadow.mapSize.set(768, 768);
  scene.add(sun, sun.target);
  const river = createForest(scene);
  river(0, false);
  const [contact, unusedContact] = groundContact(scene);
  unusedContact.removeFromParent();
  const { x, z } = playerStart;
  const floor = heightAt(x, z);
  contact.position.set(x, floor + 0.045, z);
  contact.scale.set(1.55, 1, 1.55);
  contact.visible = false;

  const cinematic = new T.PerspectiveCamera(32, 1, 0.15, 70);
  const detail = new T.PerspectiveCamera(32, 1, 0.05, 70);
  const face = new T.PerspectiveCamera(26, 1, 0.05, 70);
  const yaw = 0.49;
  const elevation = 0.48;
  const distance = 3.2 / Math.tan(T.MathUtils.degToRad(16)) * Math.cos(elevation) / Math.cos(0.77);
  const center = new T.Vector3(x + 1.25, 0.7, z - 1.7);
  cinematic.position.copy(center).add(new T.Vector3(
    Math.sin(yaw) * Math.cos(elevation) * distance, Math.sin(elevation) * distance,
    Math.cos(yaw) * Math.cos(elevation) * distance,
  ));
  cinematic.lookAt(center);
  detail.position.set(x + Math.sin(yaw) * 4.1, floor + 2.2, z + Math.cos(yaw) * 4.1);
  detail.lookAt(x, floor + 0.96, z);

  face.position.set(x + Math.sin(yaw) * 1.30, floor + 1.64, z + Math.cos(yaw) * 1.30);
  face.lookAt(x, floor + 1.57, z);

  const viewport = new T.Vector2();
  let character: Awaited<ReturnType<typeof readCharacter>> | undefined;
  let variant: ReturnType<typeof makeMangaVariant> | undefined;
  let compileMs: Record<string, number> = {};
  let firstDrawCpuMs: Record<string, number> = {};
  let importMs = 0;
  let measuring = false;
  let loading = false;
  let disposed = false;
  let lost = false;
  let raf = 0;
  let previousFrame = 0;
  let sampleStarted = 0;
  const frames: number[] = [];
  const camera = () => view.value === 'face' ? face : view.value === 'close' ? detail : cinematic;
  const high = () => quality.value === 'high';
  const render = () => { if (!disposed && !lost) renderer.render(scene, camera()); };

  function snapshot() {
    const ordered = [...frames].sort((a, b) => a - b);
    const percentile = (p: number) => ordered[Math.ceil(p * ordered.length) - 1] ?? null;
    const { calls, triangles } = renderer.info.render;
    const backing = [canvas.width, canvas.height];
    return {
      calls, triangles, backing,
      colorBackingBytes: canvas.width * canvas.height * 4,
      geometryCount: renderer.info.memory.geometries,
      textureCount: renderer.info.memory.textures,
      programs: renderer.info.programs?.length ?? 0,
      stats: character?.stats ?? null, importMs, compileMs, firstDrawCpuMs,
      mode: mode.value, ...(eiku && { front: front.value }), quality: quality.value, angle: angle.value, view: view.value,
      frames: frames.length,
      fps: frames.length ? frames.length * 1000 / frames.reduce((sum, time) => sum + time, 0) : null,
      p50: percentile(0.50), p95: percentile(0.95),
    };
  }

  function finishSample() {
    measuring = false;
    cancelAnimationFrame(raf);
    measure.disabled = !character || loading || lost;
  }

  function tick(now: number) {
    if (!measuring) return;
    if (previousFrame) frames.push(now - previousFrame);
    previousFrame = now;
    render();
    if (now - sampleStarted < 5000) {
      raf = requestAnimationFrame(tick);
      return;
    }
    const result = snapshot();
    metrics.value = `${result.fps?.toFixed(1)} FPS · p50 ${result.p50?.toFixed(1)} ms · p95 ${result.p95?.toFixed(1)} ms · ${result.calls} draws · ${result.triangles} tris`;
    finishSample();
  }

  function apply(selected = mode.value) {
    variant?.setRefinement(eiku && selected === 'C', Number(front.value));
    variant?.setMode(selected !== 'A', high(), Number(width.value), Number(cut.value), viewport);
  }

  function update() {
    if (measuring) finishSample();
    frames.length = 0;
    metrics.value = '';
    apply();
    render();
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    viewport.set(Math.max(1, rect.width), Math.max(1, rect.height));
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, high() ? 1.4 : 0.85));
    renderer.setSize(viewport.x, viewport.y, false);
    for (const camera of [cinematic, detail, face]) {
      camera.aspect = viewport.x / viewport.y;
      camera.updateProjectionMatrix();
    }
    renderer.shadowMap.enabled = high();
    renderer.shadowMap.needsUpdate = true;
    update();
  }

  function removeCharacter() {
    finishSample();
    variant?.dispose();
    if (character) {
      character.dispose();
      contact.geometry.dispose();
      contact.material.map?.dispose();
    }
    variant = undefined;
    character = undefined;
    contact.visible = false;
    compileMs = {};
    firstDrawCpuMs = {};
    importMs = 0;
    unload.disabled = measure.disabled = true;
    renderer.shadowMap.needsUpdate = true;
  }

  filePicker.addEventListener('change', async () => {
    const file = filePicker.files?.[0];
    if (!file || loading || lost) return;
    filePicker.value = '';
    finishSample();
    loading = true;
    filePicker.disabled = unload.disabled = measure.disabled = true;
    status.value = '正在載入並準備材質…';
    const started = performance.now();
    let next: typeof character;
    let nextVariant: typeof variant;
    try {
      next = await readCharacter(file, eiku ? eikuSha256 : undefined);
      if (disposed || lost) return;
      const parsedMs = performance.now() - started;
      nextVariant = makeMangaVariant(next.actor, eiku);
      removeCharacter();
      character = next;
      variant = nextVariant;
      next = undefined;
      nextVariant = undefined;
      importMs = parsedMs;
      character.actor.position.set(x, floor, z);
      character.actor.rotation.y = T.MathUtils.degToRad(Number(angle.value));
      scene.add(character.actor);
      contact.visible = true;
      renderer.shadowMap.needsUpdate = true;
      for (const style of eiku ? ['A', 'B', 'C'] : ['A', 'C']) {
        apply(style);
        const compileStart = performance.now();
        await renderer.compileAsync(scene, camera());
        if (disposed || lost) return;
        compileMs[style] = performance.now() - compileStart;
        const firstDraw = performance.now();
        render();
        firstDrawCpuMs[style] = performance.now() - firstDraw;
      }
      if (eiku && params.has('capture')) document.body.dataset.capture = '';
      status.value = `已載入 · ${character.stats.triangles.toLocaleString()} tris · ${character.stats.images.length} 張貼圖`;
      update();
    } catch (error) {
      if (!disposed && !lost) {
        status.value = error instanceof Error ? error.message : 'GLB 載入失敗。';
        update();
      }
    } finally {
      nextVariant?.dispose();
      next?.dispose();
      loading = false;
      if (!disposed && !lost) {
        filePicker.disabled = false;
        unload.disabled = measure.disabled = !character;
      }
    }
  });

  unload.addEventListener('click', () => {
    removeCharacter();
    status.value = '已卸載角色。';
    update();
  });
  measure.addEventListener('click', () => {
    if (!character || loading || measuring || lost) return;
    measure.disabled = true;
    metrics.value = '量測中…';
    frames.length = 0;
    previousFrame = 0;
    sampleStarted = performance.now();
    measuring = true;
    raf = requestAnimationFrame(tick);
  });
  for (const control of [mode, view, width, cut, front]) control.addEventListener('input', update);
  quality.addEventListener('input', resize);
  angle.addEventListener('input', () => {
    if (character) character.actor.rotation.y = T.MathUtils.degToRad(Number(angle.value));
    renderer.shadowMap.needsUpdate = true;
    update();
  });
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && measuring) {
      finishSample();
      metrics.value = '量測已中止。切回此頁可重新量測。';
    }
  });
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    lost = true;
    finishSample();
    filePicker.disabled = unload.disabled = true;
    status.value = '圖形環境已中斷。請重新整理並重新選擇 GLB。';
  });
  window.addEventListener('pagehide', event => {
    finishSample();
    if (event.persisted) return;
    disposed = true;
    observer.disconnect();
    removeCharacter();
    disposeTree(scene);
    sun.shadow.dispose();
    renderer.dispose();
  });
  resize();
  if (params.has('capture')) {
    const captureMode = params.get('mode');
    const captureView = params.get('view');
    if ([...mode.options].some(option => option.value === captureMode)) mode.value = captureMode!;
    if ([...view.options].some(option => option.value === captureView)) view.value = captureView!;
    const captureFront = params.get('front');
    if ([...front.options].some(option => option.value === captureFront)) front.value = captureFront!;
    const captureAngle = params.get('angle');
    if ([...angle.options].some(option => option.value === captureAngle)) angle.value = captureAngle!;
  }
  if (params.has('measure')) Object.assign(window, {
    integrationProbe: snapshot,
    integrationFrame: () => { render(); return canvas.toDataURL('image/png'); },
  });
  document.body.dataset.ready = 'true';
}

try {
  launch();
} catch (error) {
  filePicker.disabled = true;
  status.value = error instanceof Error ? error.message : '渲染器啟動失敗。';
}
