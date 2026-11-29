import * as T from 'three';
import { bridgeZ, lanternPosition, river, rockClusters } from './rules';

const material = (color: number, roughness = .91) => new T.MeshStandardMaterial({ color, roughness });
const stone = material(0x59605a);
const slate = material(0x3e464a);
const moss = material(0x65834b);
const wood = material(0x543a29);
const planks = material(0x9b714d);
const gateRed = material(0x824a36);
const lightGlass = new T.MeshBasicMaterial({color:0xffca6e});

export function heightAt(x: number,z: number) {
  const d=Math.abs(x-river(z));
  return -.60*Math.max(0,1-d/.98)**.65 + .045*Math.sin(x*.8+z*.45);
}
function mesh<M extends T.Material>(parent:T.Object3D, geometry:T.BufferGeometry, mat:M, x:number,y:number,z:number) {
  const shape = new T.Mesh(geometry,mat);
  shape.position.set(x,y,z);
  shape.castShadow=true;
  shape.receiveShadow=true;
  parent.add(shape);
  return shape;
}
function block(parent:T.Object3D, mat:T.Material, w:number,h:number,d:number,x:number,y:number,z:number){
  return mesh(parent,new T.BoxGeometry(w,h,d),mat,x,y,z);
}
function random(seed:number) {
  return () => {seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296;};
}

export type ForestParts = {
  ground: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
  water: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
  vegetation: T.InstancedMesh[];
  obstacles: T.Object3D[];
};

