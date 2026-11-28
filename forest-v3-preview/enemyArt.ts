import manifest from './assets/enemy-v001.json' with { type: 'json' };
import type { Point } from '../src/forest-v3/domain/contracts.ts';

export type EnemyKind = 'bamboo-sprout' | 'wind-seed' | 'mosswood-guardian';
export type EnemyDirection = 'north' | 'south' | 'east' | 'west';

export const enemyTexture = 'forest-v3-enemy-v001';
export const enemyManifest = manifest;
export const bodyRatios: Record<EnemyKind, number> = {
  'bamboo-sprout': .36, 'wind-seed': .31, 'mosswood-guardian': 1.25,
};
export const enemyNames: Record<EnemyKind, string> = {
  'bamboo-sprout': '竹芽', 'wind-seed': '風籽', 'mosswood-guardian': '苔木守衛',
};
export type EnemyFrame = keyof typeof manifest.frames;

export function enemyDirection(delta: Point, fallback: EnemyDirection): EnemyDirection {
  if (Math.hypot(delta.x, delta.y) < .12) return fallback;
  if (Math.abs(delta.x) > Math.abs(delta.y)) return delta.x > 0 ? 'east' : 'west';
  return delta.y > 0 ? 'south' : 'north';
}

export function runtimeEnemyFrame(kind: EnemyKind, direction: EnemyDirection) {
  const name = `${kind}-${direction}`;
  const rejected = manifest.rejected[name as keyof typeof manifest.rejected];
  const frame = (rejected?.runtimeFrame ?? name) as EnemyFrame;
  return { frame, flipX: rejected?.flipX ?? false, layout: manifest.frames[frame] };
}
