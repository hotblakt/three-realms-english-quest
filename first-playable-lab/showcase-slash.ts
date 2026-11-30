import * as T from 'three';

const segments = 20;
const ribbonCount = 3;
const verticesPerSegment = 6;
const vertexCount = segments * ribbonCount * verticesPerSegment;
const sweeps = [
  { span: 2.32, reach: .75, width: .22, lift: .23, direction: 1, color: 0x47e6cf },
  { span: 2.66, reach: .84, width: .26, lift: .30, direction: -1, color: 0x85b7ff },
  { span: 2.88, reach: .94, width: .33, lift: .37, direction: 1, color: 0xffbf67 },
] as const;
const paper = new T.Color(0xfff8db);
const ink = new T.Color(0x16343e);

/** Renders a presentation-only crescent. The caller owns the combat window. */
export function createShowcaseSlash(scene: T.Scene) {
  const geometry = new T.BufferGeometry();
  const positions = new T.BufferAttribute(new Float32Array(vertexCount * 3), 3).setUsage(T.DynamicDrawUsage);
  const colors = new T.BufferAttribute(new Float32Array(vertexCount * 4), 4).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position', positions);
  geometry.setAttribute('color', colors);
  const material = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    toneMapped: false,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.visible = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  scene.add(mesh);

  const stageColors = sweeps.map(sweep => new T.Color(sweep.color));

  function draw(origin: T.Vector3, yaw: number, progress: number, stage: number, reducedMotion: boolean) {
    const index = Math.min(sweeps.length - 1, Math.max(0, Math.trunc(stage) - 1));
    const sweep = sweeps[index];
    const tint = stageColors[index];
    const time = T.MathUtils.clamp(progress, 0, 1);
    // Keep the head aligned with the swing while a wedge of ink trails behind it.
    const head = reducedMotion ? .87 : .28 + .72 * time;
    const tail = reducedMotion ? .13 : Math.max(0, head - .64);
    const fade = reducedMotion ? .60 : Math.min(1, .62 + time * 5) * (1 - .62 * time ** 3);
    let cursor = 0;

    function vertex(offset: number, outward: boolean, layer: number) {
      const phase = T.MathUtils.lerp(tail, head, offset);
      const heading = (phase - .5) * sweep.span * sweep.direction;
      const taper = Math.sin(Math.PI * offset) ** .7;
      const reach = sweep.reach + .08 * Math.sin(Math.PI * phase);
      const width = sweep.width * (.08 + .92 * taper);
      const radialOffset = layer === 0 ? (outward ? width * .56 : -width * .65)
        : layer === 1 ? (outward ? width * .39 : -width * .46)
        : (outward ? width * .45 : width * .25);
      const radius = reach + radialOffset;
      const height = .66 + sweep.lift * (.5 - phase) + radialOffset * .16;
      const color = layer === 0 ? ink : layer === 2 ? paper : (outward ? paper : tint);
      const opacity = fade * (layer === 0 ? .72 : layer === 2 ? .95 : .88) * (.24 + .76 * taper);
      positions.setXYZ(cursor, Math.sin(heading) * radius, height, Math.cos(heading) * radius);
      colors.setXYZW(cursor++, color.r, color.g, color.b, opacity);
    }

    for (let layer = 0; layer < ribbonCount; layer++) {
      for (let segment = 0; segment < segments; segment++) {
        const a = segment / segments;
        const b = (segment + 1) / segments;
        vertex(a, false, layer);
        vertex(a, true, layer);
        vertex(b, true, layer);
        vertex(a, false, layer);
        vertex(b, true, layer);
        vertex(b, false, layer);
      }
    }
    positions.needsUpdate = true;
    colors.needsUpdate = true;
    mesh.position.copy(origin);
    mesh.rotation.y = yaw;
    mesh.visible = true;
  }

  return {
    draw,
    hide() {
      mesh.visible = false;
    },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
