import * as T from 'three';
import { jointTargets } from './pose';
const mat = (color:number) => new T.MeshStandardMaterial({color,roughness:.76});
const coat=mat(0x283940), teal=mat(0x477765), leather=mat(0x47364a), skin=mat(0xc88d65), hair=mat(0x202d31);
const boots=mat(0x23313a), trim=mat(0xc39451), blade=new T.MeshStandardMaterial({color:0xc0e0d6,metalness:.55,roughness:.34});
const charm=mat(0x4e6851);
function part(parent:T.Object3D,shape:T.BufferGeometry,material:T.Material,x:number,y:number,z:number) {
  const item=new T.Mesh(shape,material);item.position.set(x,y,z);item.castShadow=true;item.receiveShadow=true;parent.add(item);return item;
}
function joint(parent:T.Object3D,x=0,y=0,z=0) {
  const pivot=new T.Group(); pivot.position.set(x,y,z);parent.add(pivot);return pivot;
}

export function makeTraveler(scene:T.Scene) {
  const root=joint(scene), torso=joint(root,0,.83), swing=joint(torso,0,.32);
  part(torso,new T.CylinderGeometry(.26,.31,.60,8),coat,0,.24,0).scale.z=.62;
  part(torso,new T.CylinderGeometry(.28,.34,.21,8),teal,0,-.04,0).scale.z=.65;
  part(torso,new T.CylinderGeometry(.29,.30,.10,8),leather,0,.055,0).scale.z=.68;
  part(torso,new T.BoxGeometry(.15,.079,.045),trim,0,.06,.205);
  part(torso,new T.CylinderGeometry(.255,.23,.11,8),teal,0,.57,.012);
  const head=joint(torso,0,.70,.012);
  const face=part(head,new T.SphereGeometry(.217,12,9),skin,0,.065,.02);
  face.scale.set(.92,1.11,.91);
  face.userData.mangaRegion="face";
  const crown=part(head,new T.SphereGeometry(.224,12,8,0,Math.PI*2,0,Math.PI*.59),hair,0,.143,.008);
  crown.scale.z=.96;
  crown.userData.mangaRegion="hair";
  for(const x of [-.14,-.063,.034,.122]){
    const fringe=part(head,new T.ConeGeometry(.074,.215,5),hair,x,.14,.159);
    fringe.userData.mangaRegion="hair";
    fringe.rotation.z=2.6+x*2;
  }
  for(const x of [-.069,.069]) part(head,new T.BoxGeometry(.043,.022,.021),hair,x,.072,.208);
  const limbs = [-1,1].map(side=>{
    const hip=joint(root,side*.152,.80), knee=joint(hip,0,-.38), arm=joint(swing,side*.265,.15);
    part(hip,new T.CylinderGeometry(.116,.091,.39,8),coat,0,-.175,0);
    part(knee,new T.CylinderGeometry(.087,.079,.33,7),boots,0,-.139,0);
    part(knee,new T.BoxGeometry(.20,.16,.29),boots,0,-.32,.052);
    part(arm,new T.CylinderGeometry(.136,.11,.20,7),teal,side*.026,-.070,0);
    part(arm,new T.CylinderGeometry(.090,.077,.31,7),leather,side*.048,-.251,0);
    part(arm,new T.SphereGeometry(.078,8,6),skin,side*.048,-.413,0);
    return {hip,knee,arm};
  });
  const weapon=joint(limbs[1].arm,.05,-.421,.015);weapon.rotation.x=1.23;
  part(weapon,new T.CylinderGeometry(.042,.046,.23,7),leather,0,-.02,0);
  part(weapon,new T.BoxGeometry(.22,.053,.10),trim,0,-.14,0);
  const bladeBody=part(weapon,new T.BoxGeometry(.085,.58,.045),blade,0,-.459,0);
  const bladePoint=part(weapon,new T.ConeGeometry(.059,.15,4),blade,0,-.815,0);
  bladePoint.rotation.x=Math.PI;

  const bladeTip=joint(weapon,0,-.89,0);
  const applyPose=(pose: ReturnType<typeof jointTargets>,weight=1,torsoYaw=0,pelvisYaw=0)=>{
    torso.rotation.y=torsoYaw;
    for(const {hip} of limbs) hip.rotation.y=pelvisYaw;
    const bend=(joint:T.Object3D,value:number)=>{joint.rotation.x=T.MathUtils.lerp(joint.rotation.x,value,weight);};
    bend(limbs[0].hip,pose.leftHip);bend(limbs[1].hip,pose.rightHip);
    bend(limbs[0].knee,pose.leftKnee);bend(limbs[1].knee,pose.rightKnee);
    bend(limbs[0].arm,pose.leftArm);bend(limbs[1].arm,pose.rightArm);
    bend(torso,pose.lean);
    swing.rotation.y=T.MathUtils.lerp(swing.rotation.y,pose.sweep,weight);
    torso.position.y=T.MathUtils.lerp(torso.position.y,.83+pose.bob,weight);
  };
  const move=(seconds:number,stride:number,attack:number,dash:number,dt:number,combatFeel=false)=>{
    const weight=combatFeel && (attack>0 || dash>0) ? 1 : 1-Math.exp(-dt*(combatFeel?30:19));
    applyPose(jointTargets(seconds*12,stride,attack,dash),weight);
  };
  return { root, move, applyPose, weapon, bladeTip, head, torso, bladeParts: [bladeBody, bladePoint] as const };
}

export function makeSpirit(scene:T.Scene){
  const root=joint(scene), body=joint(root,0,.77);
  part(body,new T.IcosahedronGeometry(.36,1),charm,0,0,0);
  const mask=part(body,new T.DodecahedronGeometry(.24),trim,0,-.015,.247);
  mask.scale.set(.9,.75,.42);
  const shine=new T.MeshBasicMaterial({color:0xbeffd9});
  for(const x of [-.078,.078])part(body,new T.BoxGeometry(.05,.029,.014),shine,x,.01,.354);
  for(const side of [-1,1]){
    const leaf=part(body,new T.ConeGeometry(.14,.38,5),teal,side*.235,.29,0);
    leaf.rotation.z=side*-.48;
  }
  return {root,body};
}

export function groundContact(scene:T.Scene) {
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d')!;
  const shade=ctx.createRadialGradient(32,32,1,32,32,31);
  shade.addColorStop(0,'rgba(14,26,19,.75)');shade.addColorStop(.46,'rgba(14,26,19,.45)');shade.addColorStop(1,'rgba(14,26,19,0)');
  ctx.fillStyle=shade;ctx.fillRect(0,0,64,64);
  const map=new T.CanvasTexture(canvas);
  const geo=new T.PlaneGeometry(.91,.72).rotateX(-Math.PI/2);
  const shadow=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
  const contacts=[new T.Mesh(geo,shadow),new T.Mesh(geo,shadow)];
  scene.add(...contacts);return contacts;
}
