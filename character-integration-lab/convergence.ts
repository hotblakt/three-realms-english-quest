import { Mesh, type Object3D } from 'three';
import { readCharacter } from './asset';

export const eikuV10Sha256 = '945ae41a1564456c81c8cd6af83547e7691de2840e1721ac9077f2f6603703b6';
const v11Sha256 = '63f2f99421808b86f80ba9efe355948262aa557733678396cc064e27bd39a3cf';
const bangsKey = 'V11_Bangs_Clearance';
export const comparisonModes = ['A', 'B', 'C', 'D'] as const;

export async function loadReviewModel(version: 'v10' | 'v11', signal: AbortSignal) {
  const url = new URL(`./review-models/${version}.glb`, location.href);
  const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store', redirect: 'error', signal });
  if (!response.ok) throw new Error('私人 GLB 無法讀取。請用擁有者帳號登入後重新開啟。');
  const model = await readCharacter(new File([await response.blob()], `${version}.glb`),
    version === 'v10' ? eikuV10Sha256 : v11Sha256, true);
  if (signal.aborted) {
    model.dispose();
    throw signal.reason;
  }
  return model;
}

export function readBangsKey(root: Object3D) {
  const targets: { weights: number[]; index: number }[] = [];
  root.traverse(object => {
    if (!(object instanceof Mesh)) return;
    const index = object.morphTargetDictionary?.[bangsKey];
    const weights = object.morphTargetInfluences;
    if (index !== undefined && weights && object.geometry.morphAttributes.position?.[index]) {
      targets.push({ weights, index });
    }
  });
  if (targets.length !== 1 || targets[0].weights[targets[0].index] !== 1) {
    throw new Error('V1.1 缺少預設權重為 1 的 V11_Bangs_Clearance。');
  }
  const { weights, index } = targets[0];
  return {
    set(weight: number) { weights[index] = weight; },
    get() { return weights[index]; },
  };
}
