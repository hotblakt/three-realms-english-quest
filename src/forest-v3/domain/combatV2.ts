import { enemies, encounters } from './tuning.ts';

export const swordStages = [
  { windup: 45, active: 80, recovery: 110, damage: 1, range: 55, degrees: 106 },
  { windup: 55, active: 85, recovery: 115, damage: 1, range: 57, degrees: 118 },
  { windup: 85, active: 100, recovery: 160, damage: 2, range: 62, degrees: 126 },
] as const;

export const comboBufferMs = 220;
export const comboContinuationMs = 420;
export const perfectDodgeMs = 85;
export const ultimate = { charge: 4, windup: 145, active: 105, recovery: 200, damage: 3, range: 88, degrees: 150 } as const;

export const combatV2Enemies = {
  ...enemies,
  'bamboo-sprout': { ...enemies['bamboo-sprout'], health: 4,
    attacks: [{ ...enemies['bamboo-sprout'].attacks[0], warning: 610, recovery: 900 }] },
  'wind-seed': { ...enemies['wind-seed'], health: 4 },
  'mosswood-guardian': { ...enemies['mosswood-guardian'], speed: 0 },
};

export const combatV2Encounters = {
  ...encounters,
  'lantern-sprout': { ...encounters['lantern-sprout'], firstWarning: 850 },
};

export function guardianWarning(stage: number, normal: number) {
  return stage === 2 ? Math.max(620, normal - 150) : normal;
}