export function createForest(scene:T.Scene, inspect?: (parts: ForestParts) => void){
  const ground=new T.PlaneGeometry(38,40,64,64);
  ground.rotateX(-Math.PI/2);
  const positions=ground.getAttribute('position');
  const colors=new Float32Array(positions.count*3);
  const rand=random(471);
  const green=new T.Color(0x4d6542), fern=new T.Color(0x708447), path=new T.Color(0x9d8b60), shore=new T.Color(0x576955);
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i),z=positions.getZ(i),bank=Math.abs(x-river(z));
    positions.setY(i,heightAt(x,z));
    const grain=(Math.sin(x*4)*Math.cos(z*2)+1)*.19+rand()*.16;
    const color=green.clone().lerp(fern,grain);
    const walk=Math.exp(-((x+3.2-.19*Math.sin(z))**2)/1.65)*.77;
    const access=Math.exp(-((z-bridgeZ)**2)/.55)*Math.exp(-((x-.3)**2)/16)*.66;
    color.lerp(path,Math.max(walk,access));
    if(bank<1.23)color.lerp(shore,.63);
    color.toArray(colors,i*3);
  }
  ground.setAttribute('color',new T.BufferAttribute(colors,3));
  ground.computeVertexNormals();
  const terrain = new T.Mesh(ground,new T.MeshStandardMaterial({vertexColors:true,roughness:1}));
  terrain.receiveShadow = true;
  scene.add(terrain);

  const points:number[]=[];const faces:number[]=[];
  for(let i=0;i<=100;i++){
    const z=-18+i*.36, r=river(z);
    points.push(r-.91,-.19,z,r+.91,-.19,z);
    if(i<100){const n=i*2;faces.push(n,n+2,n+1,n+1,n+2,n+3);}
  }
  const ribbon=new T.BufferGeometry();
  ribbon.setAttribute('position',new T.Float32BufferAttribute(points,3));
  ribbon.setIndex(faces);ribbon.computeVertexNormals();
  const water=mesh(scene,ribbon,new T.MeshStandardMaterial({color:0x317e78,roughness:.32,metalness:.22,side:T.DoubleSide}),0,0,0);
  water.castShadow=false;water.receiveShadow=true;
  const current:T.Mesh[]=[];
  const foamMat=new T.MeshBasicMaterial({color:0xb7e3cb,transparent:true,opacity:.49,depthWrite:false});
  const lineGeo=new T.PlaneGeometry(.023,.69).rotateX(-Math.PI/2);
  for(let i=0;i<12;i++){
    const s=mesh(scene,lineGeo,foamMat,0,-.18,(i-6)*1.6);
    s.castShadow=false;s.receiveShadow=false;current.push(s);
  }

  const bridge=new T.Group();bridge.position.set(river(bridgeZ),0,bridgeZ);
  scene.add(bridge);
  for(let i=0;i<12;i++){
    const x=(i-5.5)*.208;
    block(bridge,planks,.202,.12,1.31,x,.06+.10*Math.cos(x*1.2),0);
  }
  for(const side of [-1,1]){
    block(bridge,wood,2.61,.11,.095,0,.59,side*.61);
    block(bridge,wood,2.56,.16,.13,0,-.035,side*.44);
    for(const x of [-1.21,-.40,.40,1.21]){
      block(bridge,wood,.105,.70,.108,x,.32,side*.61);
      block(bridge,planks,.15,.07,.15,x,.69,side*.61);
    }
  }

  const torii=new T.Group();torii.position.set(-3.25,0,-6.0);scene.add(torii);
  for(const side of [-1,1]){
    const leg=mesh(torii,new T.CylinderGeometry(.096,.151,2.38,9),gateRed,side*1.05,1.17,0);
    leg.rotation.z=side*.048;
    mesh(torii,new T.CylinderGeometry(.18,.20,.34,8),slate,side*1.11,.12,0);
  }
  block(torii,gateRed,2.78,.18,.23,0,1.91,0);
  block(torii,gateRed,3.19,.19,.29,0,2.44,0);
  block(torii,slate,2.57,.12,.36,0,2.62,0);
  for(const side of [-1,1]){
    const cap=block(torii,slate,.59,.13,.36,side*1.48,2.66,0);
    cap.rotation.z=side*.19;
  }
  block(torii,wood,.35,.34,.12,0,2.2,.01);

  const lantern=new T.Group(); lantern.position.set(lanternPosition.x,0,lanternPosition.z);
  scene.add(lantern);
  block(lantern,slate,.57,.14,.57,0,.07,0);
  mesh(lantern,new T.CylinderGeometry(.12,.23,.45,8),stone,0,.36,0);
  block(lantern,stone,.47,.10,.45,0,.61,0);
  block(lantern,lightGlass,.26,.29,.26,0,.80,0);
  for(const x of [-.17,.17])for(const z of [-.17,.17])block(lantern,stone,.075,.32,.075,x,.80,z);
  const roof=mesh(lantern,new T.CylinderGeometry(.11,.41,.22,4),slate,0,1.03,0);
  roof.rotation.y=Math.PI/4;
  mesh(lantern,new T.SphereGeometry(.094,8,6),moss,0,1.16,0);

  const obstacles: T.Object3D[] = [lantern];
  const rockGeo=new T.DodecahedronGeometry(1,1), capGeo=new T.IcosahedronGeometry(1,1);
  for(const [x,z,r] of rockClusters){
    for(let j=0;j<3;j++){
      const shift=j===0?0:(j-1.5)*r*.85;
      const size=r*(j===0?.92:.44);
      const stoneTop=mesh(scene,rockGeo,stone,x+shift,heightAt(x,z)+size*.20,z+j*.23);
      stoneTop.rotation.set(.13,rand()*3,.22);
      stoneTop.scale.set(size,size*.64,size*.83);
      const patch=mesh(scene,capGeo,moss,x+shift-size*.11,size*.47,z+j*.23-size*.10);
      patch.rotation.y=rand()*2;
      patch.scale.set(size*.76,size*.23,size*.61);
      obstacles.push(stoneTop, patch);
    }
  }
  for(let i=0;i<16;i++){
    const z=-6.8+i*.77, x=-3.2+Math.sin(i*1.62)*.42;
    const paver=mesh(scene,capGeo,i%3?stone:slate,x,heightAt(x,z)+.016,z);
    paver.castShadow=false;paver.scale.set(.24+rand()*.23,.045,.33+rand()*.2);paver.rotation.y=rand()*2;
  }
  const stalks=[];
  for(const [cx,cz,amount] of [[-6.9,-1.5,38],[-5.7,-5.9,27],[-.1,-6.7,26],[4.7,-4.8,37],[6.3,-.1,34],[-7.1,4.7,23],[5.5,5.1,22],[-9.4,-7.9,26],[8.3,-9.4,25]]){
    for(let i=0;i<amount;i++){
      stalks.push({x:cx+(rand()-.5)*2.1,z:cz+(rand()-.5)*4.0,
        h:3.4+rand()*3.8,r:.044+rand()*.076,turn:rand()*6.28,tone:rand()});
    }
  }
  const stem=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,7),material(0xffffff),stalks.length);
  const ring=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,5,1,true),material(0xadb45a),stalks.length*6);
  const leafGeo=new T.BufferGeometry();
  leafGeo.setAttribute('position',new T.Float32BufferAttribute([
    0,0,0, .52,.06,-.12,1.13,.20,0, .52,.03,.12, .51,.095,0,
  ],3));
  leafGeo.setIndex([0,1,4,1,2,4,2,3,4,3,0,4]);leafGeo.computeVertexNormals();
  const leafMat=new T.MeshStandardMaterial({color:0xffffff,side:T.DoubleSide,roughness:.8});
  const leaves=new T.InstancedMesh(leafGeo,leafMat,stalks.length*12);
  const form=new T.Object3D();
  const color=new T.Color();
  for(const [i,s] of stalks.entries()){
    const y=heightAt(s.x,s.z);
    form.position.set(s.x,y+s.h/2,s.z);form.rotation.set(0,0,0);form.scale.set(s.r,s.h,s.r);form.updateMatrix();
    stem.setMatrixAt(i,form.matrix);
    stem.setColorAt(i,color.set(0x335a41).lerp(new T.Color(0x839557),s.tone));
    for(let n=0;n<6;n++){
      form.position.y=y+s.h*(n+1)/7;
      form.scale.set(s.r*1.11,.023,s.r*1.11);form.updateMatrix();ring.setMatrixAt(i*6+n,form.matrix);
    }
    for(let j=0;j<12;j++){
      const level=Math.floor(j/4);
      const turn=s.turn+j*.97;
      const length=.39+rand()*.75;
      form.position.set(s.x+.11*Math.cos(turn),y+s.h*(.52+.16*level),s.z+.11*Math.sin(turn));
      form.rotation.set(.15+rand()*.25,turn,.15+rand()*.28);
      form.scale.set(length,.9,1.22);form.updateMatrix();
      leaves.setMatrixAt(i*12+j,form.matrix);
      leaves.setColorAt(i*12+j,color.set(0x264a36).lerp(new T.Color(0x9caf58),rand()));
    }
  }
  stem.castShadow=true;stem.receiveShadow=true;
  leaves.castShadow=false;leaves.receiveShadow=true;
  scene.add(stem,ring,leaves);

  const grassGeo=new T.BufferGeometry();
  grassGeo.setAttribute('position',new T.Float32BufferAttribute([-.045,0,0,.05,0,0,.11,.43,0,-.05,0,0,0,.34,.11,.015,0,.14],3));
  grassGeo.computeVertexNormals();
  const tuft=new T.InstancedMesh(grassGeo,new T.MeshStandardMaterial({color:0x839953,side:T.DoubleSide}),190);
  let n=0;
  while(n<tuft.count){
    const x=-8.8+rand()*17,z=-9.8+rand()*18;
    if(Math.abs(x+3.15)<1.0||Math.abs(x-river(z))<1.02||Math.abs(z-1)<.92)continue;
    const size=.45+rand()*.9;
    form.position.set(x,heightAt(x,z),z);
    form.rotation.set(0,rand()*6.28,0);form.scale.setScalar(size);form.updateMatrix();tuft.setMatrixAt(n++,form.matrix);
  }
  scene.add(tuft);
  inspect?.({ ground: terrain, water, vegetation: [stem, ring, leaves, tuft], obstacles });
  return (seconds:number,motion:boolean)=>{
    current.forEach((streak,i)=>{
      const z=-12+(1.98*i+(motion?seconds*.43:0))%24;
      streak.position.set(river(z)+Math.sin(i*1.82)*.66,-.175,z);
    });
  };
}
