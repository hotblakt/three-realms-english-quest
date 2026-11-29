export type Point = { x: number; z: number };
export const playerStart = { x: -3.15, z: 3.2 };
export const enemyStart = { x: -2.75, z: -.7 };
export const bridgeZ = 1;
export const river = (z: number) => 1.6 + .65 * Math.sin(.37 * z);
export const rockClusters: readonly [number, number, number][] = [
  [-6.3, 1.6, .75], [-6, -3.4, .94], [-.8,-4.5,.66], [3.7,-3,.82], [5.1,2,.9], [-.65,4.9,.53],
];
export const lanternPosition = { x:-1.72, z:1.75 };

export function isWalkable(x: number, z: number) {
  if (x < -7.3 || x > 6.7 || z < -7.4 || z > 6.1) return false;
  if (Math.abs(z - bridgeZ) > .64 && Math.abs(x - river(z)) < .91) return false;
  if (Math.hypot(x-lanternPosition.x,z-lanternPosition.z)<.43) return false;
  return rockClusters.every(([rx,rz,r])=> Math.hypot(x-rx,z-rz)>r+.15);
}

export function advance(point: Point, dx: number, dz: number) {
  // Slice the segment so a long frame or dash cannot jump across closed ground.
  const count = Math.max(1, Math.ceil(Math.hypot(dx,dz)/.1));
  for(let i=0;i<count;i++){
    if(isWalkable(point.x+dx/count,point.z)) point.x+=dx/count;
    if(isWalkable(point.x,point.z+dz/count)) point.z+=dz/count;
  }
}

export function connects(origin: Point, target: Point, yaw: number) {
  const x=target.x-origin.x,z=target.z-origin.z;
  const distance=Math.hypot(x,z);
  if(distance>1.65 || (distance>.3 && (Math.sin(yaw)*x+Math.cos(yaw)*z)/distance<.5)) return false;
  for(let i=1;i<=8;i++) if(!isWalkable(origin.x+x*i/8,origin.z+z*i/8)) return false;
  return true;
}
