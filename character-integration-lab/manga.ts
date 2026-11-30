import * as T from 'three';

// Use the Three.js normal and texture path, then apply a character-specific light and tone ramp.
const bands = /* glsl */ `
uniform vec3 mangaDirection;
uniform float mangaCut;
uniform float mangaHigh;
uniform float mangaNormalDetail;
uniform vec3 mangaShadow;
vec3 getGradientIrradiance(vec3 normal, vec3 lightDirection) {
  return vec3(1.0);
}
`;

const lighting = /* glsl */ `
  vec3 key = normalize(mat3(viewMatrix) * mangaDirection);
  vec3 inkNormal = normalize(mix(nonPerturbedNormal, normal, mangaNormalDetail));
  float value = dot(inkNormal, key);
  float edge = max(0.012, fwidth(value) * 0.7);
  float mainBand = smoothstep(mangaCut - edge, mangaCut + edge, value);
  float lightBand = smoothstep(0.68 - edge, 0.68 + edge, value) * mangaHigh;
  vec3 lit = mix(mangaShadow, vec3(1.05, 1.02, 0.96), mainBand);
  lit = mix(lit, vec3(1.24, 1.19, 1.10), lightBand);
  float rim = smoothstep(0.67, 0.84, 1.0 - max(dot(inkNormal, normalize(vViewPosition)), 0.0));
  vec3 outgoingLight = diffuseColor.rgb * lit + totalEmissiveRadiance;
  outgoingLight += vec3(0.06, 0.11, 0.14) * rim * mainBand * mix(0.35, 1.0, mangaHigh);
`;

const hullVertex = /* glsl */ `
uniform vec2 viewport;
uniform float width;
void main() {
  vec4 view = modelViewMatrix * vec4(position, 1.0);
  vec4 clip = projectionMatrix * view;
  vec4 expanded = projectionMatrix * vec4(view.xyz + normalize(normalMatrix * normal) * 0.03, 1.0);
  vec2 direction = (expanded.xy / expanded.w - clip.xy / clip.w) * viewport;
  clip.xy += direction / max(length(direction), 0.0001) * 2.0 * width * clip.w / viewport;
  gl_Position = clip;
}
`;
const hullFragment = /* glsl */ `
void main() {
  gl_FragColor = vec4(0.009, 0.009, 0.017, 1.0);
  #include <colorspace_fragment>
}
`;

export function makeMangaVariant(root: T.Group) {
  const styles = new Map<T.MeshStandardMaterial, T.MeshToonMaterial>();
  const layers: { mesh: T.Mesh; original: T.Material | T.Material[]; manga: T.Material | T.Material[]; hull?: T.Mesh }[] = [];
  const uniforms = {
    mangaDirection: { value: new T.Vector3(-0.48, 0.75, 0.65).normalize() },
    mangaCut: { value: 0.22 },
    mangaHigh: { value: 1 },
    mangaNormalDetail: { value: 0.35 },
    mangaShadow: { value: new T.Color(0xae9dc4) },
  };
  const outline = new T.ShaderMaterial({
    vertexShader: hullVertex, fragmentShader: hullFragment, side: T.BackSide,
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2,
    uniforms: { width: { value: 1.8 }, viewport: { value: new T.Vector2(1, 1) } },
  });

  function stylize(source: T.Material) {
    if (!(source instanceof T.MeshStandardMaterial)) return source;
    const cached = styles.get(source);
    if (cached) return cached;
    const paint = new T.MeshToonMaterial({
      color: source.color, map: source.map, normalMap: source.normalMap, normalMapType: source.normalMapType,
      normalScale: source.normalScale, vertexColors: source.vertexColors, side: source.side,
      emissive: source.emissive, emissiveIntensity: source.emissiveIntensity,
      emissiveMap: source.emissiveMap, opacity: source.opacity, transparent: source.transparent,
      alphaMap: source.alphaMap, alphaTest: source.alphaTest, depthWrite: source.depthWrite,
    });
    Object.assign(paint, { flatShading: source.flatShading });
    paint.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, uniforms);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <gradientmap_pars_fragment>', bands)
        .replace(/\/\/ accumulation[\s\S]*?(?=\s+#include <opaque_fragment>)/, lighting);
    };
    styles.set(source, paint);
    return paint;
  }

  root.traverse(object => {
    if (!(object instanceof T.Mesh)) return;
    const original = object.material;
    const list = Array.isArray(original) ? original : [original];
    const converted = list.map(stylize);
    const manga = Array.isArray(original) ? converted : converted[0];
    // Deformed, masked, blended and mixed-material surfaces need their own outline strategy.
    const eligible = !(object instanceof T.SkinnedMesh) && !object.morphTargetInfluences &&
      object.geometry.hasAttribute('normal') && list.length === 1 &&
      list[0] instanceof T.MeshStandardMaterial && !list[0].transparent && list[0].alphaTest === 0;
    const hull = eligible ? new T.Mesh(object.geometry, outline) : undefined;
    if (hull) hull.visible = false;
    // Opaque depth draws need no albedo. Avoid the shared shadow material retaining the bitmap.
    if (list.every(material => !material.transparent && material.alphaTest === 0)) {
      object.onBeforeShadow = (_renderer, _object, _camera, _shadowCamera, _geometry, depth) => {
        if (depth instanceof T.MeshDepthMaterial) depth.map = depth.alphaMap = null;
      };
    }
    object.castShadow = true;
    object.receiveShadow = true;
    layers.push({ mesh: object, original, manga, hull });
  });
  for (const { mesh, hull } of layers) if (hull) mesh.add(hull);

  return {
    setMode(manga: boolean, high: boolean, width: number, cut: number, viewport: T.Vector2) {
      uniforms.mangaHigh.value = Number(high);
      uniforms.mangaCut.value = cut;
      outline.uniforms.width.value = high ? width : width * 0.65;
      outline.uniforms.viewport.value.copy(viewport);
      for (const item of layers) {
        item.mesh.material = manga ? item.manga : item.original;
        if (item.hull) item.hull.visible = manga && width > 0;
      }
    },
    dispose() {
      for (const { mesh, original, hull } of layers) {
        mesh.material = original;
        if (hull) hull.removeFromParent();
      }
      for (const material of styles.values()) material.dispose();
      outline.dispose();
    },
  };
}
