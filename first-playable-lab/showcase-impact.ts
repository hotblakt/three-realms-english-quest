const idleImpact = Object.freeze({
  hold: false,
  recoil: 0,
  shakeX: 0,
  shakeY: 0,
  flash: 0,
});

/** Sample one contact's visual response without modifying the encounter or its clock. */
export function showcaseImpact(ageMs: number, hpDelta: number, result: string, reducedMotion: boolean) {
  if (!Number.isFinite(ageMs) || ageMs < 0) return idleImpact;

  // A blocked hit gets a visible spark, without implying damage or staggering the target.
  if (result === 'shell' && hpDelta === 0) {
    return { ...idleImpact, flash: .56 * Math.max(0, 1 - ageMs / 95) };
  }
  if (result !== 'hit' || !Number.isFinite(hpDelta) || hpDelta >= 0) return idleImpact;

  const heavy = hpDelta < -1;
  const duration = heavy ? 176 : 130;
  if (ageMs >= duration) return idleImpact;

  const decay = (1 - ageMs / duration) ** 2;
  const flash = (heavy ? 1 : .78) * decay;
  if (reducedMotion) return { ...idleImpact, flash };

  // Fixed amplitude and phase: the same event age always produces the same pose.
  const phase = ageMs * .16;
  const amplitude = (heavy ? .024 : .014) * decay;
  return {
    hold: ageMs < (heavy ? 48 : 32),
    recoil: (heavy ? .26 : .18) * decay,
    shakeX: Math.cos(phase) * amplitude,
    shakeY: Math.sin(phase) * amplitude * .5,
    flash,
  };
}
