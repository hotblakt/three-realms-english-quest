// V1.1 review uses spatial and albedo weights. These are separate from the
// artist-authored UV masks requested for the next model.
export const animeLighting = /* glsl */ `
  if (eikuStudio > 0.5) {
    float y = vActorPoint.y;
    float depth = dot(vActorPoint, eikuFront);
    float side = dot(vActorPoint, vec3(eikuFront.z, 0.0, -eikuFront.x));
    float front = smoothstep(0.036, 0.106, depth);
    float warmth = smoothstep(0.008, 0.092, diffuseColor.r - diffuseColor.b);
    float skin = front * warmth * smoothstep(0.755, 0.805, y) *
      (1.0 - smoothstep(0.875, 0.91, y));
    float hair = smoothstep(0.824, 0.911, y) * (1.0 - skin);
    float cloth = smoothstep(0.023, 0.165, diffuseColor.b - diffuseColor.r) * (1.0 - hair);

    // A stable local-space cheek transition preserves the face drawing as the camera changes.
    float cheek = 0.72 * faceValue + 0.28 * (1.0 - abs(side) * 8.0);
    float cheekAA = max(0.035, fwidth(cheek));
    float cheekLit = smoothstep(-0.08 - cheekAA, -0.08 + cheekAA, cheek);
    vec3 skinRamp = mix(vec3(0.77, 0.61, 0.72), vec3(1.09, 1.00, 0.93), cheekLit);
    float eyes = front * smoothstep(0.811, 0.839, y) * (1.0 - smoothstep(0.864, 0.893, y));
    float ink = smoothstep(0.024, 0.12, line);
    vec3 facePaint = diffuseColor.rgb * skinRamp;
    facePaint += diffuseColor.rgb * vec3(0.18, 0.12, 0.085) * eyes * ink * (1.0 - line);

    // Suppress broad baked glare, then add a narrower cool accent keyed to the scene light.
    float glare = smoothstep(0.055, 0.36, line);
    vec3 hairPaint = diffuseColor.rgb * mix(vec3(0.76, 0.80, 1.01), vec3(0.50, 0.56, 0.73), glare);
    float sheen = smoothstep(0.54, 0.71, crownValue) * (1.0 - smoothstep(0.82, 0.96, crownValue));
    hairPaint += vec3(0.026, 0.041, 0.065) * sheen * (0.38 + 0.62 * mangaHigh);
    vec3 clothRamp = mix(vec3(0.47, 0.48, 0.68), vec3(1.00, 0.98, 1.07), mainBand);
    vec3 graded = mix(paint, diffuseColor.rgb * clothRamp, cloth * 0.42);
    graded = mix(graded, hairPaint, hair * 0.88);
    paint = mix(graded, facePaint, skin * mix(0.72, 0.95, ink));
  }
`;
