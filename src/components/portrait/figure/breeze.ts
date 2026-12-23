export const breezeUniforms = {
  breezeTime: { value: 0 },
  breezeStrength: { value: 0.25 },
}

export const BREEZE_GLSL = /* glsl */ `
uniform float breezeTime;
uniform float breezeStrength;

vec3 breezeAt(vec3 rest, float phase) {
  float gust = 0.55 + 0.45 * sin(breezeTime * 0.43 + rest.x * 0.25 + rest.y * 0.12);
  float along = sin(breezeTime * 1.15 + rest.y * 0.9 + rest.x * 0.6 + phase) * 0.6 + sin(breezeTime * 2.3 + rest.y * 1.7 - rest.z * 0.8 + phase * 1.7) * 0.4;
  float across = sin(breezeTime * 0.95 + rest.y * 1.1 + rest.z * 0.9 + phase * 1.3) * 0.65 + sin(breezeTime * 1.9 - rest.x * 1.3 + phase * 0.8) * 0.35;
  return breezeStrength * gust * vec3(0.55 + 0.45 * across, 0.08 * along, 0.35 * along - 0.25);
}
`
