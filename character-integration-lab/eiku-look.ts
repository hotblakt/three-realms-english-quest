// V1.0 has no separate face, eye or hair masks. These weights use character-local height
// and depth. Keep the front calibration independent of the character's review rotation.
export const eikuRegions = /* glsl */ `
uniform vec3 eikuFront;
varying vec3 vActorPoint;
vec2 eikuRegions() {
  float height = vActorPoint.y;
  float depth = dot(vActorPoint, eikuFront);
  float face = smoothstep(0.75, 0.82, height) * (1.0 - smoothstep(0.88, 0.93, height));
  face *= smoothstep(0.005, 0.115, depth);
  float crown = smoothstep(0.87, 0.96, height);
  return vec2(face, crown);
}
`;

export const eikuLighting = /* glsl */ `
  vec2 region = eikuRegions();
  vec3 faceKey = normalize(mat3(viewMatrix) * eikuFaceKey);
  vec3 surface = normalize(nonPerturbedNormal);
  float faceValue = dot(surface, faceKey);
  float faceEdge = max(0.045, fwidth(faceValue));
  float faceBand = smoothstep(-0.18 - faceEdge, -0.18 + faceEdge, faceValue);
  float line = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
  // Dark texture marks keep their contrast when the face shadow is lifted.
  float faceLift = region.x * smoothstep(0.018, 0.11, line) * 0.87;

  vec3 bodyTone = mix(vec3(0.40, 0.42, 0.59), vec3(1.06, 1.00, 0.94), mainBand);
  bodyTone = mix(bodyTone, vec3(1.16, 1.12, 1.03), lightBand * 0.75);
  vec3 faceTone = mix(vec3(0.80, 0.68, 0.76), vec3(1.10, 1.02, 0.96), faceBand);
  vec3 pigment = diffuseColor.rgb;
  // Reduce broad, bright highlights painted into the upper texture while preserving hair strands.
  float bakedShine = region.y * smoothstep(0.14, 0.56, line);
  pigment *= mix(vec3(1.0), vec3(0.64, 0.71, 0.84), bakedShine);
  vec3 paint = pigment * mix(bodyTone, faceTone, faceLift);
  float crownValue = dot(surface, normalize(key + vec3(0.10, 0.20, 0.10)));
  float crownSheen = smoothstep(0.70, 0.91, crownValue) * region.y;
  paint += vec3(0.037, 0.057, 0.077) * crownSheen * mix(0.33, 1.0, mangaHigh);
  paint += vec3(0.044, 0.070, 0.086) * rim * mainBand *
    (1.0 - region.x) * mix(0.28, 1.0, mangaHigh);
  if (eikuOptimized > 0.5) {
    // Concentrate the softer facial ramp around the portrait plane and leave the outfit's palette intact.
    float faceMidtone = smoothstep(0.065, 0.23, line) * (1.0 - 0.40 * smoothstep(0.45, 0.78, line));
    float cheekBand = smoothstep(-0.34 - faceEdge, -0.34 + faceEdge, faceValue);
    vec3 portraitTone = mix(vec3(0.79, 0.67, 0.75), vec3(1.04, 0.97, 0.97), cheekBand);
    paint = mix(paint, pigment * portraitTone, region.x * faceMidtone * 0.88);
    // Lift mids under the fringe while retaining the darkest hand-painted marks.
    float eyeHeight = smoothstep(0.81, 0.835, vActorPoint.y) *
      (1.0 - smoothstep(0.87, 0.905, vActorPoint.y));
    float eyeMidtones = smoothstep(0.024, 0.086, line) * (1.0 - smoothstep(0.18, 0.42, line));
    paint += pigment * vec3(0.24, 0.18, 0.17) * region.x * eyeHeight * eyeMidtones;
    float upperHair = smoothstep(0.85, 0.94, vActorPoint.y) * (1.0 - region.x);
    float hairGlare = upperHair * smoothstep(0.10, 0.48, line);
    paint *= mix(vec3(1.0), vec3(0.72, 0.79, 0.91), hairGlare);
  }
  outgoingLight = paint + totalEmissiveRadiance;
`;
