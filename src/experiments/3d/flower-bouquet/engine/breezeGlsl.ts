export const BREEZE_LOOP_SECONDS = 12

export const BREEZE_GLSL = `
uniform float breezePhase;
uniform float breezeStrength;

vec3 breezeOffset(vec3 restPoint) {
  float height = max(restPoint.y - 1.45, 0.0);
  float reach = height * height * 0.05 * breezeStrength;
  float slowSway = sin(breezePhase + restPoint.x * 0.7);
  float crossSway = sin(breezePhase * 2.0 + restPoint.z * 1.1 + 1.3);
  float shimmer = sin(breezePhase * 5.0 + restPoint.x * 3.1 + restPoint.z * 2.3) * 0.16;
  return vec3(
    (slowSway * 0.55 + shimmer) * reach,
    -abs(slowSway) * reach * 0.06,
    (crossSway * 0.36 + shimmer) * reach
  );
}
`
