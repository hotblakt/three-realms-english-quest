import * as T from 'three';
import { facePolish, loadReviewModel, loadV12Mask, readBangsKey, readShapeKey } from '../character-integration-lab/convergence';
import { makeMangaVariant } from '../character-integration-lab/manga';

const names = ['Idle', 'Walk', 'Run', 'Sword Attack', 'Dash', 'Victory'] as const;
type Motion = typeof names[number];

export async function loadOfficialEiku(signal: AbortSignal) {
  const [asset, atlas] = await Promise.allSettled([loadReviewModel('rig', signal), loadV12Mask(signal)]);
  if (asset.status === 'fulfilled' && atlas.status === 'fulfilled') {
    try { return createEiku(asset.value, atlas.value); }
    catch (error) { asset.value.dispose(); atlas.value.dispose(); throw error; }
  }
  if (asset.status === 'fulfilled') asset.value.dispose();
  if (atlas.status === 'fulfilled') atlas.value.dispose();
  throw asset.status === 'rejected' ? asset.reason : atlas.status === 'rejected' ? atlas.reason : new Error('影空載入失敗。');
}

function createEiku(asset: Awaited<ReturnType<typeof loadReviewModel>>, atlas: Awaited<ReturnType<typeof loadV12Mask>>) {
  const { actor, animations } = asset;
  const meshes: T.SkinnedMesh[] = [];
  actor.traverse(object => { if (object instanceof T.SkinnedMesh) meshes.push(object); });
  const [mesh] = meshes;
  const socket = actor.getObjectByName('WeaponSocketR') ?? actor.getObjectByName('WeaponSocket.R');
  const clips = new Map(animations.map(clip => [clip.name, clip]));
  if (meshes.length !== 1 || mesh.skeleton.bones.length !== 27 || !socket ||
      !mesh.geometry.hasAttribute('uv') || !names.every(name => clips.has(name))) {
    throw new Error('正式影空缺少骨架、武器掛點、UV 或動作。');
  }
  const bangs = readBangsKey(actor);
  const polish = readShapeKey(actor, facePolish);
  const root = new T.Group();
  root.add(actor);
  mesh.frustumCulled = false;

  // Preview sword. The +Y axis of the exported Blender socket points down the grip.
  const weapon = new T.Group();
  weapon.scale.setScalar(.48);
  const steel = new T.MeshStandardMaterial({ color: 0xbfd5ec, roughness: .43 });
  const grip = new T.MeshStandardMaterial({ color: 0x242238, roughness: .9 });
  const blade = new T.Mesh(new T.BoxGeometry(.086, .58, .026), steel);
  blade.position.y = -.44;
  const tip = new T.Mesh(new T.ConeGeometry(.044, .13, 4), steel);
  tip.position.y = -.795;
  tip.rotation.x = Math.PI;
  const handle = new T.Mesh(new T.CylinderGeometry(.026, .026, .19, 7), grip);
  const guard = new T.Mesh(new T.BoxGeometry(.18, .036, .066), steel);
  guard.position.y = -.145;
  const hilt = new T.Object3D(), point = new T.Object3D();
  point.position.y = -.86;
  weapon.add(blade, tip, handle, guard, hilt, point);

  const mixer = new T.AnimationMixer(actor);
  const actions = new Map(names.map(name => {
    const action = mixer.clipAction(clips.get(name)!);
    if (name === 'Sword Attack' || name === 'Dash' || name === 'Victory') {
      action.setLoop(T.LoopOnce, 1);
      action.clampWhenFinished = true;
    }
    return [name, action] as const;
  }));
  let current: Motion = 'Idle', serial = -1, phase = 0;
  const seen = new Set<Motion>(['Idle']);
  actions.get(current)!.play();
  mixer.update(0);
  root.updateMatrixWorld(true);

  // Cache candidates from the lowest rest vertices and sample the deformed feet.
  // Correction is vertical only. Game movement and collision remain authoritative.
  const sample = new T.Vector3(), hiltWorld = new T.Vector3(), tipWorld = new T.Vector3();
  const vertices = mesh.geometry.getAttribute('position').count;
  const sole = Array.from({ length: vertices }, (_, i) => ({
    i, y: mesh.localToWorld(mesh.getVertexPosition(i, sample)).y,
  })).sort((a,b) => a.y-b.y).slice(0,128).map(({i}) => i);
  let floorDelta = 0, residual = 0;
  const paint = makeMangaVariant(actor, true, true, atlas.texture, true);
  const outline = mesh.children.find(child => child instanceof T.SkinnedMesh) as T.SkinnedMesh | undefined;
  if (!outline || outline.skeleton !== mesh.skeleton || outline.morphTargetInfluences !== mesh.morphTargetInfluences) {
    paint.dispose();
    throw new Error('影空蒙皮輪廓沒有共用骨架與形狀鍵。');
  }
  socket.add(weapon);
  return {
    root, weapon, bladeParts: [blade,tip,guard],
    style(high: boolean, width: number, viewport: T.Vector2) {
      paint.setRefinement(true,90,true,true);
      paint.setMode(true,high,width,.22,viewport);
    },
    animate(next: Motion, event: number, delta: number, at?: number) {
      if (next !== current || event !== serial) {
        const previous = actions.get(current)!;
        const action = actions.get(next)!;
        if (previous !== action) previous.fadeOut(at === undefined ? .12 : .04);
        action.reset().setEffectiveWeight(1).setEffectiveTimeScale(1).play();
        if (previous !== action) action.fadeIn(at === undefined ? .12 : .04);
        current = next;
        serial = event;
        seen.add(current);
      }
      const active = actions.get(current)!;
      // Evaluate combat poses from the game clock, including during hit stop.
      if (at !== undefined) {
        active.paused = false;
        active.time = T.MathUtils.clamp(at, 0, active.getClip().duration - .0001);
      }
      mixer.update(Math.min(.05, Math.max(0, delta)));
      if (at !== undefined) {
        active.paused = false;
        active.time = T.MathUtils.clamp(at, 0, active.getClip().duration - .0001);
        mixer.update(0);
      }
      phase = active.time;
      actor.position.y = 0;
      root.updateMatrixWorld(true);
      let lowest = Infinity;
      for (const i of sole) lowest = Math.min(lowest, mesh.localToWorld(mesh.getVertexPosition(i,sample)).y);
      floorDelta = T.MathUtils.clamp(root.position.y-lowest,-.10,.10);
      actor.position.y = floorDelta;
      residual = lowest + floorDelta - root.position.y;
      root.updateMatrixWorld(true);
      hilt.getWorldPosition(hiltWorld);
      point.getWorldPosition(tipWorld);
    },
    probe() {
      return { motion: current, clipSeconds: phase, seen: [...seen], bones: mesh.skeleton.bones.length,
        morphs: [bangs.get(), polish.get()], weights: Object.fromEntries([...actions].filter(([,action]) =>
          action.isScheduled() && action.enabled && action.getEffectiveWeight()>.001).map(([name,action])=>[name,action.getEffectiveWeight()])),
        outline: outline.visible, footCorrection: floorDelta,
        footResidual: residual, hilt: hiltWorld.toArray(), tip: tipWorld.toArray(), socket: socket.name };
    },
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(actor);
      paint.dispose();
      asset.dispose();
      atlas.dispose();
    },
  };
}
export type OfficialEiku = Awaited<ReturnType<typeof loadOfficialEiku>>;
