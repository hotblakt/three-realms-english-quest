// The V1.2 handoff supplies categorical RGB labels in glTF UV0. Sample the original
// top-down atlas as linear data and keep nearest filtering to preserve exact codes.
export const v12Lighting = /* glsl */ `
  vec3 tag = floor(texture2D(eikuRegionAtlas, vMapUv).rgb * 255.0 + 0.5);
  bool isFace = all(equal(tag, vec3(214.0, 95.0, 114.0)));
  bool isEye = all(equal(tag, vec3(255.0, 220.0, 69.0)));
  bool isHair = all(equal(tag, vec3(110.0, 77.0, 161.0)));
  bool isSkin = all(equal(tag, vec3(237.0, 183.0, 126.0)));
  bool isCloth = all(equal(tag, vec3(37.0, 125.0, 184.0)));
  vec3 pigment = diffuseColor.rgb;
  float luma = dot(pigment, vec3(0.2126, 0.7152, 0.0722));
  vec3 natural = pigment * mix(vec3(0.65, 0.62, 0.72), vec3(1.02, 1.00, 0.97), mainBand);
  vec3 paint = natural;
  vec3 keyFace = normalize(mat3(viewMatrix) * eikuFaceKey);
  float faceN = dot(normalize(nonPerturbedNormal), keyFace);
  float faceAA = max(0.065, fwidth(faceN));
  if (isFace || isSkin) {
    float faceBand = smoothstep(-0.11 - faceAA, -0.11 + faceAA, faceN);
    vec3 tone = mix(vec3(0.73, 0.62, 0.67), vec3(1.00, 0.95, 0.91), faceBand);
    paint = mix(natural, pigment * tone, isFace ? 0.82 : 0.46);
  } else if (isEye) {
    // Preserve the uploaded iris paint and keep deep pupils below the midtone lift.
    paint = pigment * mix(vec3(0.91, 0.87, 0.89), vec3(1.11, 1.04, 0.98), smoothstep(0.025, 0.16, luma));
  } else if (isHair) {
    float gloss = smoothstep(0.51 - edge, 0.51 + edge, value) *
      (1.0 - smoothstep(0.84 - edge, 0.84 + edge, value));
    paint = pigment * mix(vec3(0.92, 0.90, 0.98), vec3(0.64, 0.65, 0.74), smoothstep(0.10, 0.41, luma));
    paint += vec3(0.016, 0.023, 0.035) * gloss * mangaHigh;
  } else if (isCloth) {
    paint = pigment * mix(vec3(0.57, 0.58, 0.72), vec3(1.04, 1.01, 1.02), mainBand);
  }
  outgoingLight = paint + totalEmissiveRadiance;
`;
