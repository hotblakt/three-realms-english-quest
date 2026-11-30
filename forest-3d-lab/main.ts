import * as T from 'three';
import type { RenderMode } from '../manga-rendering-lab/materials';
import { createForest, heightAt } from './environment';
import { desktopAndTouch } from './input';
import { groundContact, makeSpirit, makeTraveler } from './actors';
import { advance, bridgeZ, connects, enemyStart, playerStart, river } from './rules';

const canvas=document.querySelector<HTMLCanvasElement>('#world')!;
const feedback=document.querySelector<HTMLOutputElement>('#feedback')!;
const fallback=document.querySelector<HTMLElement>('#fallback')!;
const cameraPicker=document.querySelector<HTMLSelectElement>('#camera')!;
const qualityPicker=document.querySelector<HTMLSelectElement>('#quality')!;
document.querySelector('#retry')!.addEventListener('click',()=>location.reload());
function showFallback(reason:string){
  fallback.hidden=false;
  document.querySelector('#fallback-reason')!.textContent=reason;
  document.querySelector<HTMLButtonElement>('#retry')!.focus();
}

type CameraMode = 'ortho'|'perspective'|'cinematic';
function floor(x:number,z:number){
  return Math.abs(z-bridgeZ)<.68 && Math.abs(x-river(bridgeZ))<1.27
    ? .12+.10*Math.cos((x-river(bridgeZ))*1.2) : heightAt(x,z);
}
function arcShape(radius:number,thickness:number,color:number){
  const material=new T.MeshBasicMaterial({color,transparent:true,opacity:0,side:T.DoubleSide,depthWrite:false});
  const mesh=new T.Mesh(new T.RingGeometry(radius-thickness,radius,34,1,0,Math.PI*.71),material);
  mesh.visible=false;
  return mesh;
}

