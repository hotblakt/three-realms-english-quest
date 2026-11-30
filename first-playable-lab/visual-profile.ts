export type VisualProfile = {
  highDpr: number;
  antialias: boolean;
  enemyOutline: boolean;
};

const combatHigh: VisualProfile = { highDpr: 1, antialias: false, enemyOutline: false };
const recoveryHigh: VisualProfile = { highDpr: 1.4, antialias: true, enemyOutline: true };

const profiles: Record<string, { label: string; settings: VisualProfile }> = {
  baseline: { label: 'PR #55 High', settings: combatHigh },
  recovery: { label: '畫質恢復', settings: recoveryHigh },
  balanced: { label: '平衡畫質', settings: { ...recoveryHigh, highDpr: 1.2 } },
  resolution: { label: '只恢復解析度', settings: { ...combatHigh, highDpr: 1.4 } },
  msaa: { label: '只恢復抗鋸齒', settings: { ...combatHigh, antialias: true } },
  outline: { label: '只恢復敵人輪廓', settings: { ...combatHigh, enemyOutline: true } },
};

export function visualProfile(params: URLSearchParams, lab: boolean, after: boolean) {
  if (!lab) return { label: after ? 'After' : 'Before', settings: after ? combatHigh : recoveryHigh };
  const id = params.get('visual') ?? '';
  return Object.hasOwn(profiles, id) ? profiles[id] : profiles.recovery;
}
