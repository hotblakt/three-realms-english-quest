import { jointTargets } from '../../forest-3d-lab/pose.ts';
import { swordStages } from '../../src/forest-v3/domain/combatV2.ts';
import { tuning } from '../../src/forest-v3/domain/tuning.ts';

export type Motion = 'movement' | 'slash' | 'dash';
export type Variant = 'baseline' | 'candidate';
const strike = swordStages[0];
export const timings = {
  anticipation: strike.windup,
  activeEnd: strike.windup + strike.active,
  recoveryEnd: strike.windup + strike.active + strike.recovery,
  dashEnd: tuning.dodgeDuration,
} as const;
export const duration = { movement: 900, slash: 300, dash: 280 } as const;
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const ease = (n: number) => { const x = clamp(n); return x * x * (3 - 2 * x); };
// A common stand-in for simulation-owned root travel; symmetric acceleration,
// constant speed, then braking. Both variants receive the same trajectory.
export function movementDistance(ms: number) {
  const t = Math.max(0, Math.min(840,ms));
  if (t <= 130) return t*t/260;
  if (t <= 640) return t-65;
  return 575 + (t-640) - (t-640)**2/400;
}
const blend = (a: number, b: number, v: number) => a + (b-a)*v;

/**
 * Renderer-neutral presentation sample. Joint angles are additive to the
 * bind pose. Gameplay remains responsible for position, hit and movement.
 */
export function samplePose(motion: Motion, ms: number, variant: Variant) {
  const t = Math.max(0, ms);
  const active = motion === 'slash' && t >= timings.anticipation && t < timings.activeEnd;
  const dash = motion === 'dash' && t < timings.dashEnd;
  const envelope = ease(t/130) * (1-ease((t-640)/200));
  const speed = clamp(t/130) * (1-clamp((t-640)/200));
  const stride = motion === 'movement' ? (variant === 'baseline' ? speed : envelope) : 0;
  const gait = movementDistance(t)*.012;
  const progress = motion !== 'slash' ? 0 : t < timings.anticipation ? .04 + .24*t/strike.windup :
    active ? .30+.55*(t-timings.anticipation)/strike.active : t < timings.recoveryEnd ? .88 : 0;
  const joints = jointTargets(gait,stride,progress,dash ? .95 : 0);
  let torsoYaw = 0;
  let pelvisYaw = 0;

  if (variant === 'candidate') {
    if (motion === 'movement') {
      torsoYaw = Math.sin(gait)*.15*stride;
      pelvisYaw = -torsoYaw*.65;
      joints.bob *= .52;
    }
    if (motion === 'slash') {
      const load = ease(t/strike.windup);
      const cut = ease((t-strike.windup)/strike.active);
      const settle = ease((t-timings.activeEnd)/strike.recovery);
      torsoYaw = ( .30*load-.73*cut )*(1-settle);
      pelvisYaw = torsoYaw*.38;
      joints.sweep = (.65*load-1.46*cut)*(1-settle);
      joints.rightArm = (-.84*load-.63*Math.sin(cut*Math.PI)-.54*cut)*(1-settle);
      joints.leftArm = (.28*load-.17*cut)*(1-settle);
      joints.lean = (.10*load+.19*cut)*(1-settle);
      joints.leftHip = (-.18*load-.14*cut)*(1-settle);
      joints.rightHip = (.15*load+.12*cut)*(1-settle);
      joints.leftKnee = (.30*load+.12*cut)*(1-settle);
      joints.rightKnee = (.22*load+.09*cut)*(1-settle);
      joints.bob = (-.09*load-.025*cut)*(1-settle);
    }
    if (motion === 'dash') {
      const load = ease(t/26), release = ease((t-26)/44), settle = ease((t-102)/86);
      const weight = load*(1-settle);
      Object.assign(joints, {
        lean: blend(.29,.57,release)*weight, bob: blend(-.14,-.06,release)*weight,
        leftHip: blend(-.28,-.62,release)*weight, rightHip: blend(.24,.41,release)*weight,
        leftKnee: blend(.68,.27,release)*weight, rightKnee: blend(.46,.70,release)*weight,
        leftArm: -.22*weight, rightArm: -.38*weight, sweep: .18*weight,
      });
    }
  }
  return { joints, torsoYaw, pelvisYaw, active, dash };
}
export type AnimationSample = ReturnType<typeof samplePose>;
