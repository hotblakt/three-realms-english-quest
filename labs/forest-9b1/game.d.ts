import type { AttackWindow, CombatEvent, Point } from '../../src/forest-v3/domain/contracts';
import type { Encounter } from '../../src/forest-v3/domain/encounter';

export type Effect = Extract<CombatEvent, { type: 'ActionStarted' | 'HitResolved' }> & { until: number; origin: Point };
export type Frame = {
  mode: string;
  stage: number;
  battle?: Pick<Encounter, 'playerPosition' | 'enemyState' | 'projectileState' | 'now'>;
  facing: string;
  warnings: Map<string, AttackWindow>;
  effects: Effect[];
  clock: number;
  delta: number;
};

export function setPresenter(presenter?: (frame: Frame) => void): void;
export function observeRun(): {
  mode: string;
  stage: number;
  elapsed: number;
  action?: 'sword' | 'windBlade' | 'dodge' | 'ultimate';
  player?: Encounter['playerPosition'];
  enemies?: Encounter['enemyState'];
  hud?: Encounter['hud'];
};
