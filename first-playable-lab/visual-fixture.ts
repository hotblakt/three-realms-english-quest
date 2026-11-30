import type { Frame } from '../labs/forest-9b1/game.js';

type Enemy = NonNullable<Frame['battle']>['enemyState'][number];

export function visualFixture(name: string | null): Frame | undefined {
  if (name !== 'duel' && name !== 'guardian') return;
  const enemies: Enemy[] = name === 'duel'
    ? [
      { id: 'bamboo-sprout:0', position: { x: 260, y: 172 }, health: 3, phase: 'idle', stage: 1 },
      { id: 'wind-seed:0', position: { x: 325, y: 114 }, health: 2, phase: 'idle', stage: 1 },
    ]
    : [{ id: 'mosswood-guardian:0', position: { x: 272, y: 163 }, health: 8, phase: 'idle', stage: 1 }];
  return {
    mode: 'fight',
    stage: name === 'duel' ? 1 : 2,
    battle: { now: 0, playerPosition: { x: 186, y: 183 }, enemyState: enemies, projectileState: [] },
    facing: 'south',
    facingVector: { x: 0, y: 1 },
    warnings: new Map(),
    effects: [],
    clock: 0,
    delta: 0,
  };
}
