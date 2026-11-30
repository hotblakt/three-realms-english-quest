import * as T from 'three';
import { createForest, heightAt } from '../forest-3d-lab/environment';
import { groundContact } from '../forest-3d-lab/actors';
import { playerStart } from '../forest-3d-lab/rules';
import { disposeTree, readCharacter } from './asset';
import { makeMangaVariant } from './manga';
import { comparisonModes, eikuV10Sha256, loadReviewModel, readBangsKey, loadV12Mask, readShapeKey, facePolish } from './convergence';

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

const v12Review = import.meta.env.MODE === 'eiku-v12';
const premiumAnime = v12Review || import.meta.env.MODE === 'eiku-anime-v2';
const convergence = premiumAnime || import.meta.env.MODE === 'eiku-convergence';
const eiku = convergence || import.meta.env.MODE === 'eiku-premium';
const bangs = document.querySelector<HTMLSelectElement>('#bangs')!;
const polish = document.querySelector<HTMLSelectElement>('#polish')!;
const polishRow = document.querySelector<HTMLLabelElement>('#polish-row')!;
const bangsRow = document.querySelector<HTMLLabelElement>('#bangs-row')!;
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

if (convergence) {
  document.body.dataset.convergence = '';
  document.title = 'Three Realms · Eiku A/B/C/D';
  document.querySelector('h1')!.textContent = 'Eiku A/B/C/D';
  mode.replaceChildren(new Option('A · V1.0 原始', 'A'), new Option('B · V1.0 漫畫', 'B'),
    new Option('C · V1.1 漫畫', 'C'), new Option('D · V1.1 最佳化', 'D', true, true));
  if (premiumAnime) {
    document.title = 'Three Realms · Premium Anime Rendering 2.0';
    document.querySelector('h1')!.textContent = 'Eiku 漫畫渲染 2.0';
    mode.replaceChildren(new Option('D · 核准基準', 'D'), new Option('E · 漫畫渲染 2.0', 'E', true, true));
  }
  if (v12Review) {
    document.title = 'Three Realms · Eiku V1.2';
    document.querySelector('h1')!.textContent = 'Eiku V1.2 · D／E／F';
    mode.add(new Option('F · V1.2 正式遮罩', 'F', true, true));
  }
  view.options[0].textContent = '遊戲 Camera C';
  view.options[1].textContent = '全身特寫';
  status.value = '正在驗證私人模型…';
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
  // Match the gameplay camera's settled spawn target and clamp in the review.
  const center = convergence
    ? new T.Vector3(T.MathUtils.clamp(x + 1.25, -5.2, 4), 0.7, T.MathUtils.clamp(z - 1.7, -5.6, 4))
    : new T.Vector3(x + 1.25, 0.7, z - 1.7);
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
  let secondCharacter: typeof character;
  let secondVariant: typeof variant;
  let regionAtlas: Awaited<ReturnType<typeof loadV12Mask>> | undefined;
  let v12Polish: ReturnType<typeof readShapeKey> | undefined;
  let v12Bangs: ReturnType<typeof readShapeKey> | undefined;
  let bangsKey: ReturnType<typeof readBangsKey> | undefined;
  const modelRequest = new AbortController();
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
      stats: (secondCharacter?.actor.visible ? secondCharacter : character)?.stats ?? null,
      ...(convergence && { bangs: bangsKey?.get(), secondModel: secondCharacter?.stats ?? null,
        actorScale: character?.actor.scale.y, v11Scale: secondCharacter?.actor.scale.y }),
      ...(v12Review && { facePolish: v12Polish?.get(), v12Bangs: v12Bangs?.get() }),
      importMs, compileMs, firstDrawCpuMs,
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
    const newer = v12Review ? selected === 'F' : convergence && !premiumAnime && (selected === 'C' || selected === 'D');
    if (character && secondCharacter && character.actor.visible === newer) {
      character.actor.visible = !newer;
      secondCharacter.actor.visible = newer;
      renderer.shadowMap.needsUpdate = true;
    }
    bangsRow.hidden = !(newer || premiumAnime) || !bangsKey;
    polishRow.hidden = selected !== 'F' || !v12Polish;
    const active = newer ? secondVariant : variant;
    active?.setRefinement(convergence ? selected !== 'A' : eiku && selected === 'C',
      Number(front.value), selected === 'D' || selected === 'E' || selected === 'F', selected === 'E' || selected === 'F');
    active?.setMode(selected !== 'A', high(), Number(width.value), Number(cut.value), viewport);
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
    secondVariant?.dispose();
    regionAtlas?.dispose();
    regionAtlas = v12Polish = v12Bangs = undefined;
    secondCharacter?.dispose();
    secondVariant = secondCharacter = bangsKey = undefined;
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
      next = await readCharacter(file, eiku ? eikuV10Sha256 : undefined);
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

  async function loadComparison() {
    loading = true;
    mode.disabled = bangs.disabled = true;
    const started = performance.now();
    const results = await Promise.allSettled([
      premiumAnime ? Promise.resolve(undefined) : loadReviewModel('v10', modelRequest.signal),
      loadReviewModel('v11', modelRequest.signal),
      v12Review ? loadReviewModel('v12', modelRequest.signal) : undefined,
      v12Review ? loadV12Mask(modelRequest.signal) : undefined,
    ]);
    let installed = false;
    try {
      const [v10, v11, v12, mask] = results;
      if (v12.status === 'rejected') throw v12.reason;
      if (mask.status === 'rejected') throw mask.reason;
      if (v10.status === 'rejected') throw v10.reason;
      if (v11.status === 'rejected') throw v11.reason;
      if (disposed || lost) return;
      bangsKey = readBangsKey(v11.value.actor);
      if (v12.value) {
        v12Bangs = readBangsKey(v12.value.actor);
        v12Polish = readShapeKey(v12.value.actor, facePolish);
      }
      character = v10.value ?? v11.value;
      secondCharacter = v12.value ?? (premiumAnime ? undefined : v11.value);
      regionAtlas = mask.value;
      installed = true;
      variant = makeMangaVariant(character.actor, true, premiumAnime);
      secondVariant = secondCharacter && makeMangaVariant(secondCharacter.actor, true, true, regionAtlas?.texture);
      importMs = performance.now() - started;
      for (const model of [character, secondCharacter]) {
        if (!model) continue;
        const { actor } = model;
        actor.position.set(x, floor, z);
        actor.rotation.y = T.MathUtils.degToRad(Number(angle.value));
        scene.add(actor);
      }
      if (secondCharacter) secondCharacter.actor.visible = false;
      contact.visible = true;
      renderer.shadowMap.needsUpdate = true;
      for (const style of v12Review ? ['D', 'E', 'F'] : premiumAnime ? ['D', 'E'] : comparisonModes) {
        apply(style);
        const start = performance.now();
        await renderer.compileAsync(scene, camera());
        if (disposed || lost) return;
        compileMs[style] = performance.now() - start;
        const firstDraw = performance.now();
        render();
        firstDrawCpuMs[style] = performance.now() - firstDraw;
      }
      if (params.has('capture')) document.body.dataset.capture = '';
      status.value = v12Review ? 'V1.1／V1.2 已驗證 · 切換 D／E／F 比較' : premiumAnime ? 'V1.1 已驗證 · 切換 D／E 比較' : 'V1.0 與 V1.1 已驗證 · 點選 A/B/C/D 比較';
      document.body.dataset.models = 'verified';
      update();
    } catch (error) {
      if (!disposed && !lost) {
        status.value = error instanceof Error ? error.message : '私人模型載入失敗。';
        document.body.dataset.models = 'error';
      }
      if (character) removeCharacter();
      render();
    } finally {
      if (!installed) for (const result of results) if (result.status === 'fulfilled') result.value?.dispose();
      loading = false;
      if (!disposed && !lost) {
        mode.disabled = bangs.disabled = measure.disabled = !character;
      }
    }
  }

  polish.addEventListener('input', () => {
    v12Polish?.set(Number(polish.value));
    renderer.shadowMap.needsUpdate = true;
    update();
  });
  bangs.addEventListener('input', () => {
    bangsKey?.set(Number(bangs.value));
    v12Bangs?.set(Number(bangs.value));
    renderer.shadowMap.needsUpdate = true;
    update();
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
    const yaw = T.MathUtils.degToRad(Number(angle.value));
    if (character) character.actor.rotation.y = yaw;
    if (secondCharacter) secondCharacter.actor.rotation.y = yaw;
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
    modelRequest.abort();
    status.value = convergence ? '圖形環境已中斷。請重新開啟此頁。' : '圖形環境已中斷。請重新整理並重新選擇 GLB。';
  });
  window.addEventListener('pagehide', event => {
    finishSample();
    if (event.persisted) return;
    disposed = true;
    modelRequest.abort();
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
  if (convergence) void loadComparison();
}

try {
  launch();
} catch (error) {
  filePicker.disabled = true;
  status.value = error instanceof Error ? error.message : '渲染器啟動失敗。';
}
