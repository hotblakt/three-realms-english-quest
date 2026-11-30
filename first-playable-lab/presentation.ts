import * as T from 'three';
import { createArt } from '../environment-art-lab/art';
import { createForest, heightAt } from '../forest-3d-lab/environment';
import { groundContact, makeSpirit, makeTraveler } from '../forest-3d-lab/actors';
import { playerStart } from '../forest-3d-lab/rules';
import { makeMangaVariant } from '../character-integration-lab/manga';
import { combatV2Enemies, swordStages } from '../src/forest-v3/domain/combatV2';
import type { AttackWindow, Point } from '../src/forest-v3/domain/contracts';
import { makeAdventureLook } from './adventure-look';
import { samplePose } from './experimental/pose';
import type { VisualProfile } from './visual-profile';
import type { OfficialEiku } from './official-eiku';
import type { Frame } from '../labs/forest-9b1/game.js';

const angle = .49;
const right = new T.Vector3(Math.cos(angle), 0, -Math.sin(angle));
const forward = new T.Vector3(Math.sin(angle), 0, Math.cos(angle));
const anchor = new T.Vector3(-3.50, 0, 1.80);
const pixels = 87;
export function stagePosition(point: Point, target = new T.Vector3()) {
  target.copy(anchor).addScaledVector(right,(point.x-280)/pixels).addScaledVector(forward,(point.y-167)/pixels);
  target.y = heightAt(target.x,target.z);
  return target;
}

function clearing(x:number,z:number) {
  const dx = x - anchor.x, dz = z - anchor.z;
  return Math.abs(dx*right.x+dz*right.z)<3.48 && Math.abs(dx*forward.x+dz*forward.z)<1.85;
}

const heading: Record<string, Point> = {
  east:{x:1,y:0}, west:{x:-1,y:0}, north:{x:0,y:-1}, south:{x:0,y:1},
};
const worldDirection = ({x,y}:Point) => Math.atan2(right.x*x+forward.x*y,right.z*x+forward.z*y);
function markers(scene:T.Scene) {
  const pool = Array.from({length:16}, () => {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(new Float32Array(3*3*24),3).setUsage(T.DynamicDrawUsage));
    const mesh = new T.Mesh(geo,new T.MeshBasicMaterial({
      color:0xffbd62,transparent:true,opacity:.55,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,
    }));
    mesh.visible = false;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  });
  let cursor = 0;
  const origin = new T.Vector3();
  return {
    reset() { cursor = 0; for (const mesh of pool) mesh.visible = false; },
    draw(origin2:Point, direction:Point, shape:AttackWindow['shape'], color:number, opacity:number) {
      const mesh = pool[cursor++];
      if (!mesh) return;
      const data = mesh.geometry.getAttribute('position');
      let n = 0;
      function vertex(x:number,z:number) { data.setXYZ(n++,x,0,z); }
      const range = shape.range/pixels;
      if (shape.kind !== 'sector') {
        const side = shape.halfWidth/pixels;
        vertex(0,-side); vertex(range,-side); vertex(range,side);
        vertex(0,-side); vertex(range,side); vertex(0,side);
      } else {
        const spread = T.MathUtils.degToRad(shape.degrees)/2;
        for(let i=0;i<24;i++) {
          const a=-spread+2*spread*i/24, b=-spread+2*spread*(i+1)/24;
          vertex(0,0); vertex(Math.cos(a)*range,Math.sin(a)*range); vertex(Math.cos(b)*range,Math.sin(b)*range);
        }
      }
      data.needsUpdate = true;
      mesh.geometry.setDrawRange(0,n);
      mesh.position.copy(stagePosition(origin2,origin));
      mesh.position.y=.092;
      mesh.rotation.y = worldDirection(direction)-Math.PI/2;
      mesh.material.color.setHex(color);
      mesh.material.opacity=opacity;
      mesh.visible=true;
    },
  };
}

