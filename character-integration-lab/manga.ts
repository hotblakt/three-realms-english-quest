import { v12Lighting } from './v12-look';
import { animeLighting } from './anime-look';
import * as T from 'three';
import { eikuLighting, eikuRegions } from './eiku-look';

const eikuVertex = /* glsl */ `
uniform mat4 eikuSpace;
varying vec3 vActorPoint;
`;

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
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
void main() {
  #include <morphinstance_vertex>
  #include <skinbase_vertex>
  #include <beginnormal_vertex>
  #include <morphnormal_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <morphtarget_vertex>
  #include <skinning_vertex>
  vec4 view = modelViewMatrix * vec4(transformed, 1.0);
  vec4 clip = projectionMatrix * view;
  vec4 expanded = projectionMatrix * vec4(view.xyz + normalize(normalMatrix * objectNormal) * 0.03, 1.0);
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

export function makeMangaVariant(root: T.Group, eiku = false, supportMorph = false, regionAtlas?: T.Texture, supportSkin = false) {
  const eikuUniforms = {
    eikuSpace: { value: new T.Matrix4() },
    eikuFront: { value: new T.Vector3(0, 0, 1) },
    eikuFaceKey: { value: new T.Vector3() },
    eikuOptimized: { value: 0 },
    eikuStudio: { value: 0 },
  };
  const rootRotation = new T.Quaternion();
  const normalizedScale = new T.Matrix4();
  const styles = new Map<T.MeshStandardMaterial, { manga: T.MeshToonMaterial; refined?: T.MeshToonMaterial }>();
  const layers: { mesh: T.Mesh; original: T.Material | T.Material[]; manga: T.Material | T.Material[]; refined?: T.Material | T.Material[]; hull?: T.Mesh }[] = [];
  const uniforms = {
    mangaDirection: { value: new T.Vector3(-0.48, 0.75, 0.65).normalize() },
    mangaCut: { value: 0.22 },
    mangaHigh: { value: 1 },
    mangaNormalDetail: { value: 0.35 },
    mangaShadow: { value: new T.Color(0xae9dc4) },
  };
  function makeOutline(refined: boolean) {
    const vertexShader = refined ? eikuVertex + 'uniform float eikuOptimized;\nuniform float eikuStudio;\n' + eikuRegions
      .replace('varying vec3 vActorPoint;', '') + hullVertex
      .replace('vec4 view =', 'vActorPoint = (eikuSpace * modelMatrix * vec4(transformed, 1.0)).xyz;\n  vec4 view =')
      .replace('* 2.0 * width', '* 2.0 * width * (1.0 - (0.40 + 0.16 * eikuOptimized + 0.16 * eikuStudio) * eikuRegions().x) * (1.0 - 0.17 * eikuStudio * eikuRegions().y)') : hullVertex;
    const fragmentShader = refined ? hullFragment.replace(
      'vec4(0.009, 0.009, 0.017, 1.0)', 'vec4(0.014, 0.012, 0.029, 1.0)',
    ) : hullFragment;
    return new T.ShaderMaterial({
      vertexShader, fragmentShader, side: T.BackSide,
      polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2,
      uniforms: { width: { value: 1.8 }, viewport: { value: new T.Vector2(1, 1) }, ...eikuUniforms },
    });
  }
  const outline = makeOutline(false);
  const refinedOutline = eiku ? makeOutline(true) : undefined;
  let refine = false;

  function stylize(source: T.Material) {
    if (!(source instanceof T.MeshStandardMaterial)) return { manga: source, refined: undefined };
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
    const useBaseline: T.Material['onBeforeCompile'] = shader => {
      Object.assign(shader.uniforms, uniforms);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <gradientmap_pars_fragment>', bands)
        .replace(/\/\/ accumulation[\s\S]*?(?=\s+#include <opaque_fragment>)/, lighting);
    };
    paint.onBeforeCompile = useBaseline;
    const refined = eiku ? paint.clone() : undefined;
    if (refined) {
      Object.assign(refined, { flatShading: source.flatShading });
      refined.onBeforeCompile = (shader, renderer) => {
        useBaseline(shader, renderer);
        Object.assign(shader.uniforms, eikuUniforms);
        shader.vertexShader = eikuVertex + shader.vertexShader.replace(
          '#include <project_vertex>',
          '#include <project_vertex>\n  vActorPoint = (eikuSpace * modelMatrix * vec4(transformed, 1.0)).xyz;',
        );
        // The distributed Three.js shader drops comments. Insert E at a stable chunk
        // boundary and leave D's observed r187 fragment output unchanged.
        const studioPaint = lighting.replace('vec3 outgoingLight =', 'outgoingLight =') +
          (regionAtlas ? v12Lighting : eikuLighting.replace('  outgoingLight = paint', animeLighting + '  outgoingLight = paint'));
        if (regionAtlas) shader.uniforms.eikuRegionAtlas = { value: regionAtlas };
        shader.fragmentShader = 'uniform vec3 eikuFaceKey;\nuniform float eikuOptimized;\nuniform float eikuStudio;\n' +
          (regionAtlas ? 'uniform sampler2D eikuRegionAtlas;\n' : '') + eikuRegions + shader.fragmentShader.replace(lighting, lighting + eikuLighting)
            .replace('#include <opaque_fragment>', `if (eikuStudio > 0.5) { ${studioPaint} }\n#include <opaque_fragment>`);
      };
      refined.customProgramCacheKey = () => regionAtlas ? 'eiku-manga-v12' : 'eiku-manga-v1';
    }
    const style = { manga: paint, refined };
    styles.set(source, style);
    return style;
  }

  root.traverse(object => {
    if (!(object instanceof T.Mesh)) return;
    const original = object.material;
    const list = Array.isArray(original) ? original : [original];
    const styles = list.map(stylize);
    const converted = styles.map(style => style.manga);
    const manga = Array.isArray(original) ? converted : converted[0];
    const specialized = eiku ? styles.map(style => style.refined ?? style.manga) : undefined;
    const refined = Array.isArray(original) ? specialized : specialized?.[0];
    // The review hull shares weights for unskinned morphs. Masked and blended meshes use their original silhouette.
    const eligible = (supportSkin || !(object instanceof T.SkinnedMesh)) && (supportMorph || !object.morphTargetInfluences) &&
      object.geometry.hasAttribute('normal') && list.length === 1 &&
      list[0] instanceof T.MeshStandardMaterial && !list[0].transparent && list[0].alphaTest === 0;
    const hull = !eligible ? undefined : object instanceof T.SkinnedMesh
      ? new T.SkinnedMesh(object.geometry, outline) : new T.Mesh(object.geometry, outline);
    if (hull instanceof T.SkinnedMesh && object instanceof T.SkinnedMesh) {
      hull.bindMode = object.bindMode;
      hull.bind(object.skeleton, object.bindMatrix);
      hull.frustumCulled = false;
    }
    if (hull) {
      hull.visible = false;
      if (object.morphTargetInfluences) hull.morphTargetInfluences = object.morphTargetInfluences;
    }
    // Opaque depth draws need no albedo. Avoid the shared shadow material retaining the bitmap.
    if (list.every(material => !material.transparent && material.alphaTest === 0)) {
      object.onBeforeShadow = (_renderer, _object, _camera, _shadowCamera, _geometry, depth) => {
        if (depth instanceof T.MeshDepthMaterial) depth.map = depth.alphaMap = null;
      };
    }
    object.castShadow = true;
    object.receiveShadow = true;
    layers.push({ mesh: object, original, manga, refined, hull });
  });
  for (const { mesh, hull } of layers) if (hull) mesh.add(hull);

  return {
    setMode(manga: boolean, high: boolean, width: number, cut: number, viewport: T.Vector2) {
      uniforms.mangaHigh.value = Number(high);
      uniforms.mangaCut.value = cut;
      const ink = refine && refinedOutline ? refinedOutline : outline;
      ink.uniforms.width.value = high ? width : width * 0.65;
      ink.uniforms.viewport.value.copy(viewport);
      for (const item of layers) {
        item.mesh.material = manga ? (refine ? item.refined ?? item.manga : item.manga) : item.original;
        if (item.hull) {
          item.hull.material = ink;
          item.hull.visible = manga && width > 0;
        }
      }
    },
    setRefinement(active: boolean, frontDegrees: number, optimized = false, studio = false) {
      if (!eiku) return;
      root.updateWorldMatrix(true, false);
      // Keep coordinates in height units (1.0 at the crown), independent of GLB units.
      normalizedScale.makeScale(root.scale.x / 1.82, root.scale.y / 1.82, root.scale.z / 1.82);
      eikuUniforms.eikuSpace.value.copy(root.matrixWorld).invert().premultiply(normalizedScale);
      const yaw = T.MathUtils.degToRad(frontDegrees);
      eikuUniforms.eikuFront.value.set(Math.sin(yaw), 0, Math.cos(yaw));
      eikuUniforms.eikuFaceKey.value.copy(eikuUniforms.eikuFront.value);
      eikuUniforms.eikuFaceKey.value.y = 0.47;
      eikuUniforms.eikuFaceKey.value.applyQuaternion(root.getWorldQuaternion(rootRotation)).normalize();
      refine = active;
      eikuUniforms.eikuOptimized.value = Number(optimized);
      eikuUniforms.eikuStudio.value = Number(studio);
    },
    dispose() {
      for (const { mesh, original, hull } of layers) {
        mesh.material = original;
        if (hull) hull.removeFromParent();
      }
      for (const style of styles.values()) {
        style.manga.dispose();
        style.refined?.dispose();
      }
      outline.dispose();
      refinedOutline?.dispose();
    },
  };
}
