import * as T from 'three';

export type RenderMode = 'A' | 'B' | 'C';

const vertexShader = /* glsl */ `
varying vec3 surfaceNormal;
varying vec3 surfacePosition;
varying vec3 localPosition;
void main() {
  vec4 view = modelViewMatrix * vec4(position, 1.0);
  localPosition = position;
  surfacePosition = view.xyz;
  surfaceNormal = normalMatrix * normal;
  gl_Position = projectionMatrix * view;
}
`;

const fragmentShader = /* glsl */ `
uniform vec3 baseInk;
uniform vec3 shadeInk;
uniform vec3 highlightInk;
uniform vec3 keyDirection;
uniform float finish;
uniform float hair;
uniform float face;
uniform float detail;
varying vec3 surfaceNormal;
varying vec3 surfacePosition;
varying vec3 localPosition;
void main() {
  vec3 n = normalize(surfaceNormal);
  vec3 view = normalize(-surfacePosition);
  float diffuse = dot(n, keyDirection);
  // Shape the head's lighting in its own coordinate system. The benchmark has no face atlas.
  float headLight = 0.32 + localPosition.z * 1.9 + localPosition.y * 0.6 - abs(localPosition.x) * 2.5;
  diffuse = mix(diffuse, headLight, face * finish);
  float edge = max(fwidth(diffuse) * 0.65, 0.012);
  float shadowCut = mix(0.12, 0.22, finish);
  float highlightCut = mix(0.57, 0.68, finish);
  float mid = smoothstep(shadowCut - edge, shadowCut + edge, diffuse);
  float lit = smoothstep(highlightCut - edge, highlightCut + edge, diffuse) * detail;
  vec3 color = mix(shadeInk, baseInk, mid);
  color = mix(color, highlightInk, lit * mix(0.38, 0.72, finish));

  float fresnel = 1.0 - max(dot(n, view), 0.0);
  float rim = smoothstep(0.64, 0.79, fresnel) * smoothstep(0.34, 0.58, diffuse);
  color += vec3(0.14, 0.24, 0.25) * rim * mix(0.33, 0.62, detail);

  float band = abs(localPosition.y + localPosition.x * 0.29 - 0.062);
  float streak = (1.0 - smoothstep(0.011, 0.026, band)) * smoothstep(0.04, 0.15, diffuse);
  color = mix(color, highlightInk, streak * hair * finish * detail * 0.9);
  // Thin broken strokes in the lower shadow of the materials, anchored to the mesh.
  float mark = abs(fract((localPosition.x + localPosition.y * 0.56) * 48.0) - 0.5);
  float hatch = 1.0 - smoothstep(0.07, 0.22, mark);
  float visibleStroke = (1.0 - smoothstep(0.12, 0.38, fwidth(localPosition.x * 48.0)))
    * smoothstep(-0.33, -0.20, diffuse) * (1.0 - smoothstep(-0.08, 0.06, diffuse));
  color *= 1.0 - hatch * visibleStroke * finish * detail * (1.0 - face) * 0.34;
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
`;

const outlineVertex = /* glsl */ `
uniform float width;
uniform vec2 viewport;
void main() {
  vec4 view = modelViewMatrix * vec4(position, 1.0);
  vec4 clip = projectionMatrix * view;
  vec4 pushed = projectionMatrix * vec4(view.xyz + normalize(normalMatrix * normal) * 0.04, 1.0);
  vec2 projected = (pushed.xy / pushed.w - clip.xy / clip.w) * viewport;
  clip.xy += projected / max(length(projected), 0.0001) * width * 2.0 / viewport * clip.w;
  gl_Position = clip;
}
`;

const outlineFragment = /* glsl */ `
void main() {
  gl_FragColor = vec4(0.012, 0.009, 0.023, 1.0);
  #include <colorspace_fragment>
}
`;

export function createMangaMaterials(hero: T.Group, spirit: T.Group) {
  const outline = new T.ShaderMaterial({
    vertexShader: outlineVertex, fragmentShader: outlineFragment, side: T.BackSide,
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2,
    uniforms: { width: { value: 1.8 }, viewport: { value: new T.Vector2(1, 1) } },
  });
  const styles = new Map<number, { paint: T.ShaderMaterial; actor: number }>();
  const meshes: { mesh: T.Mesh; base: T.MeshStandardMaterial; ink: T.Mesh; paint: T.ShaderMaterial; face: boolean }[] = [];
  const keys = [new T.Vector3(-0.48, 0.75, 0.65).normalize(), new T.Vector3(0.38, 0.85, 0.43).normalize()];
  const celKey = new T.Vector3(-0.48, 0.75, 0.65).normalize();
  const viewKey = new T.Vector3();

  for (const [index, root] of [hero, spirit].entries()) {
    root.traverse(object => {
      if (!(object instanceof T.Mesh) || !(object.material instanceof T.MeshStandardMaterial)) return;
      const base = object.material;
      const face = object.userData.mangaRegion === 'face';
      const hair = object.userData.mangaRegion === 'hair';
      const key = base.id * 4 + Number(face) + 2 * Number(hair);
      let paint = styles.get(key)?.paint;
      if (!paint) {
        const color = base.color.clone().lerp(new T.Color(index ? 0x8dc5a0 : 0x7c9fbd), 0.27);
        if (face) color.setHex(0xffc49a);
        if (hair) color.setHex(0x43536b);
        const shade = color.clone().multiplyScalar(0.40).lerp(new T.Color(face ? 0xa95562 : 0x302453), 0.38);
        const highlight = color.clone().lerp(new T.Color(hair ? 0x8cccf6 : 0xffecd1), 0.38);
        paint = new T.ShaderMaterial({
          vertexShader, fragmentShader,
          uniforms: {
            baseInk: { value: color }, shadeInk: { value: shade }, highlightInk: { value: highlight },
            keyDirection: { value: keys[index].clone() }, finish: { value: 0 },
            hair: { value: Number(hair) }, face: { value: Number(face) }, detail: { value: 1 },
          },
        });
        styles.set(key, { paint, actor: index });
      }
      const ink = new T.Mesh(object.geometry, outline);
      ink.frustumCulled = false;
      meshes.push({ mesh: object, base, ink, paint, face });
    });
  }
  for (const { mesh, ink } of meshes) mesh.add(ink);

  return {
    apply(mode: RenderMode, high: boolean, width: number, viewport: T.Vector2) {
      const enabled = mode !== 'A';
      outline.uniforms.viewport.value.copy(viewport);
      outline.uniforms.width.value = mode === 'B' ? (high ? 1.35 : 0.9) : width * (high ? 1 : 0.65);
      for (const { mesh, base, paint, ink, face } of meshes) {
        mesh.material = enabled ? paint : base;
        ink.visible = enabled && outline.uniforms.width.value > 0 && (high || !face);
      }
      for (const { paint } of styles.values()) {
        paint.uniforms.finish.value = Number(mode === 'C');
        paint.uniforms.detail.value = Number(high);
      }
    },
    updateLight(camera: T.Camera, mode: RenderMode) {
      if (mode === 'A') return;
      camera.updateMatrixWorld();
      for (const { paint, actor } of styles.values()) {
        const key = mode === 'C' ? keys[actor] : celKey;
        viewKey.copy(key).transformDirection(camera.matrixWorldInverse);
        paint.uniforms.keyDirection.value.copy(viewKey);

      }
    },
    dispose() {
      for (const { mesh, base, ink } of meshes) {
        mesh.material = base;
        mesh.remove(ink);
      }
      outline.dispose();
      for (const { paint } of styles.values()) paint.dispose();
    },
  };
}
