import * as T from 'three';
import { type ForestParts, heightAt } from '../forest-3d-lab/environment';
import { lanternPosition, river } from '../forest-3d-lab/rules';

function seededRandom() {
  let state = 71393;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

type Instance = { matrix: T.Matrix4; color: T.Color };
function instances(geometry: T.BufferGeometry, material: T.Material, rows: Instance[]) {
  const batch = new T.InstancedMesh(geometry, material, rows.length);
  rows.forEach(({ matrix, color }, i) => {
    batch.setMatrixAt(i, matrix);
    batch.setColorAt(i, color);
  });
  batch.computeBoundingSphere();
  return batch;
}

function culm(bend: number) {
  // The ring ridges and internode tonal bands share one mesh and shadow draw.
  const levels: [number, number, number][] = [[0, 1, .73]];
  for (const t of [.15, .31, .48, .66, .84]) {
    levels.push([t - .008, 1, .76], [t, 1.11, 1]);
  }
  levels.push([1, .45, .9]);
  const sides = 5, points = [], colors = [], index = [];
  const bark = new T.Color();
  for (const [t, radius, light] of levels) {
    for (let i = 0; i < sides; i++) {
      const a = i * Math.PI * 2 / sides;
      points.push(Math.cos(a) * radius * (1 - .27 * t) + bend * t * t, t, Math.sin(a) * radius * (1 - .27 * t));
      bark.setRGB(light * (.82 + .18 * Math.cos(a)), light, light * .9);
      colors.push(...bark.toArray());
    }
  }
  for (let row = 0; row < levels.length - 1; row++) {
    for (let i = 0; i < sides; i++) {
      const a = row * sides + i, b = row * sides + (i + 1) % sides;
      index.push(a, a + sides, b, b, a + sides, b + sides);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

function spray() {
  // One folded polygon per leaf. Leaves spread from a sheathed branch.
  const positions = [], index = [], colors = [];
  for (const [i, t, sign, length] of [
    [0,.15,-1,.55], [1,.24,1,.65], [2,.38,-1,.73], [3,.48,1,.63],
    [4,.62,-1,.57], [5,.78,1,.46], [6,.86,-1,.37], [7,.94,1,.34],
  ]) {
    const x = t * 1.5, z = sign * length * .8, y = Math.sin(t * 2.8) * .10;
    const start = positions.length / 3;
    positions.push(x,y,0, x+length*.32,y+.02,z*.38-.055, x+length*.81,y-.09,z,
      x+length*.21,y+.015,z*.43+.065, x+length*.29,y+.055,z*.4);
    const tint = i % 2 ? .91 : .76;
    for (const h of [.85, tint, .98, tint * .79, 1]) colors.push(h, h, h);
    index.push(start,start+1,start+4,start+1,start+2,start+4,start+2,start+3,start+4,start+3,start,start+4);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

function terrainMaterial(source: T.MeshStandardMaterial) {
  const material = source.clone();
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec2 inkGround;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n inkGround = position.xz;');
    shader.fragmentShader = /* glsl */ `
varying vec2 inkGround;
float pigment(vec2 p) {
  vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float wash(vec2 p) {
  vec2 f = fract(p), i = floor(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(pigment(i),pigment(i+vec2(1,0)),f.x),
    mix(pigment(i+vec2(0,1)),pigment(i+vec2(1,1)),f.x),f.y);
}
` + shader.fragmentShader.replace('#include <color_fragment>', /* glsl */ `
#include <color_fragment>
float trail = 1.0-smoothstep(0.58,1.16,abs(inkGround.x+3.12+.30*sin(inkGround.y*.64)));
float clump = smoothstep(.35,.66,wash(inkGround*1.35));
float grain = wash(inkGround*6.5);
vec3 moss = mix(vec3(.024,.076,.063),vec3(.111,.229,.108),clump);
vec3 clay = mix(vec3(.18,.115,.073),vec3(.46,.32,.17),clump*.72+grain*.28);
diffuseColor.rgb = mix(moss,clay,trail) * (0.86+.28*grain);
`);
  };
  return material;
}

function streamMaterial(source: T.MeshStandardMaterial) {
  const material = source.clone();
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec2 streamXZ;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n streamXZ = position.xz;');
    shader.fragmentShader = 'varying vec2 streamXZ;\n' + shader.fragmentShader.replace(
      '#include <color_fragment>', /* glsl */ `
#include <color_fragment>
float center=1.6+.65*sin(.37*streamXZ.y);
float bank=smoothstep(.48,.91,abs(streamXZ.x-center));
float wave=sin(streamXZ.y*9.4+streamXZ.x*4.7+sin(streamXZ.x*19.0)*1.9);
float broken=smoothstep(.91,.99,wave)*smoothstep(.08,.81,.5+.5*sin(streamXZ.x*48.0+streamXZ.y*1.2));
diffuseColor.rgb=mix(vec3(.012,.103,.117),vec3(.035,.295,.239),bank);
diffuseColor.rgb+=vec3(.10,.25,.21)*broken*(.11+bank*.32);
`);
  };
  return material;
}

function shafts() {
  // Three bounded, soft-edged scene-space cards aligned with the key, not a screen filter.
  const geometry = new T.PlaneGeometry(1, 1);
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
    vertexShader: /* glsl */ `
varying vec2 st;
void main() {
  st=uv;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
}`,
    fragmentShader: /* glsl */ `
varying vec2 st;
void main() {
  float spread=mix(.68,.23,st.y);
  float soft=1.0-smoothstep(0.03,spread,abs(st.x-.5));
  float fade=smoothstep(.0,.25,st.y)*(1.0-smoothstep(.66,1.0,st.y));
  gl_FragColor=vec4(.94,.70,.39,soft*fade*.12);
  #include <colorspace_fragment>
}`,
  });
  material.forceSinglePass = true;
  const group = new T.Group();
  const axis = new T.Vector3(-.55, 1, -.32).normalize();
  const place = new T.Vector3();
  for (const [x, z, width, height] of [[-3.8,-1.6,2.1,8.3],[.15,-2.9,2.8,9.3],[3.5,-5.4,2.5,10.4]]) {
    const card = new T.Mesh(geometry, material);
    card.position.copy(place.set(x,.10,z)).addScaledVector(axis,height * .5);
    card.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis);
    card.scale.set(width,height,1);
    group.add(card);
  }
  return group;
}

export function createArt(scene: T.Scene, parts: ForestParts, ambient: T.HemisphereLight, key: T.DirectionalLight, reserve?: (x: number, z: number) => boolean) {
  const group = new T.Group(), fine = new T.Group();
  const random = seededRandom(), dummy = new T.Object3D();
  const rows = (x:number,y:number,z:number,sx:number,sy:number,sz:number,rx:number,ry:number,rz:number,color:T.Color) => {
    dummy.position.set(x,y,z);
    dummy.scale.set(sx,sy,sz);
    dummy.rotation.set(rx,ry,rz);
    dummy.updateMatrix();
    return { matrix: dummy.matrix.clone(), color };
  };
  const forest = [[-6.9,-1.8,23],[-6.0,-5.4,24],[-.25,-6.9,20],[4.7,-4.8,26],
    [6.3,-.2,22],[-7.5,4.9,15],[6.0,5.5,13],[-9.4,-8.6,19],[8.2,-9.7,19],[-3.1,-12,19]];
  const stems: Instance[][] = [[], [], []], leaves: Instance[] = [], accents: Instance[] = [], understory: Instance[] = [];
  const colors = (a:number,b:number) => new T.Color(a).lerp(new T.Color(b),random());
  for (const [cx,cz,count] of forest) {
    for (let i = 0; i < count; i++) {
      const x=cx+(random()-.5)*2.65,z=cz+(random()-.5)*4.5,y=heightAt(x,z);
      if (reserve?.(x,z) || Math.abs(x-river(z)) < 1.13 || Math.hypot(x+3.12,z+6.2)<1.35) continue;
      const height=3.8+random()*4.9, radius=.044+random()*.067, turn=random()*6.283;
      const family=i%stems.length;
      stems[family].push(rows(x,y,z,radius,height,radius,(random()-.5)*.10,turn,(random()-.5)*.115,
        colors(0x17483e,0x94a86a)));
      for (let j=0;j<4;j++) {
        const spin=turn+j*2.37, span=.63+random()*.62, level=.53+j*.115;
        const leaf=rows(x+Math.cos(spin)*.08,y+height*level,z+Math.sin(spin)*.08,span,span,span,
          random()*.38-.19,spin,random()*.36-.18,colors(0x215245,0x9ab967));
        (j===3 ? accents : leaves).push(leaf);
      }
    }
  }
  const opaque = new T.MeshStandardMaterial({ vertexColors:true, roughness:.84 });
  const leafy = new T.MeshStandardMaterial({ vertexColors:true, roughness:.91, side:T.DoubleSide });
  for (const [i,data] of stems.entries()) {
    const bamboo = instances(culm([-.75,1.65,3.35][i]), opaque, data);
    bamboo.castShadow = true;
    bamboo.receiveShadow = true;
    group.add(bamboo);
  }
  const canopy = spray();
  const mainLeaves = instances(canopy,leafy,leaves);
  mainLeaves.receiveShadow = true;
  group.add(mainLeaves);
  fine.add(instances(canopy,leafy,accents));
  for (let i=0;i<400;i++) {
    const x=-8.5+random()*16.5,z=-10+random()*17.1;
    if (reserve?.(x,z) || Math.abs(x+3.1)<1.0 || Math.abs(x-river(z))<1.05 ||
       (Math.abs(z-1)<.7 && x>-.05 && x<3.9) || Math.hypot(x-lanternPosition.x,z-lanternPosition.z)<.66) continue;
    const size=.22+random()*.43;
    understory.push(rows(x,heightAt(x,z)+.02,z,size,size,size,random()*.42,random()*6.283,.28+random()*.30,colors(0x29624f,0x9aae61)));
  }
  const lowLeaves = instances(canopy,leafy,understory);
  lowLeaves.receiveShadow = true;
  group.add(lowLeaves);

  const litter: Instance[] = [];
  const stone: Instance[] = [];
  for (let i=0;i<275;i++) {
    const z=-8.2+random()*14.8,x=-3.20+(random()-.5)*3.5;
    const y=heightAt(x,z);
    if (Math.abs(x-river(z))<1.0) continue;
    const size=.026+random()*.10;
    const leaf=rows(x,y+.028,z,size,.010,size*.48,0,random()*6.283,0,colors(0x64522d,0xcbaa54));
    (i%8===0 ? stone : litter).push(leaf);
  }
  const accentMat = new T.MeshStandardMaterial({roughness:.98});
  const pebbles = instances(new T.IcosahedronGeometry(1,0),accentMat,stone);
  const fallen = instances(new T.OctahedronGeometry(1),accentMat,litter);
  group.add(pebbles);
  fine.add(fallen, shafts());
  fine.traverse(object => { if (object instanceof T.Mesh) object.frustumCulled = false; });
  group.add(fine);
  scene.add(group);

  const source = parts.ground.material;
  const enhanced = terrainMaterial(source);
  const landscape = [scene.background, scene.fog] as const;
  const before = [ambient.color.clone(), ambient.groundColor.clone(), key.color.clone(), key.position.clone()] as const;
  const originalWater = parts.water.material;
  const water = streamMaterial(originalWater);
  const fog = new T.FogExp2(0x729893,.051);
  const backdrop = new T.Color(0x90aaa2);
  return {
    set(after:boolean, high:boolean) {
      group.visible = after;
      fine.visible = high;
      for (const mesh of parts.vegetation) mesh.visible = !after;
      parts.ground.material = after ? enhanced : source;
      parts.water.material = after ? water : originalWater;
      scene.background = after ? backdrop : landscape[0];
      scene.fog = after ? fog : landscape[1];
      ambient.color.copy(after ? new T.Color(0xb0dbef) : before[0]);
      ambient.groundColor.copy(after ? new T.Color(0x22404b) : before[1]);
      key.color.copy(after ? new T.Color(0xffd790) : before[2]);
      key.position.copy(after ? new T.Vector3(-8,10,-4.8) : before[3]);
      ambient.intensity = after ? 1.94 : 2.1;
      key.intensity = after ? 2.52 : 2.45;
    },
    dispose() {
      parts.ground.material = source;
      parts.water.material = originalWater;
      enhanced.dispose();
      water.dispose();
      group.traverse(node => { if (node instanceof T.InstancedMesh) node.dispose(); });
    },
  };
}
