import * as T from 'three';
import { facePolish, loadReviewModel, loadV12Mask, readBangsKey, readShapeKey } from '../character-integration-lab/convergence';
import { makeMangaVariant } from '../character-integration-lab/manga';

const names = ['Idle', 'Walk', 'Run', 'Sword Attack', 'Dash', 'Victory'] as const;
type Motion = typeof names[number];
const isGait = (motion: Motion): motion is 'Walk' | 'Run' => motion === 'Walk' || motion === 'Run';
// Cumulative backward travel of the alternating left/right stance ankle in
// the corrected in-place GLB, sampled at 1/32-cycle intervals before scaling.
const stanceTravel = {
  Walk: [0,.0053,.0163,.0329,.0546,.0809,.1109,.1433,.1769,.2103,.242,.2708,.2956,.3158,.331,.3408,.3451,.3504,.3615,.3781,.3998,.4261,.456,.4885,.5221,.5554,.5871,.6159,.6408,.661,.6761,.6859,.6903],
  Run: [0,.006,.0192,.0402,.0683,.1034,.1442,.1892,.2364,.2833,.3276,.3675,.4013,.4285,.4484,.4615,.4674,.4703,.4838,.5045,.5328,.5678,.6086,.6536,.7008,.7477,.7921,.8319,.8658,.8928,.9129,.9258,.932],
};
function advanceGait(motion: 'Walk' | 'Run', phase: number, distance: number) {
  if (distance <= 0) return phase;
  const travel = stanceTravel[motion];
  const segments = travel.length - 1;
  const sample = (phase % 1) * segments;
  const low = Math.min(segments - 1, Math.floor(sample));
  const at = T.MathUtils.lerp(travel[low], travel[low + 1], sample - low);
  const target = (at + distance) % travel[segments];
  const high = travel.findIndex(value => value > target);
  const f = (target - travel[high - 1]) / (travel[high] - travel[high - 1]);
  return (high - 1 + f) / segments;
}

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
  const bones = mesh.skeleton.bones;
  const makePose = () => bones.map(bone => ({
    position: bone.position.clone(), rotation: bone.quaternion.clone(), scale: bone.scale.clone(),
  }));
  const previousPose = makePose(), sampledPose = makePose();
  function capturePose(pose: typeof previousPose) {
    bones.forEach((bone, i) => {
      pose[i].position.copy(bone.position);
      pose[i].rotation.copy(bone.quaternion);
      pose[i].scale.copy(bone.scale);
    });
  }
  let poseOverlay = false;
  let blendFrom: Motion | 'sampledPose' = 'Idle';
  let blendDuration = 0, blended = 1;
  const feet = ['FootL','FootR'].map(name =>
    bones.find(bone => bone.name === name || bone.name === name.replace(/([LR])$/, '.$1')));
  const footWorld = new T.Vector3();
  const footHistory = [new T.Vector3(), new T.Vector3()];
  const turnAnchor = new T.Vector3();
  const turnOffset = new T.Vector3();
  const targetOffset = new T.Vector3();
  let historyReady = false;
  let turnFoot: number | undefined;
  let stepElapsed = 0;
  let handoffElapsed: number | undefined;
  let firstSupport: number | undefined;
  let outgoing: number | undefined;
  const outgoingAnchor = new T.Vector3();
  const stepTarget = new T.Vector3();
  let plantIndex: number | undefined;
  let plantStrength = 0;
  const plantAnchor = new T.Vector3();
  const hipPosition = new T.Vector3(), kneePosition = new T.Vector3(), anklePosition = new T.Vector3();
  const ankleTarget = new T.Vector3(), kneeTarget = new T.Vector3();
  const axis = new T.Vector3(), bend = new T.Vector3();
  const sourceDirection = new T.Vector3(), targetDirection = new T.Vector3();
  const sourceRotation = new T.Quaternion(), parentRotation = new T.Quaternion(), correction = new T.Quaternion();
  const shoeRotation = new T.Quaternion();

  function alignJoint(bone: T.Bone, start: T.Vector3, from: T.Vector3, to: T.Vector3) {
    sourceDirection.subVectors(from, start).normalize();
    targetDirection.subVectors(to, start).normalize();
    correction.setFromUnitVectors(sourceDirection, targetDirection);
    bone.getWorldQuaternion(sourceRotation);
    bone.parent!.getWorldQuaternion(parentRotation);
    bone.quaternion.copy(parentRotation.invert().multiply(correction).multiply(sourceRotation));
    bone.updateMatrixWorld(true);
  }

  function plantFoot(foot: T.Bone, anchor: T.Vector3, strength: number, reach = .16, vertical = .045) {
    const knee = foot.parent, hip = knee?.parent;
    if (!(knee instanceof T.Bone) || !(hip instanceof T.Bone) || !hip.parent) return;
    hip.getWorldPosition(hipPosition);
    knee.getWorldPosition(kneePosition);
    foot.getWorldPosition(anklePosition);
    const thigh = hipPosition.distanceTo(kneePosition), shin = kneePosition.distanceTo(anklePosition);
    if (thigh < .01 || shin < .01) return;
    // Keep the sampled knee bend plane and both existing limb lengths.
    ankleTarget.copy(anchor);
    ankleTarget.y = T.MathUtils.clamp(anchor.y, anklePosition.y - vertical, anklePosition.y + vertical);
    targetDirection.subVectors(ankleTarget, anklePosition).clampLength(0, reach).multiplyScalar(strength);
    ankleTarget.copy(anklePosition).add(targetDirection);
    axis.subVectors(ankleTarget, hipPosition);
    const length = T.MathUtils.clamp(axis.length(), Math.abs(thigh - shin) + .005, thigh + shin - .005);
    axis.normalize();
    ankleTarget.copy(hipPosition).addScaledVector(axis, length);
    bend.subVectors(kneePosition, hipPosition);
    bend.addScaledVector(axis, -bend.dot(axis));
    if (bend.lengthSq() < 1e-6) return;
    bend.normalize();
    const along = (thigh * thigh - shin * shin + length * length) / (2 * length);
    kneeTarget.copy(hipPosition).addScaledVector(axis, along)
      .addScaledVector(bend, Math.sqrt(Math.max(0, thigh * thigh - along * along)));
    foot.getWorldQuaternion(shoeRotation);
    alignJoint(hip, hipPosition, kneePosition, kneeTarget);
    knee.getWorldPosition(kneePosition);
    foot.getWorldPosition(anklePosition);
    alignJoint(knee, kneePosition, anklePosition, ankleTarget);
    knee.getWorldQuaternion(parentRotation);
    foot.quaternion.copy(parentRotation.invert().multiply(shoeRotation));
  }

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
    animate(next: Motion, event: number, delta: number, at?: number, gaitDistance?: number, pivot = false) {
      if (next !== current || event !== serial) {
        const previous = actions.get(current)!;
        const action = actions.get(next)!;
        const gaitPhase = isGait(current) && isGait(next)
          ? previous.time / previous.getClip().duration : 0;
        // Blend from the pose already on screen, even if a prior blend was interrupted.
        // This keeps one mixer action and avoids restarting fades above total weight one.
        capturePose(previousPose);
        poseOverlay = false;
        blendFrom = blended < 1 || previous === action ? 'sampledPose' : current;
        blendDuration = at === undefined ? .12 : .04;
        blended = 0;
        previous.stop();
        action.reset().setEffectiveWeight(1).setEffectiveTimeScale(1).play();
        if (gaitPhase > 0) action.time = gaitPhase * action.getClip().duration;
        current = next;
        serial = event;
        seen.add(current);
      }
      const active = actions.get(current)!;
      // Mixer time advances the blend, but the combat clock owns the sampled pose.
      // Sampling with the action paused also avoids crossing LoopOnce before
      // correcting the time on a slow frame.
      const distanceDriven = gaitDistance !== undefined && isGait(current);
      active.paused = at !== undefined || distanceDriven;
      const duration = active.getClip().duration;
      if (at !== undefined) {
        active.time = T.MathUtils.clamp(at, 0, duration - .0001);
      } else if (gaitDistance !== undefined && isGait(current)) {
        active.time = advanceGait(current, active.time / duration, gaitDistance / actor.scale.x) * duration;
      }
      if (poseOverlay) {
        // Three skips identical channels between mixer samples. Restore the
        // raw sample so those channels cannot retain a previous visual overlay.
        bones.forEach((bone, i) => {
          bone.position.copy(sampledPose[i].position);
          bone.quaternion.copy(sampledPose[i].rotation);
          bone.scale.copy(sampledPose[i].scale);
        });
        poseOverlay = false;
      }
      const step = Math.min(.05, Math.max(0, delta));
      mixer.update(step);
      if (blended < 1) {
        blended = Math.min(1, blended + step / blendDuration);
        if (blended < 1) {
          capturePose(sampledPose);
          poseOverlay = true;
          bones.forEach((bone, i) => {
            bone.position.lerp(previousPose[i].position, 1 - blended);
            bone.quaternion.slerp(previousPose[i].rotation, 1 - blended);
            bone.scale.lerp(previousPose[i].scale, 1 - blended);
          });
        }
      }
      phase = active.time;
      actor.position.set(0, 0, 0);
      root.updateMatrixWorld(true);
      if (pivot && historyReady && firstSupport === undefined && step > 0) {
        firstSupport = footHistory[0].y <= footHistory[1].y ? 0 : 1;
        turnFoot = firstSupport;
        turnAnchor.copy(footHistory[turnFoot]);
        outgoing = handoffElapsed = undefined;
        stepElapsed = 0;
      }
      if (firstSupport !== undefined) {
        stepElapsed += step;
        const incoming = 1 - firstSupport;
        if (handoffElapsed !== undefined) handoffElapsed += step;
        const contactReady = footHistory[incoming].y - footHistory[firstSupport].y < .065;
        if (outgoing === undefined && handoffElapsed !== undefined && handoffElapsed >= .05 &&
          (contactReady || handoffElapsed >= .095)) {
          outgoing = firstSupport;
          outgoingAnchor.copy(footHistory[outgoing]);
          turnFoot = incoming;
          turnAnchor.copy(footHistory[incoming]);
        }
        if (stepElapsed >= (handoffElapsed !== undefined ? .265 : .165) || at !== undefined && next !== 'Sword Attack') {
          turnFoot = firstSupport = outgoing = handoffElapsed = undefined;
        }
      }
      if (turnFoot !== undefined && feet[turnFoot]) {
        feet[turnFoot]!.getWorldPosition(footWorld);
        // Bound the visual displacement around the lower ankle without moving
        // the authoritative root. Steady locomotion uses the in-clip stance map.
        targetOffset.subVectors(turnAnchor, footWorld).setY(0).clampLength(0, .34);
      } else targetOffset.set(0, 0, 0);
      targetOffset.sub(turnOffset).clampLength(0, step * (pivot ? 7 : at !== undefined ? 3.5 : 2.5));
      turnOffset.add(targetOffset);
      actor.position.copy(targetOffset.copy(turnOffset).applyAxisAngle(T.Object3D.DEFAULT_UP, -root.rotation.y));
      root.updateMatrixWorld(true);
      if (turnFoot !== undefined && feet[turnFoot] && handoffElapsed === undefined && step > 0) {
        feet[turnFoot]!.getWorldPosition(footWorld);
        // Only take a recovery step when the support ankle exceeds the
        // correction reach. A turn that keeps contact needs no extra step.
        if (Math.hypot(footWorld.x - turnAnchor.x, footWorld.z - turnAnchor.z) > .20) handoffElapsed = 0;
      }
      let lowest = Infinity;
      for (const i of sole) lowest = Math.min(lowest, mesh.localToWorld(mesh.getVertexPosition(i,sample)).y);
      floorDelta = T.MathUtils.clamp(root.position.y-lowest,-.10,.10);
      actor.position.y = floorDelta;
      residual = lowest + floorDelta - root.position.y;
      root.updateMatrixWorld(true);
      // Blend the constraint out instead of dropping a corrected ankle in a
      // single pose. A new action clears the gait constraint immediately.
      if (turnFoot !== undefined && turnFoot !== plantIndex) {
        plantIndex = turnFoot;
        plantAnchor.copy(turnAnchor);
        plantStrength = Math.min(1, step * 30);
      } else if (turnFoot !== undefined) {
        plantStrength = Math.min(1, plantStrength + step * 30);
      } else plantStrength = Math.max(0, plantStrength - step * 12);
      if (plantStrength > 0 && plantIndex !== undefined && feet[plantIndex]) {
        // Restore the clip's unmodified pose before the next mixer update.
        if (!poseOverlay) capturePose(sampledPose);
        poseOverlay = true;
        plantFoot(feet[plantIndex]!, plantAnchor, plantStrength, .19);
        root.updateMatrixWorld(true);
        if (firstSupport !== undefined && handoffElapsed !== undefined && outgoing === undefined && feet[1 - firstSupport]) {
          const arriving = feet[1 - firstSupport]!;
          arriving.getWorldPosition(stepTarget);
          stepTarget.y = turnAnchor.y;
          plantFoot(arriving, stepTarget, T.MathUtils.smoothstep(handoffElapsed, 0, .05), .22, .22);
          root.updateMatrixWorld(true);
        } else if (handoffElapsed !== undefined && outgoing !== undefined && feet[outgoing]) {
          const retiring = feet[outgoing]!;
          const lift = T.MathUtils.smoothstep(handoffElapsed, .035, .095);
          retiring.getWorldPosition(stepTarget);
          stepTarget.lerp(outgoingAnchor, 1 - T.MathUtils.smoothstep(handoffElapsed, .09, .185));
          stepTarget.y += .14 * lift * (1 - T.MathUtils.smoothstep(handoffElapsed, .125, .19));
          plantFoot(retiring, stepTarget, 1, .24, .2);
          root.updateMatrixWorld(true);
        }
        let correctedLowest = Infinity;
        for (const i of sole) correctedLowest = Math.min(correctedLowest, mesh.localToWorld(mesh.getVertexPosition(i, sample)).y);
        const adjust = T.MathUtils.clamp(root.position.y - correctedLowest, -.035, .035);
        floorDelta += adjust;
        actor.position.y = floorDelta;
        residual = correctedLowest + adjust - root.position.y;
        root.updateMatrixWorld(true);
      }
      feet.forEach((foot, i) => foot?.getWorldPosition(footHistory[i]));
      historyReady = feet.every(Boolean);
      hilt.getWorldPosition(hiltWorld);
      point.getWorldPosition(tipWorld);
    },
    probe() {
      return { motion: current, clipSeconds: phase, seen: [...seen], bones: mesh.skeleton.bones.length,
        morphs: [bangs.get(), polish.get()], weights: blended < 1
          ? { [blendFrom]: 1 - blended, [current]: blended } : { [current]: 1 },
        feet: { left: feet[0]?.getWorldPosition(footWorld).toArray(), right: feet[1]?.getWorldPosition(footWorld).toArray() },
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
