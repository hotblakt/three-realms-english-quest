import type { AttackWindow, CombatEvent, Point } from '../../src/forest-v3/domain/contracts';
import type { Encounter } from '../../src/forest-v3/domain/encounter';

export type Effect = Extract<CombatEvent, { type: 'ActionStarted' | 'HitResolved' }> & { until: number; origin: Point };
export type AdventureView = {
  xp: number; level: number; guardian: boolean; creek: boolean;
  position?: Point; find: Point; rewardAt?: number; persistent: boolean;
};
export type Frame = {
  mode: string;
  stage: number;
  battle?: Pick<Encounter, 'playerPosition' | 'enemyState' | 'projectileState' | 'now'>;
  adventure?: AdventureView;
  facing: string;
  facingVector: Point;
  warnings: Map<string, AttackWindow>;
  effects: Effect[];
  clock: number;
  delta: number;
};

export function configureAdventure(persistent?: boolean): void;
export function configureCombatFeel(enabled: boolean, measure?: boolean): void;
export function configureShowcaseAudio(enabled: boolean): void;
export function setPresenter(presenter?: (frame: Frame) => void): void;
export function observeRun(): {
  mode: string;
  stage: number;
  elapsed: number;
  adventure?: AdventureView;
  simulationMs?: number;
  showcaseAudio?: { release: number; contact: number };
  inputToAction: { action: string; ms: number }[];
  action?: 'sword' | 'windBlade' | 'dodge' | 'ultimate';
  player?: Encounter['playerPosition'];
  enemies?: Encounter['enemyState'];
  hud?: Encounter['hud'];
};
