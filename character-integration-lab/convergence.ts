import { Mesh, Texture, NearestFilter, NoColorSpace, type Object3D } from 'three';
import { readCharacter } from './asset';

export const eikuV10Sha256 = '945ae41a1564456c81c8cd6af83547e7691de2840e1721ac9077f2f6603703b6';
const v11Sha256 = '63f2f99421808b86f80ba9efe355948262aa557733678396cc064e27bd39a3cf';
const rigSha256 = '933cba1e226e63096bbbdebbc040368a6cf224188ab0c55466515f19c270ae34';
const v12Sha256 = '2f10555a9d5c2fbf020848aee3ff075180064a334e282732bf6f73d7a6d70b67';
const v12MaskSha256 = '185cc657c5f48b2340a261b8919b230f53c2e2658e0bb860e4609d43497c8fac';
export const facePolish = 'V12_FaceSurfacePolish';
export const comparisonModes = ['A', 'B', 'C', 'D'] as const;

export async function loadReviewModel(version: 'v10' | 'v11' | 'v12' | 'rig', signal: AbortSignal) {
  const url = new URL(`./review-models/${version}.glb`, location.href);
  const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store', redirect: 'error', signal });
  if (!response.ok) throw new Error('私人 GLB 無法讀取。請用擁有者帳號登入後重新開啟。');
  const model = await readCharacter(new File([await response.blob()], `${version}.glb`),
    version === 'rig' ? rigSha256 : version === 'v12' ? v12Sha256 : version === 'v10' ? eikuV10Sha256 : v11Sha256, true);
  if (signal.aborted) {
    model.dispose();
    throw signal.reason;
  }
  return model;
}

export async function loadV12Mask(signal: AbortSignal) {
  const url = new URL('./review-models/v12-mask.png', location.href);
  const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store', redirect: 'error', signal });
  if (!response.ok) throw new Error('私人 V1.2 遮罩無法讀取。');
  const blob = await response.blob();
  const hash = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  const sha = [...new Uint8Array(hash)].map(n => n.toString(16).padStart(2, '0')).join('');
  if (sha !== v12MaskSha256) throw new Error('V1.2 遮罩 SHA-256 不符。');
  const image = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  if (signal.aborted || image.width !== 2048 || image.height !== 2048) {
    image.close();
    throw new Error('V1.2 遮罩載入中止或尺寸不符。');
  }
  const texture = new Texture(image);
  texture.colorSpace = NoColorSpace;
  texture.flipY = false;
  texture.magFilter = texture.minFilter = NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return { texture, dispose() { texture.dispose(); image.close(); } };
}

export function readShapeKey(root: Object3D, name: string) {
  const targets: { weights: number[]; index: number }[] = [];
  root.traverse(object => {
    if (!(object instanceof Mesh)) return;
    const index = object.morphTargetDictionary?.[name];
    const weights = object.morphTargetInfluences;
    if (index !== undefined && weights && object.geometry.morphAttributes.position?.[index]) {
      targets.push({ weights, index });
    }
  });
  if (targets.length !== 1 || targets[0].weights[targets[0].index] !== 1) {
    throw new Error(`缺少預設權重為 1 的 ${name}。`);
  }
  const { weights, index } = targets[0];
  return {
    set(weight: number) { weights[index] = weight; },
    get() { return weights[index]; },
  };
}

export const readBangsKey = (root: Object3D) => readShapeKey(root, 'V11_Bangs_Clearance');