export function createPresentation(canvas:HTMLCanvasElement, quality:HTMLSelectElement, readout:HTMLOutputElement, after = false,
  product?: { visual: VisualProfile; experimentalAnimation: boolean }, official?: OfficialEiku) {
  const context=canvas.getContext('webgl2',{alpha:false,antialias:product?.visual.antialias ?? !after,powerPreference:'high-performance'});
  if(!context) return null;
  const renderer=new T.WebGLRenderer({canvas,context});
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.22;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const scene=new T.Scene();
  scene.background=new T.Color(0x90a99e);
  scene.fog=new T.FogExp2(0x8caaa1,.045);
  const ambient=new T.HemisphereLight(0xc6e3ef,0x423924,2.1);
  const key=new T.DirectionalLight(0xffdb9d,2.45);
  key.target.position.set(-1,0,-1);
  key.castShadow=true;
  Object.assign(key.shadow.camera,{left:-9,right:9,top:9,bottom:-9,near:.5,far:29});
  key.shadow.bias=-.00035;
  key.shadow.normalBias=.055;
  key.shadow.mapSize.set(768,768);
  scene.add(ambient,key,key.target);
  let environment:ReturnType<typeof createArt>|undefined;
  createForest(scene,parts=>{
    for(const obstacle of parts.obstacles) if(clearing(obstacle.position.x,obstacle.position.z)) obstacle.visible=false;
    environment=createArt(scene,parts,ambient,key,clearing);
  })(0,false);
  const traveler=official ? undefined : makeTraveler(scene);
  const hero=official ?? traveler!;
  if (official) scene.add(hero.root);
  const foes=Array.from({length:2},()=>makeSpirit(scene));
  // A separate armor silhouette identifies the boss while retaining the procedural spirit rig.
  const shell = new T.Group();
  const shellMat = new T.MeshStandardMaterial({color:0x385c40});
  const plateGeo = new T.DodecahedronGeometry(.27,0);
  for(const side of [-1,1]) {
    const plate=new T.Mesh(plateGeo,shellMat);
    plate.position.set(side*.29,.06,-.03);
    plate.scale.set(.72,1.20,1.05);
    shell.add(plate);
  }
  foes[0].body.add(shell);
  const look=product ? makeAdventureLook(hero,scene,!!official) : undefined;
  look?.equip(false);
  const painters=[...(traveler ? [traveler] : []),...foes].map(({root})=>makeMangaVariant(root));
  // Combatants move over a cached static shadow map. Their contact decals follow each frame.
  for(const {root} of [hero,...foes]) root.traverse(object=>{if(object instanceof T.Mesh) object.castShadow=false;});
  const contacts=groundContact(scene);
  const groundMarker=markers(scene);
  const orb=new T.IcosahedronGeometry(.115,0);
  const glow=new T.MeshBasicMaterial({color:0x83e9ef});
  const bolts=Array.from({length:8},()=>{
    const mesh=new T.Mesh(orb,glow);
    scene.add(mesh); mesh.visible=false; return mesh;
  });
  const healthFill=new T.MeshBasicMaterial({color:0xeab866,depthTest:false});
  const healthBack=new T.MeshBasicMaterial({color:0x1e2927,depthTest:false});
  const hpGeometry=new T.PlaneGeometry(1,.081);
  const health=foes.map(()=>{
    const fill=new T.Mesh(hpGeometry,healthFill), back=new T.Mesh(hpGeometry,healthBack);
    const root=new T.Group();
    root.add(back,fill); fill.renderOrder=3; back.renderOrder=2; scene.add(root);
    return { root,fill };
  });
  const hitMaterial=new T.MeshBasicMaterial({color:0xffce79});
  const hits=Array.from({length:6},()=>{
    const mesh = new T.Mesh(orb,hitMaterial);
    mesh.visible=false; scene.add(mesh); return mesh;
  });
  const camera=new T.PerspectiveCamera(32,1,.15,70);
  const elevation=.48;
  const distance=3.2/Math.tan(T.MathUtils.degToRad(16))*Math.cos(elevation)/Math.cos(.77);
  const center=new T.Vector3(playerStart.x+1.25,.7,playerStart.z-1.7);
  camera.position.copy(center).addScaledVector(forward,Math.cos(elevation)*distance);
  camera.position.y+=Math.sin(elevation)*distance;
  camera.lookAt(center);
  camera.updateMatrixWorld(true);
  const screenRight = new T.Vector3(1,0,0).applyQuaternion(camera.quaternion);
  const playerScreen = new T.Vector3(), playerEdge = new T.Vector3(), playerHead = new T.Vector3();
  const barScreen = new T.Vector3(), barEdge = new T.Vector3();
  function placeHealthBar(position: T.Vector3) {
    // The billboard can cover Eiku's silhouette at melee distance. Move the
    // whole cue just above the player at the enemy's original projected depth.
    playerScreen.copy(hero.root.position).y += .20;
    playerHead.copy(hero.root.position).y += 1.82;
    playerEdge.copy(playerScreen).addScaledVector(screenRight,.48);
    playerScreen.project(camera); playerHead.project(camera); playerEdge.project(camera);
    barScreen.copy(position).project(camera);
    barEdge.copy(position).addScaledVector(screenRight,.55).project(camera);
    const halfWidth = Math.abs(playerEdge.x-playerScreen.x)+Math.abs(barEdge.x-barScreen.x);
    if (Math.abs(barScreen.x-playerScreen.x) < halfWidth &&
      barScreen.y >= playerScreen.y-.025 && barScreen.y <= playerHead.y+.025) {
      const y = playerHead.y+.055;
      if (y < .95) {
        barScreen.y = y;
        position.copy(barScreen.unproject(camera));
      }
    }
  }
  const viewport=new T.Vector2();
  const old=new T.Vector3(), location=new T.Vector3();
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let lastAnimationClock=-1, victoryMotionAt=0, locomotionMs=0;
  let gaitMotion: 'Idle' | 'Walk' | 'Run' = 'Idle';
  let dirty=true, lastMode='', lastQuality='', count=0;
  const frameTimes:number[]=[];
  let latest:Frame|undefined;
  let rafMs=0, gait=0, poseHoldUntil=0, lastHit=0, poseAttack=0;
  function resize() {
    const bounds=canvas.getBoundingClientRect();
    viewport.set(Math.max(1,bounds.width),Math.max(1,bounds.height));
    const high=quality.value==='high';
    renderer.setPixelRatio(Math.min(devicePixelRatio||1,high?(product?.visual.highDpr ?? (after?1:1.4)):.85));
    renderer.setSize(viewport.x,viewport.y,false);
    renderer.shadowMap.enabled=high;
    renderer.shadowMap.needsUpdate=true;
    environment?.set(true,high);
    for(const [index,paint] of painters.entries()) paint.setMode(true,high,(after && index>=(traveler ? 1 : 0) && !product?.visual.enemyOutline) ? 0 : 1.8,.22,viewport);
    camera.aspect=viewport.x/viewport.y;
    camera.updateProjectionMatrix();
    dirty=true;
  }
  const observer=new ResizeObserver(resize);
  observer.observe(canvas);
  quality.addEventListener('input',resize);
  resize();
  let locomotionYaw: number | undefined;
  function draw(frame:Frame) {
    latest=frame;
    const {battle,clock,delta,effects,warnings,mode,adventure}=frame;
    const exploring=mode==='explore';
    const victory=mode==='victory';
    const ageOfReward=adventure?.rewardAt===undefined ? Infinity : clock-adventure.rewardAt;
    if (victory && mode!==lastMode) victoryMotionAt=clock;
    const victoryAge=clock-victoryMotionAt;
    const victoryMotion=!!official && victory && victoryAge<1700;
    const celebratory=victory && ageOfReward<850 && !motion.matches;
    if(mode===lastMode && mode!=='fight' && !exploring && !celebratory && !victoryMotion && !look?.pulse.visible && !dirty) return;
    const modeChanged = mode !== lastMode;
    if(modeChanged || lastQuality!==quality.value) {
      frameTimes.length=0;
      lastMode=mode;
      lastQuality=quality.value;
      gait=poseHoldUntil=lastHit=poseAttack=0;
    }
    dirty=false;
    groundMarker.reset();
    const player=exploring && adventure?.position ? adventure.position :
      victory ? {x:180,y:165} : battle?.playerPosition ?? {x:180,y:140};
    old.copy(hero.root.position);
    stagePosition(player,hero.root.position);
    hero.root.rotation.y=worldDirection(victory ? heading.south : after ? frame.facingVector : heading[frame.facing]??heading.east);
    const action = after ? effects.filter(effect=>effect.type==='ActionStarted').at(-1) : undefined;
    const attack=after ? action?.action==='dodge'?undefined:action :
      effects.filter(effect=>effect.type==='ActionStarted').find(effect=>effect.action!=='dodge');
    const age = action && battle ? battle.now-action.atMs : 0;
    const dash=after ? action?.action==='dodge' && age<160 :
      effects.some(effect=>effect.type==='ActionStarted' && effect.action==='dodge');
    const distanceMoved=old.distanceTo(hero.root.position);
    const stride=after ? Math.min(1,distanceMoved*pixels*1000/(Math.max(1,delta)*123)) : distanceMoved**2>.000007?1:0;
    const strike=attack?.action==='sword' ? swordStages[(attack.stage??1)-1] : undefined;
    if (after && action && (dash || (strike && age<strike.windup+strike.active))) {
      hero.root.rotation.y=worldDirection(action.facing);
    }
    if (official) {
      // Exported Eiku faces +X; the arena yaw convention faces +Z.
      const targetYaw = hero.root.rotation.y - Math.PI / 2;
      const advanced = clock !== lastAnimationClock;
      const step = advanced ? delta / 1000 : 0;
      lastAnimationClock = clock;
      const gaitDistance = advanced && !modeChanged && (mode === 'fight' || exploring)
        ? Math.hypot(hero.root.position.x-old.x, hero.root.position.z-old.z) : 0;
      if (advanced || modeChanged) {
        const gaitStride = gaitDistance*pixels*1000/(Math.max(1,delta)*123);
        locomotionMs = gaitStride>.06 && !dash ? locomotionMs+step*1000 : 0;
        gaitMotion = gaitStride>.68 && locomotionMs>=160 ? 'Run' : gaitStride>.06 ? 'Walk' : 'Idle';
      }
      const actionPose = !!(action && (action.action === 'dodge' && age < 283 ||
        strike && age < strike.windup + strike.active + strike.recovery));
      const canTurn = !victory && (mode === 'fight' || exploring);
      let pivot = false;
      if (!canTurn || modeChanged || locomotionYaw === undefined) {
        locomotionYaw = targetYaw;
      } else {
        const yawDelta = Math.atan2(Math.sin(targetYaw - locomotionYaw), Math.cos(targetYaw - locomotionYaw));
        const turnStep = Math.min(.033, Math.max(0, step)) * (actionPose ? 34 : 24);
        if (strike && action && step > 0 && age < strike.windup + strike.active) {
          // Finish presentation alignment by the authoritative swing window.
          const remaining = strike.windup - age;
          const share = remaining <= 0 ? 1 : Math.min(1, step * 1000 / (remaining + step * 1000));
          locomotionYaw += yawDelta * share;
          pivot = Math.abs(yawDelta) > .35;
        } else {
          locomotionYaw += T.MathUtils.clamp(yawDelta, -turnStep, turnStep);
          pivot = !actionPose && Math.abs(yawDelta) > .35;
        }
      }
      hero.root.rotation.y = locomotionYaw;
      if (victory) official.animate('Victory',victoryMotionAt,step,victoryAge/1000);
      else if (action?.action === 'dodge' && age < 283) official.animate('Dash',action.atMs,step,age/1000);
      else if (strike && action && age < strike.windup+strike.active+strike.recovery) {
        // The first native swing retains its 0–45/45–125/125–235 ms event landmarks.
        // Other combo stages use the same archived swing mapped to their established windows.
        const clipMs = age < strike.windup ? 45*age/strike.windup :
          age < strike.windup+strike.active ? 45+80*(age-strike.windup)/strike.active :
          125+110*(age-strike.windup-strike.active)/strike.recovery;
        official.animate('Sword Attack',action.atMs,step,clipMs/1000,undefined,pivot);
      } else {
        // During refacing, do not drive a forward stride from backward or
        // sideways authoritative movement.
        const along = Math.cos(locomotionYaw) * (hero.root.position.x - old.x) -
          Math.sin(locomotionYaw) * (hero.root.position.z - old.z);
        official.animate(gaitMotion,0,step,undefined,pivot ? Math.max(0, along) : gaitDistance,pivot);
      }
      official.style(quality.value==='high',1.35,viewport);
    } else if (traveler && after) {
      if (!dash) gait+=distanceMoved*pixels/123;
      const contact=effects.filter(effect=>effect.type==='HitResolved' && effect.sourceId==='player' && effect.hpDelta<0).at(-1);
      if (!motion.matches && contact?.type==='HitResolved' && contact.until!==lastHit) {
        lastHit=contact.until;
        poseHoldUntil=clock+(contact.hpDelta < -1 ? 48 : 32);
        if (strike && action) poseAttack=.30+.55*Math.min(1,Math.max(0,contact.atMs-action.atMs-strike.windup)/strike.active);
      }
      if (dash || !strike || clock>=poseHoldUntil) {
        poseAttack=strike && age<strike.windup+strike.active+strike.recovery ?
          age<strike.windup ? .04+.24*age/strike.windup :
            age<strike.windup+strike.active ? .30+.55*(age-strike.windup)/strike.active : .88 :
          attack?.action==='windBlade' && age<190 ? Math.max(.001,age/190) : 0;
      }
      if (product?.experimentalAnimation && !motion.matches && (dash || (strike && attack?.stage===1))) {
        const pose=samplePose(dash ? 'dash' : 'slash',age,'candidate');
        traveler.applyPose(pose.joints,1,pose.torsoYaw,pose.pelvisYaw);
      } else traveler.move(gait,motion.matches || dash || victory ? 0 : stride,poseAttack,dash ? .95 : 0,delta/1000,true);
    } else if (traveler) {
      traveler.move(clock/1000,motion.matches?0:stride,attack?Math.max(.001,(clock+190-attack.until)/190):0,dash ? .7 : 0,delta/1000);
    }
    contacts[0].position.copy(hero.root.position); contacts[0].position.y+=.026;
    if (look) {
      look.equip(adventure?.guardian === true,victory);
      look.crystal.visible=exploring && !!adventure && !adventure.creek;
      if(look.crystal.visible && adventure) {
        stagePosition(adventure.find,look.crystal.position);
        look.crystal.position.y+=.54;
        look.crystal.rotation.y=clock*.002;
      }
      look.pulse.visible=celebratory;
      if(celebratory){
        look.pulse.position.copy(hero.root.position);
        look.pulse.position.y+=.075;
        look.pulse.scale.setScalar(1+ageOfReward/270);
        look.pulse.material.opacity=(1-ageOfReward/850)*.8;
      }
    }
    const state=exploring || victory ? [] : battle?.enemyState.filter(foe=>foe.health>0)??[];
    shell.visible=false;
    for(const [index,foe] of foes.entries()){
      const actor=state[index], bar=health[index];
      foe.root.visible=bar.root.visible=Boolean(actor);
      if(!actor) continue;
      const kind=actor.id.split(':')[0] as keyof typeof combatV2Enemies;
      const boss=kind==='mosswood-guardian', open=boss&&actor.phase==='recovery';
      if(boss) shell.visible=!open;
      stagePosition(actor.position,foe.root.position);
      foe.root.lookAt(hero.root.position.x,foe.root.position.y,hero.root.position.z);
      foe.root.scale.setScalar(boss?1.52:kind==='wind-seed'?.88:.72);
      foe.body.scale.set(open?1.23:1,open?.74:1,1);
      const recoil=after && !motion.matches && effects.some(effect=>effect.type==='HitResolved' &&
        effect.targetId===actor.id && effect.hpDelta<0 && effect.until-clock>175);
      const winding=after && actor.phase==='telegraph';
      foe.body.rotation.x=recoil ? -.26 : winding ? .22 : 0;
      foe.body.position.y=.72+(motion.matches?0:Math.sin(clock*.003+index)*.06);
      bar.root.position.copy(foe.root.position);bar.root.position.y+=boss?2.45:1.22;
      if (official) placeHealthBar(bar.root.position);
      bar.root.quaternion.copy(camera.quaternion);
      const fraction=actor.health/combatV2Enemies[kind].health;
      bar.fill.scale.x=T.MathUtils.clamp(fraction,0,1);
      bar.fill.position.x=(bar.fill.scale.x-1)/2;
    }
    contacts[1].visible=Boolean(state[0]);
    if (state[0]) {stagePosition(state[0].position,contacts[1].position);contacts[1].position.y+=.03;}
    if (!victory && !exploring) for(const warning of warnings.values()){
      if(battle && battle.now<warning.closesAt) {
        const active=after && battle.now>=warning.opensAt;
        groundMarker.draw(warning.origin,warning.facing,warning.shape,active?0xff6741:0xf19c4d,active?.76:.57);
      }
    }
    if(attack && (!after || (strike && age>=strike.windup && age<strike.windup+strike.active))) {
      groundMarker.draw(after?player:attack.origin,attack.facing,
        {kind:'sector',range:after?strike!.range:55,degrees:after?strike!.degrees:105},0xffe4a0,after?.55:.38);
    }
    if(dash) groundMarker.draw(player,after?action!.facing:heading[frame.facing]??heading.east,
      {kind:'strip',range:27,halfWidth:15},0x87e9ef,.32);
    const hitFrames=effects.filter(effect=>effect.type==='HitResolved');
    for(const [i,hit] of hits.entries()) {
      const effect=hitFrames[i];
      hit.visible=Boolean(effect);
      if(effect) {
        stagePosition(effect.origin,hit.position);
        hit.position.y+=.63;
        hit.scale.setScalar(after ? .4+(effect.until-clock)/160 : 1.25+(effect.until-clock)/210);
        if(after) hit.scale.y*=.43;
      }
    }
    const shots=exploring || victory ? [] : battle?.projectileState??[];
    for(const [i,mesh] of bolts.entries()){
      mesh.visible=Boolean(shots[i]);
      if(shots[i]) {stagePosition(shots[i].position,location);mesh.position.copy(location);mesh.position.y+=.45;}
    }
    const panel=document.getElementById('boss-note')!;
    const text=state.some(foe=>foe.id.startsWith('mosswood')&&foe.phase==='recovery')?'弱點打開！':'';
    if(panel.textContent!==text) panel.textContent=text;
    renderer.render(scene,camera);
    count++;
    if(mode==='fight' && delta>0) {
      frameTimes.push(rafMs||delta);
      if(frameTimes.length>90) frameTimes.shift();
    }
    if(count%20===0 || mode!=='fight') {
      const stats=probe();
      readout.value=`${official ? '影空 F' : '漫畫 C'} · ${quality.value==='high'?'High':'Low'} · ${stats.fps?.toFixed(0)??'—'} FPS`;
    }
  }
  function probe() {
    const sorted=[...frameTimes].sort((a,b)=>a-b);
    return {
      mode:lastMode, quality:quality.value, calls:renderer.info.render.calls, triangles:renderer.info.render.triangles,
      frameCount:count, samples:sorted.length,
      fps:sorted.length?1000*sorted.length/sorted.reduce((a,b)=>a+b,0):null,
      p50:sorted[Math.ceil(sorted.length*.5)-1]??null,p95:sorted[Math.ceil(sorted.length*.95)-1]??null,
      size:[canvas.width,canvas.height],
      visual: product?.visual,
      official: official?.probe(),
      equipped: latest?.adventure?.guardian ?? false,
      camera: { fov:camera.fov, position:camera.position.toArray(), target:center.toArray() },
    };
  }
  let lastTime=0, lastClock=-1;
  return {
    render(frame:Frame) {
      const now=performance.now();
      rafMs = lastTime && frame.clock-lastClock<100 ? now-lastTime : 0;
      lastTime=now;
      lastClock=frame.clock;
      draw(frame);
    },
    probe,
    capture() {
      if(latest) { dirty=true; draw(latest); }
      return canvas.toDataURL('image/png');
    },
    dispose() { observer.disconnect();quality.removeEventListener('input',resize);official?.dispose();renderer.dispose(); },
  };
}