async function launch(){
  const parameters=new URLSearchParams(location.search);
  const picker=document.querySelector<HTMLSelectElement>('#render-mode');
  const study=document.querySelector<HTMLSelectElement>('#study');
  const outline=document.querySelector<HTMLInputElement>('#outline');
  const metrics=document.querySelector<HTMLOutputElement>('#metrics');
  const sample=document.querySelector<HTMLButtonElement>('#sample');
  const requestedMode=parameters.get('mode');
  if(picker&&(requestedMode==='A'||requestedMode==='B'||requestedMode==='C'))picker.value=requestedMode;
  const requestedStudy=parameters.get('study');
  if(study&&(requestedStudy==='scene'||requestedStudy==='close'))study.value=requestedStudy;
  if(study&&parameters.has('capture'))document.body.dataset.capture='';
  const requestedQuality=parameters.get('quality');
  const lowDpr=picker ? .85 : 1;
  if(requestedQuality==='high'||requestedQuality==='low') qualityPicker.value=requestedQuality;
  const requested=parameters.get('camera');
  if(!picker&&(requested==='perspective'||requested==='cinematic'))cameraPicker.value=requested;
  const context=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance'});
  if(!context){showFallback('此瀏覽器目前無法提供 WebGL2。原有 Phaser 森林仍可遊玩。');return;}
  const started=performance.now();
  const renderer=new T.WebGLRenderer({canvas,context,antialias:true,alpha:false});
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.22;
  const scene=new T.Scene();
  scene.background=new T.Color(0x90a99e);
  scene.fog=new T.FogExp2(0x8caaa1,.045);
  scene.add(new T.HemisphereLight(0xc6e3ef,0x423924,2.1));
  const sun=new T.DirectionalLight(0xffdb9d,2.45);
  sun.position.set(-7,13,7);
  sun.target.position.set(-1,0,-1);
  sun.castShadow=true;
  sun.shadow.camera.left=-9;sun.shadow.camera.right=9;
  sun.shadow.camera.top=9;sun.shadow.camera.bottom=-9;
  sun.shadow.camera.near=.5;sun.shadow.camera.far=29;
  sun.shadow.bias=-.00035;sun.shadow.normalBias=.055;
  sun.shadow.mapSize.set(768,768);
  scene.add(sun,sun.target);
  const riverMotion=createForest(scene);
  const hero=makeTraveler(scene),spirit=makeSpirit(scene);
  const manga=picker?(await import('../manga-rendering-lab/materials')).createMangaMaterials(hero.root,spirit.root):null;
  const contact=groundContact(scene);
  const slash=arcShape(1.4,.15,0xffde92), wake=arcShape(.66,.11,0x83e8d6);
  const slashPivot=new T.Group(), wakePivot=new T.Group();
  slash.rotation.x=wake.rotation.x=-Math.PI/2;
  slashPivot.add(slash);wakePivot.add(wake);scene.add(slashPivot,wakePivot);
  const warn=new T.Mesh(new T.RingGeometry(.8,.88,32),new T.MeshBasicMaterial({color:0xe9a858,
    side:T.DoubleSide,transparent:true,opacity:.85,depthWrite:false}));
  warn.rotation.x=-Math.PI/2;warn.visible=false;scene.add(warn);
  const spark=new T.Mesh(new T.OctahedronGeometry(.18),new T.MeshBasicMaterial({color:0xffdf91}));
  spark.visible=false;scene.add(spark);

  const ortho=new T.OrthographicCamera(-6,6,4,-4,.15,70);
  const perspective = new T.PerspectiveCamera(32,1,.15,70);
  const portrait=new T.PerspectiveCamera(32,1,.05,70);
  const studyTarget=new T.Vector3();
  const studyCenter=new T.Vector3();
  const viewport=new T.Vector2();
  const compileTimings: Partial<Record<RenderMode,number>>={};
  let measuringUntil=0;
  let sampleSeconds=0;
  let sampleFrames=0;
  let sampleFrameTimes:number[]=[];
  let actionFrameMax=0;
  let swordFrameMax=0,dashFrameMax=0;
  let active:T.Camera=ortho;
  const center=new T.Vector3(playerStart.x+1.15,.65,playerStart.z-1.35);
  const desired=new T.Vector3();
  const offset=new T.Vector3();
  const heroPoint={...playerStart};
  let yaw=Math.PI, aim=yaw, stride=0, seconds=0, health=3;
  let attackAt=-3,dashAt=-3, hitAt=-3, warnAt=-4, recharge=-3;
  let resolved=false, enemyResolved=false;
  let last=0, frame=0, running=false, lost=false;
  let shaderMs=0,readyMs=0;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const input=desktopAndTouch();
  const timing:number[]=[];
  const viewDirection=new T.Vector3(), horizontal=new T.Vector3();
  function mode(){return cameraPicker.value as CameraMode;}

  const renderMode=()=> (picker?.value??'A') as RenderMode;
  const studyMode=()=>study?.value??'play';
  function applyStyle(){
    manga?.apply(renderMode(),qualityPicker.value==='high',Number(outline?.value),viewport);
    if(outline)outline.closest('label')!.hidden=renderMode()!=='C';
  }
  function cancelMeasurement(){
    measuringUntil=0;
    sampleFrameTimes=[];
    if(sample)sample.disabled=false;
    if(metrics)metrics.value='';
    timing.length=0;
    last=0;
    actionFrameMax=swordFrameMax=dashFrameMax=0;
  }
  function resize(){
    const r=canvas.getBoundingClientRect(),w=Math.max(1,r.width),h=Math.max(1,r.height);
    const aspect=w/h;
    const high=qualityPicker.value==='high';
    renderer.setPixelRatio(Math.min(devicePixelRatio||1,high?1.4:lowDpr));
    renderer.setSize(w,h,false);
    const half=aspect<1.25 ? 4.25 : 3.2;
    ortho.left=-half*aspect;ortho.right=half*aspect;ortho.top=half;ortho.bottom=-half;ortho.updateProjectionMatrix();
    perspective.aspect=aspect;perspective.updateProjectionMatrix();
    portrait.aspect=aspect;portrait.updateProjectionMatrix();
    viewport.set(w,h);
    applyStyle();
    renderer.shadowMap.enabled=high;
    renderer.shadowMap.type=T.PCFShadowMap;
    renderer.shadowMap.needsUpdate=true;
  }
  function cameras(dt:number){
    const camera=mode();
    const horizontalAngle=.49;
    const elevation=camera==='cinematic'?.48:.77;
    // Match projected character scale across perspective and orthographic at the focus plane.
    const distance=camera==='ortho'?15:3.2/Math.tan(T.MathUtils.degToRad(16))*
      Math.cos(elevation)/Math.cos(.77);
    desired.set(T.MathUtils.clamp(heroPoint.x+1.25,-5.2,4),.7,T.MathUtils.clamp(heroPoint.z-1.7,-5.6,4));
    center.lerp(desired,1-Math.exp(-dt*(motion.matches?40:5)));
    offset.set(Math.sin(horizontalAngle)*Math.cos(elevation)*distance,Math.sin(elevation)*distance,
      Math.cos(horizontalAngle)*Math.cos(elevation)*distance);
    active=camera==='ortho'?ortho:perspective;
    active.position.copy(center).add(offset);
    active.lookAt(center);
    active.getWorldDirection(viewDirection);
    viewDirection.y=0;viewDirection.normalize();
    horizontal.set(-viewDirection.z,0,viewDirection.x);
  }
  function render(){
    const view=studyMode();
    let camera=active;
    if(view==='close'){
      const closeYaw = Math.PI + 0.34;
      studyTarget.copy(hero.root.position).add(studyCenter.set(0,1.42,0));
      portrait.position.copy(studyTarget).add(studyCenter.set(Math.sin(closeYaw)*1.66,.23,Math.cos(closeYaw)*1.66));
      portrait.lookAt(studyTarget);
      camera=portrait;
    }
    manga?.updateLight(camera,renderMode());
    renderer.render(scene,camera);
  }
  function setStudy(){
    document.body.dataset.study=studyMode();
    if(sample)sample.hidden=studyMode()!=='play';
    cancelMeasurement();
    input.reset();
  }
  function report(message:string){if(feedback.value!==message)feedback.value=message;}
  function pose(dt:number){
    const keys=input.read();
    const attackElapsed=seconds-attackAt;
    const dashElapsed=seconds-dashAt;
    const dashing=dashElapsed<.20;
    const directed=Math.hypot(keys.x,keys.z)>.11;
    const x=horizontal.x*keys.x-viewDirection.x*keys.z;
    const z=horizontal.z*keys.x-viewDirection.z*keys.z;
    if(directed&&!dashing&&attackElapsed>.28)aim=Math.atan2(x,z);
    if(keys.dash&&dashElapsed>.64&&attackElapsed>.27){dashAt=seconds;report('閃避');}
    if(keys.attack&&attackElapsed>.43&&dashElapsed>.20){attackAt=seconds;resolved=false;report('揮劍');}
    const dash=seconds-dashAt<.20;
    const moving=directed&&!dash;
    const speed=dash?8.4:2.7;
    if(dash)advance(heroPoint,Math.sin(aim)*speed*dt,Math.cos(aim)*speed*dt);
    else if(moving)advance(heroPoint,x*speed*dt,z*speed*dt);
    const angleDiff=Math.atan2(Math.sin(aim-yaw),Math.cos(aim-yaw));
    yaw+=angleDiff*(1-Math.exp(-dt*18));
    stride=T.MathUtils.lerp(stride,moving?1:0,1-Math.exp(-dt*13));
    const swordTime=seconds-attackAt,dashTime=seconds-dashAt;
    const strike=swordTime<.36 ? Math.max(.001,swordTime/.36) : 0;
    if(!resolved&&swordTime>=.07&&swordTime<=.27){
      resolved=true;
      if(health>0&&connects(heroPoint,enemyStart,aim)){
        health--;hitAt=seconds;
        report(health?`命中 · 風靈 ${health}／3`:'試練完成 · 風靈稍後回場');
        if(!health) recharge=seconds+3.2;
      }
    }
    if(!health&&seconds>=recharge){health=3;warnAt=seconds;report('風靈回場 · 3／3');}
    const enemyDistance=Math.hypot(heroPoint.x-enemyStart.x,heroPoint.z-enemyStart.z);
    if(health&&enemyDistance<2.05&&seconds-warnAt>3.2){warnAt=seconds;enemyResolved=false;report('風靈蓄勢 · 閃開地面預警');}
    const warning=seconds-warnAt;
    if(health&&!enemyResolved&&warning>=.87&&warning<1.15){
      enemyResolved=true;
      if(enemyDistance<.9)report(dash?'成功閃避':'被風靈的訓練波觸及');
    }
    const y=floor(heroPoint.x,heroPoint.z);
    hero.root.position.set(heroPoint.x,y,heroPoint.z);hero.root.rotation.y=yaw;
    hero.move(seconds,motion.matches?0:stride,strike,dash?Math.max(0,1-dashTime/.2):0,dt);
    spirit.root.visible=health>0;
    spirit.root.position.set(enemyStart.x,0,enemyStart.z);
    spirit.root.rotation.y=Math.atan2(heroPoint.x-enemyStart.x,heroPoint.z-enemyStart.z);
    spirit.body.position.y=.70+(motion.matches?0:Math.sin(seconds*2.6)*.075)+(seconds-hitAt<.14?.10:0);
    spirit.body.rotation.x=seconds-hitAt<.14?-.22:0;
    contact[0].position.set(heroPoint.x,y+.017,heroPoint.z);
    contact[1].position.set(enemyStart.x,heightAt(enemyStart.x,enemyStart.z)+.02,enemyStart.z);
    contact[1].visible=health>0;
    warn.position.set(enemyStart.x,.056,enemyStart.z);
    warn.visible=health>0&&warning<.97;
    warn.scale.setScalar(warning<.87?1:.93);
    slash.visible=swordTime>=.028&&swordTime<.24;
    slash.material.opacity=Math.max(0,.83*(1-swordTime/.24));
    slashPivot.rotation.y=aim-.34;
    slashPivot.position.set(heroPoint.x,y+.58,heroPoint.z);
    wake.visible=dashTime<.215;
    wake.material.opacity=Math.max(0,.56*(1-dashTime/.215));
    wakePivot.rotation.y=aim+Math.PI;
    wakePivot.position.set(heroPoint.x,y+.035,heroPoint.z);
    spark.visible=seconds-hitAt<.23;
    spark.position.set(enemyStart.x,.94,enemyStart.z);
    spark.scale.setScalar(Math.max(.1,1-(seconds-hitAt)/.27));
  }
  function tick(now:number){
    if(!running)return;
    const elapsed=last?now-last:0;
    if(elapsed>0){timing.push(elapsed);if(timing.length>900)timing.shift();}
    last=now;
    const dt=Math.min(.05,elapsed/1000);
    if(studyMode()==='play'){
      seconds+=dt;
      cameras(dt);pose(dt);riverMotion(seconds,!motion.matches);
    }
    render();
    if(elapsed>0&&seconds-attackAt<.24)swordFrameMax=Math.max(elapsed,swordFrameMax);
    if(elapsed>0&&seconds-dashAt<.215)dashFrameMax=Math.max(elapsed,dashFrameMax);
    actionFrameMax=Math.max(swordFrameMax,dashFrameMax);
    if(measuringUntil){
      if(elapsed>0){sampleFrameTimes.push(elapsed);sampleFrames++;sampleSeconds+=elapsed/1000;}
      if(now>=measuringUntil){
        const ordered=sampleFrameTimes.sort((a,b)=>a-b);
        const at=(p:number)=>ordered[Math.max(0,Math.ceil(p*ordered.length)-1)]??0;
        const {calls,triangles}=renderer.info.render;
        metrics!.value=`${(sampleFrames/Math.max(.001,sampleSeconds)).toFixed(1)} FPS · p50 ${at(.5).toFixed(1)} ms · p95 ${at(.95).toFixed(1)} ms · ${calls} draws · ${triangles} tris · compile ${(compileTimings[renderMode()]??0).toFixed(0)} ms · action max ${actionFrameMax.toFixed(1)} ms`;
        measuringUntil=0;sample!.disabled=false;
      }
    }
    frame=requestAnimationFrame(tick);
  }
  function suspend(){running=false;cancelAnimationFrame(frame);cancelMeasurement();input.reset();}
  function resume(){if(lost||document.hidden||running)return;running=true;frame=requestAnimationFrame(tick);}
  const lifecycle=new AbortController();
  const listener={signal:lifecycle.signal};
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();lost=true;suspend();
    showFallback('WebGL 圖形環境已中斷。重新載入即可重試。');
  },listener);
  const observer=new ResizeObserver(resize);observer.observe(canvas);
  qualityPicker.addEventListener('change',()=>{resize();cancelMeasurement();},listener);
  picker?.addEventListener('change',()=>{applyStyle();cancelMeasurement();},listener);
  outline?.addEventListener('input',applyStyle,listener);
  study?.addEventListener('change',setStudy,listener);
  sample?.addEventListener('click',()=>{
    sampleFrames=sampleSeconds=actionFrameMax=swordFrameMax=dashFrameMax=0;
    sampleFrameTimes=[];
    measuringUntil=performance.now()+5000;
    sample.blur();
    sample.disabled=true;
    metrics!.value='測量中 · 可移動、揮劍或閃避';
  },listener);
  document.addEventListener('visibilitychange',()=>document.hidden?suspend():readyMs&&resume(),listener);
  window.addEventListener('pagehide',event=>{
    suspend();
    if(event.persisted)return;
    input.destroy();observer.disconnect();lifecycle.abort();
    manga?.dispose();
    scene.traverse(object=>{
      if(object instanceof T.Mesh){
        object.geometry.dispose();
        const layers=Array.isArray(object.material)?object.material:[object.material];
        for(const material of layers){if('map' in material && material.map instanceof T.Texture)material.map.dispose();material.dispose();}
      }
    });
    sun.shadow.dispose();renderer.dispose();
  },listener);
  window.addEventListener('pageshow',()=>{if(readyMs)resume();},listener);
  resize();cameras(0);pose(0);riverMotion(0,false);
  if(study)setStudy();
  const shaderStart=performance.now();
  const selected=renderMode();
  const variants: RenderMode[]=manga?[selected,...(['A','B','C'] as const).filter(mode=>mode!==selected)]:['A'];
  for(const variant of variants){
    if(picker)picker.value=variant;
    applyStyle();
    const compileStart=performance.now();
    let timeout=0;
    try {
      await Promise.race([renderer.compileAsync(scene,active),new Promise<never>((_,reject)=>{
        timeout=window.setTimeout(()=>reject(new Error('GPU 準備逾時')),6000);
      })]);
    } finally {window.clearTimeout(timeout);}
    compileTimings[variant]=performance.now()-compileStart;
    if(lost)return;
    if(manga){
      // Warm the effects once at zero opacity. No combat state is advanced.
      slash.visible=wake.visible=warn.visible=spark.visible=true;
      warn.material.opacity=0;
      spark.scale.setScalar(0);
      render();
      slash.visible=wake.visible=warn.visible=spark.visible=false;
      warn.material.opacity=.85;
    }else render();
  }
  shaderMs=performance.now()-shaderStart;
  if(picker)picker.value=selected;
  applyStyle();
  render();
  readyMs=performance.now()-started;
  report('風靈 3／3 · 靠近後揮劍');
  document.body.dataset.ready='true';
  resume();
  if(parameters.has('measure')) Object.assign(window,{
    forest3dFrame:()=>{render();return canvas.toDataURL('image/png');},
    forest3dProbe:()=>{
    const frames=[...timing].sort((a,b)=>a-b);
    const percentile=(p:number)=>frames[Math.max(0,Math.ceil(p*frames.length)-1)]??null;
    const {calls,triangles}=renderer.info.render;
    const projection=new T.Vector3(heroPoint.x,floor(heroPoint.x,heroPoint.z),heroPoint.z).project(active);
    const crown=new T.Vector3(heroPoint.x,floor(heroPoint.x,heroPoint.z)+1.84,heroPoint.z).project(active);
    return {shaderMs,readyMs,compileTimings,renderMode:renderMode(),actionFrameMax,swordFrameMax,dashFrameMax,
      fps:frames.length?1000*frames.length/frames.reduce((sum,ms)=>sum+ms,0):null,frames:frames.length,p50:percentile(.5),p95:percentile(.95),
      backing:[canvas.width,canvas.height],dpr:devicePixelRatio,calls,triangles,textures:renderer.info.memory.textures,
      textureBytes:64*64*4+(renderer.shadowMap.enabled?768*768*8:0),health,x:heroPoint.x,z:heroPoint.z,
      attack:slash.visible,dash:wake.visible,mode:mode(),quality:qualityPicker.value,
      nominalScreenHeight:Math.abs(crown.y-projection.y)/2,seconds,running};
  }});
}
void launch().catch(error=>showFallback(error instanceof Error ? error.message : '3D 初始化失敗。'));
