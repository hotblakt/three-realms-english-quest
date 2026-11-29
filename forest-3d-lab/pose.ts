export function jointTargets(phase: number, stride: number, attack: number, dash: number) {
  const step = Math.sin(phase)*stride;
  return {
    leftHip: step*.68-dash*.42, rightHip: -step*.68+dash*.24,
    leftKnee: Math.max(0,-step)*.64+dash*.58, rightKnee: Math.max(0,step)*.64+dash*.36,
    leftArm: -step*.36+dash*.35,
    rightArm: step*.36+dash*.47 + (attack>0 ? -.65+Math.sin(attack*Math.PI)*-1.28 : 0),
    sweep: attack>0 ? 1.12-2.12*attack : dash*.25,
    lean: stride*.075+dash*.34, bob: Math.abs(step)*.045-dash*.12,
  };
}
