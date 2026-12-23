export const SKIN_PARS = `
uniform float skinAge;
float creaseLine(float gap, float width) { return exp(-gap * gap / (width * width)); }
float creaseDepth(float pixel) {
  float across = vWeave.x;
  float dorsal = vWeave.y;
  float soft = max(pixel * 0.6, 0.00028);
  float single = creaseLine(across, soft + 0.0004) + 0.45 * creaseLine(across - 0.0017, soft) * (1.0 - dorsal);
  float folds = 0.0;
  for (int fold = -2; fold <= 2; fold++) folds += creaseLine(across - float(fold) * 0.0017 - 0.0003 * sin(restSpot.z * 900.0 + float(fold)), soft) * (1.0 - 0.18 * abs(float(fold)));
  return mix(single, folds * (0.45 + 0.4 * skinAge), dorsal) * vWeave.z;
}
float skinHeight(vec3 spot, float pixel) {
  float fine = 1.0 - smoothstep(0.0002, 0.0009, pixel);
  float pores = (softNoise(spot * vec3(1500.0, 1100.0, 1500.0)) - 0.5) * 0.00009 * fine;
  float lines = (softNoise(spot * vec3(500.0, 160.0, 500.0)) - 0.5) * 0.00022 * (0.4 + skinAge) * vWeave.y;
  return pores + lines;
}
vec3 skinRelief(vec3 facing, float pixel) {
  vec3 alongX = dFdx(-vViewPosition);
  vec3 alongY = dFdy(-vViewPosition);
  float height = skinHeight(restSpot, pixel);
  vec2 rise = vec2(skinHeight(restSpot + dFdx(restSpot), pixel), skinHeight(restSpot + dFdy(restSpot), pixel)) - height;
  float crease = creaseDepth(pixel);
  rise -= vec2(dFdx(crease), dFdy(crease)) * 0.00026;
  vec3 slopeX = cross(alongY, facing);
  vec3 slopeY = cross(facing, alongX);
  float area = dot(alongX, slopeX);
  vec3 tilt = sign(area) * (rise.x * slopeX + rise.y * slopeY);
  return normalize(abs(area) * facing - clamp(tilt, -abs(area), abs(area)));
}`

export const SKIN_COLOR = `
if (isFabric(12.0)) {
  float mottle = layeredNoise(restSpot * 55.0);
  float ageSpots = smoothstep(0.7, 0.86, softNoise(restSpot * 170.0 + 3.0)) * skinAge * vWeave.y;
  diffuseColor.rgb *= 1.0 + (mottle - 0.5) * 0.22;
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.72, 0.6, 0.52), ageSpots * 0.3);
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.62, 0.42, 0.36), clamp(creaseDepth(weavePixel), 0.0, 1.0) * 0.55);
}
if (isFabric(13.0)) {
  float free = smoothstep(0.86, 0.91, vWeave.y);
  float moon = 1.0 - smoothstep(0.02, 0.05, length((vWeave.xy - vec2(0.5, 0.06)) * vec2(0.55, 1.0)) - 0.17);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.1 + 0.08, max(free, moon * 0.5));
}`
