import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const fileLimit = 24 * 1024 * 1024;
const allowedExtensions = new Set(['KHR_texture_transform', 'KHR_mesh_quantization']);

export function inspectEmbeddedGlb(data: ArrayBuffer) {
  if (data.byteLength < 20 || data.byteLength > fileLimit) throw new Error('GLB 必須小於 24 MiB。');
  const header = new DataView(data);
  if (header.getUint32(0, true) !== 0x46546c67 || header.getUint32(4, true) !== 2 ||
      header.getUint32(8, true) !== data.byteLength || header.getUint32(16, true) !== 0x4e4f534a) {
    throw new Error('請選擇有效的 GLB 2.0 檔案。');
  }
  const end = 20 + header.getUint32(12, true);
  if (end + 8 > data.byteLength || header.getUint32(end + 4, true) !== 0x004e4942 ||
      end + 8 + header.getUint32(end, true) !== data.byteLength) throw new Error('GLB 必須包含內嵌的二進位資料。');
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 20, end - 20)));
  if (json.buffers?.length !== 1 || !json.meshes?.length ||
      [...json.buffers, ...(json.images ?? [])].some(item => Object.hasOwn(item, 'uri')) ||
      (json.images ?? []).some((item: { bufferView?: number }) => !Number.isInteger(item.bufferView))) {
    throw new Error('所有模型資料與貼圖都必須內嵌。');
  }
  const unsupported = [...(json.extensionsUsed ?? []), ...(json.extensionsRequired ?? [])]
    .filter(name => !allowedExtensions.has(name));
  if (unsupported.length) throw new Error(`此實驗尚未支援 ${unsupported.join(', ')}。`);
}

function inventory(root: T.Object3D) {
  const geometries = new Set<T.BufferGeometry>();
  const materials = new Set<T.Material>();
  const textures = new Set<T.Texture>();
  const bitmaps = new Set<ImageBitmap>();
  root.traverse(object => {
    if (!(object instanceof T.Mesh)) return;
    geometries.add(object.geometry);
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      materials.add(material);
      for (const value of Object.values(material)) {
        if (!(value instanceof T.Texture)) continue;
        textures.add(value);
        if (typeof ImageBitmap !== 'undefined' && value.image instanceof ImageBitmap) bitmaps.add(value.image);
      }
    }
  });
  return { geometries, materials, textures, bitmaps };
}

export function disposeTree(root: T.Object3D) {
  const { geometries, materials, textures, bitmaps } = inventory(root);
  const skeletons = new Set<T.Skeleton>();
  root.traverse(object => { if (object instanceof T.SkinnedMesh) skeletons.add(object.skeleton); });
  for (const skeleton of skeletons) skeleton.dispose();
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
  for (const texture of textures) texture.dispose();
  for (const bitmap of bitmaps) bitmap.close();
}

function baseBounds(root: T.Object3D) {
  const targets = new Map<number[], number[]>();
  root.traverse(object => {
    if (!(object instanceof T.Mesh) || !object.morphTargetInfluences) return;
    const weights = object.morphTargetInfluences;
    targets.set(weights, weights.slice());
    weights.fill(0);
  });
  try {
    return new T.Box3().setFromObject(root, true);
  } finally {
    for (const [weights, previous] of targets) previous.forEach((value, index) => { weights[index] = value; });
  }
}

export async function readCharacter(file: File, expectedSha256?: string, fixedBaseBounds = false) {
  if (file.size > fileLimit) throw new Error('GLB 必須小於 24 MiB。');
  const data = await file.arrayBuffer();
  if (expectedSha256) {
    if (!globalThis.crypto?.subtle) throw new Error('SHA-256 驗證需要 HTTPS 或同裝置 localhost。');
    const digest = await crypto.subtle.digest('SHA-256', data);
    const actual = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
    if (actual !== expectedSha256) throw new Error('SHA-256 不符。請從私人封存選擇正式 Eiku V1.0 GLB。');
  }
  inspectEmbeddedGlb(data);
  const manager = new T.LoadingManager();
  manager.setURLModifier(url => {
    if (!url.startsWith('blob:')) throw new Error('此實驗拒絕外部 GLB 資源。');
    return url;
  });
  const gltf = await new GLTFLoader(manager).parseAsync(data, '');
  const parsedScene = new T.Group();
  parsedScene.add(...gltf.scenes);
  try {
    const { geometries, materials, textures } = inventory(parsedScene);
    const arrays = new Set<ArrayBufferLike>();
    let vertices = 0;
    let triangles = 0;
    let normals = 0;
    for (const geometry of geometries) {
      const position = geometry.getAttribute('position');
      vertices += position.count;
      triangles += Math.floor((geometry.index?.count ?? position.count) / 3);
      if (geometry.hasAttribute('normal')) normals++;
      for (const attribute of [...Object.values(geometry.attributes), ...(geometry.index ? [geometry.index] : []),
        ...Object.values(geometry.morphAttributes).flatMap(attributes => attributes ?? [])]) {
        arrays.add(attribute.array.buffer);
      }
    }
    const images = [...textures].map(texture => ({
      width: Number((texture.image as { width?: number }).width), height: Number((texture.image as { height?: number }).height),
      colorSpace: texture.colorSpace, mipmaps: texture.generateMipmaps,
    }));
    const textureBytes = images.reduce((sum, image) =>
      sum + Math.ceil(image.width * image.height * 4 * (image.mipmaps ? 4 / 3 : 1)), 0);
    if (!triangles || triangles > 200_000 || !Number.isFinite(textureBytes) ||
      images.some(image => image.width > 2048 || image.height > 2048) || textureBytes > 48 * 1024 * 1024) {
      throw new Error('GLB 超出此實驗的三角形或貼圖預算。');
    }
    const bounds = fixedBaseBounds ? baseBounds(gltf.scene) : new T.Box3().setFromObject(gltf.scene);
    const size = bounds.getSize(new T.Vector3());
    if (!size.toArray().every(Number.isFinite) || size.y <= 0) throw new Error('GLB 缺少有效的角色邊界。');
    const center = bounds.getCenter(new T.Vector3());
    const actor = new T.Group();
    const pivot = new T.Group();
    actor.add(pivot);
    pivot.add(gltf.scene);
    pivot.position.set(-center.x, -bounds.min.y, -center.z);
    actor.scale.setScalar(1.82 / size.y);
    return {
      actor, animations: gltf.animations,
      stats: {
        fileBytes: file.size, vertices, triangles, geometries: geometries.size, normals,
        materials: materials.size, images,
        geometryBytes: [...arrays].reduce((sum, array) => sum + array.byteLength, 0), textureBytes,
      },
      dispose() {
        parsedScene.add(gltf.scene);
        disposeTree(parsedScene);
        actor.removeFromParent();
      },
    };
  } catch (error) {
    disposeTree(parsedScene);
    throw error;
  }
}
