import * as T from 'three';
import { makeTraveler } from '../forest-3d-lab/actors';
import { duration, movementDistance, samplePose, timings, type Motion, type Variant } from './pose';

const control = document.querySelector<HTMLSelectElement>('#motion')!;
const time = document.querySelector<HTMLInputElement>('#time')!;
const readout = document.querySelector<HTMLOutputElement>('#readout')!;

function createPanel(variant: Variant) {
  const canvas = document.querySelector<HTMLCanvasElement>('#'+variant)!;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  const scene = new T.Scene();
  scene.background = new T.Color(0x22343c);
  const camera = new T.OrthographicCamera(-2.4,2.4,1.78,-1.78,.1,35);
  camera.position.set(3.4,2.45,6.1);
  camera.lookAt(0,.85,0);
  scene.add(new T.HemisphereLight(0xe9f7ff,0x53605a,2.0));
  const key = new T.DirectionalLight(0xffe8b7,2.2);
  key.position.set(3,5,4);
  scene.add(key);
  const grid = new T.GridHelper(10,20,0x668889,0x37535b);
  scene.add(grid);
  const hero = makeTraveler(scene);
  hero.root.rotation.y = Math.PI*.36;
  const fx = new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({
    color:0xffdc8b,side:T.DoubleSide,transparent:true,opacity:.64,depthWrite:false,
  }));
  const vertices = new Float32Array(8*18);
  fx.geometry.setAttribute('position',new T.BufferAttribute(vertices,3));
  fx.frustumCulled = false;
  scene.add(fx);
  const sector = new T.Mesh(new T.CircleGeometry(1.06,24,Math.PI*.02,Math.PI*.58),
    new T.MeshBasicMaterial({ color:0xffdc8b, transparent:true, opacity:.45, side:T.DoubleSide }));
  sector.rotation.x = -Math.PI/2;
  sector.position.y = .015;
  scene.add(sector);
  const tip = new T.Vector3(), grip = new T.Vector3();
  const position = (motion: Motion, t: number) => {
    const progress = motion === 'movement' ? movementDistance(t)/movementDistance(840) : Math.min(t/timings.dashEnd,1);
    return motion === 'slash' ? 0 : -.85 + 1.55*progress;
  };

  function pose(motion: Motion, t: number) {
    const s = samplePose(motion,t,variant);
    hero.root.position.x = position(motion,t);
    hero.applyPose(s.joints,1,s.torsoYaw,s.pelvisYaw);
    hero.root.updateMatrixWorld(true);
    return s;
  }

  return (motion: Motion, t: number) => {
    let count = 0;
    const s = pose(motion,t);
    sector.visible = s.active && variant === 'baseline';
    if (s.active && variant === 'candidate') {
      const points: T.Vector3[] = [];
      for (let i=8;i>=0;i--) {
        pose(motion,Math.max(timings.anticipation,t-i*4));
        hero.bladeTip.getWorldPosition(tip);
        hero.weapon.getWorldPosition(grip);
        points.push(tip.clone(),tip.clone().lerp(grip,.55));
      }
      for(let i=0;i<8;i++) {
        const j=i*2;
        for(const k of [j,j+1,j+2,j+1,j+3,j+2]) {
          const v=points[k];
          vertices.set([v.x,v.y,v.z],count++*3);
        }
      }
      fx.geometry.attributes.position.needsUpdate = true;
      pose(motion,t);
    }
    fx.visible = s.active && variant === 'candidate';
    fx.geometry.setDrawRange(0,count);
    renderer.setSize(Math.max(1,canvas.clientWidth),Math.max(1,canvas.clientHeight),false);
    renderer.render(scene,camera);
  };
}

const panels = [createPanel('baseline'),createPanel('candidate')];
let playback = 0;
function draw() {
  const motion = control.value as Motion;
  const t = Number(time.value);
  time.max = String(duration[motion]);
  readout.value = t+' ms';
  for(const panel of panels) panel(motion,t);
}
function stop() { cancelAnimationFrame(playback); }
control.addEventListener('change',()=>{stop();time.value='0';draw();});
time.addEventListener('input',()=>{stop();draw();});
document.querySelector('#play')!.addEventListener('click',()=>{
  stop();
  const end = duration[control.value as Motion];
  const start = performance.now();
  function tick(now: number) {
    const t = Math.max(0,Math.min(end, Math.round(now-start)));
    time.value=String(t);draw();
    if(t<end) playback=requestAnimationFrame(tick);
  }
  playback=requestAnimationFrame(tick);
});
window.addEventListener('resize',draw);
draw();
