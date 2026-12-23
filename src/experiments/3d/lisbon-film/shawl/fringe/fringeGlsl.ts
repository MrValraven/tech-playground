import { CHAINS_PER_SIDE } from './fringeTexture'

export const FRINGE_DECLARATIONS = `
attribute vec4 thread;
uniform highp sampler2D fringeSpots;
uniform float strandWidth;
uniform float pixelAngle;
varying float threadDepth;
varying float threadTone;
varying float threadSide;

vec4 splineShares(float share) {
  float square = share * share;
  float cube = square * share;
  return vec4(-cube + 2.0 * square - share, 3.0 * cube - 5.0 * square + 2.0, -3.0 * cube + 4.0 * square + share, cube - square) * 0.5;
}

vec3 chainSpot(int row) {
  float cell = min(floor(thread.y), ${(CHAINS_PER_SIDE - 4).toFixed(1)});
  vec4 shares = splineShares(thread.y - cell);
  int column = int(thread.x) * ${CHAINS_PER_SIDE} + int(cell);
  return texelFetch(fringeSpots, ivec2(column, row), 0).xyz * shares.x
    + texelFetch(fringeSpots, ivec2(column + 1, row), 0).xyz * shares.y
    + texelFetch(fringeSpots, ivec2(column + 2, row), 0).xyz * shares.z
    + texelFetch(fringeSpots, ivec2(column + 3, row), 0).xyz * shares.w;
}

vec3 fringeAlong;
vec3 fringeSpot() {
  vec3 first = chainSpot(0);
  vec3 second = chainSpot(1);
  vec3 third = chainSpot(2);
  vec3 fourth = chainSpot(3);
  float place = thread.z * 3.0;
  float link = clamp(floor(place), 0.0, 2.0);
  vec4 shares = splineShares(place - link);
  vec3 before = link < 0.5 ? first * 2.0 - second : link < 1.5 ? first : second;
  vec3 from = link < 0.5 ? first : link < 1.5 ? second : third;
  vec3 to = link < 0.5 ? second : link < 1.5 ? third : fourth;
  vec3 after = link < 0.5 ? third : link < 1.5 ? fourth : fourth * 2.0 - third;
  fringeAlong = normalize(mix(to - from, mix(to - before, after - from, place - link), 0.5) + vec3(0.0, -0.00001, 0.0));
  return before * shares.x + from * shares.y + to * shares.z + after * shares.w;
}

vec3 fringeNormal;
vec3 strandSpot() {
  vec3 spot = fringeSpot();
  bool isFlatView = projectionMatrix[3][3] > 0.5;
  vec3 towardEye = isFlatView ? vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]) : normalize(cameraPosition - (modelMatrix * vec4(spot, 1.0)).xyz);
  float eyeDistance = isFlatView ? 0.0 : distance(cameraPosition, (modelMatrix * vec4(spot, 1.0)).xyz);
  threadDepth = thread.z;
  threadTone = fract(thread.w);
  if (thread.w > 1.5) {
    threadSide = 0.0;
    fringeNormal = normalize(position);
    float size = max(strandWidth * 3.0, eyeDistance * pixelAngle);
    return spot + position * size + fringeAlong * dot(position, fringeAlong) * size * 0.7;
  }
  threadSide = position.x;
  vec3 aside = normalize(cross(fringeAlong, towardEye) + vec3(0.00001, 0.0, 0.0));
  float taper = 1.0 - smoothstep(0.9, 1.05, thread.z) * 0.6;
  float halfWidth = max(strandWidth * taper, eyeDistance * pixelAngle * 0.5);
  fringeNormal = normalize(cross(aside, fringeAlong) * 0.75 + aside * position.x * 0.8);
  if (dot(fringeNormal, towardEye) < 0.0) fringeNormal = normalize(-cross(aside, fringeAlong) * 0.75 + aside * position.x * 0.8);
  return spot + aside * position.x * halfWidth;
}`
