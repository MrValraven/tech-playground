import { PETALS_PER_ROW, TEXELS_PER_PETAL } from './petalTable'

export const BLOOM_GLSL = `
uniform highp sampler2D bloomTable;

mat4 bloomMatrix(int bloom) {
  vec4 rowX = texelFetch(bloomTable, ivec2(0, bloom), 0);
  vec4 rowY = texelFetch(bloomTable, ivec2(1, bloom), 0);
  vec4 rowZ = texelFetch(bloomTable, ivec2(2, bloom), 0);
  return mat4(
    rowX.x, rowY.x, rowZ.x, 0.0,
    rowX.y, rowY.y, rowZ.y, 0.0,
    rowX.z, rowY.z, rowZ.z, 0.0,
    rowX.w, rowY.w, rowZ.w, 1.0
  );
}
`

export const PETAL_GLSL = `
uniform highp sampler2D petalTable;

struct Petal {
  vec4 timing;
  vec4 lean;
  vec4 place;
  vec4 gather;
  vec4 outline;
  vec4 tip;
  vec4 ripple;
  float skew;
  float seed;
  float unfurl;
  vec4 standX;
  vec4 standY;
  vec4 standZ;
};

vec4 petalTexel(int petal, int slot) {
  ivec2 cell = ivec2((petal % ${PETALS_PER_ROW}) * ${TEXELS_PER_PETAL} + slot, petal / ${PETALS_PER_ROW});
  return texelFetch(petalTable, cell, 0);
}

Petal readPetal(int index, vec4 bloomMood) {
  Petal petal;
  petal.timing = petalTexel(index, 0);
  vec4 misc = petalTexel(index, 15);
  petal.skew = misc.x;
  petal.seed = misc.y;
  float share = clamp((bloomMood.x - petal.timing.y) / max(petal.timing.z, 0.001), 0.0, 1.0);
  petal.unfurl = share * share * share * (share * (share * 6.0 - 15.0) + 10.0);
  petal.lean = mix(petalTexel(index, 1), petalTexel(index, 4), petal.unfurl);
  petal.place = mix(petalTexel(index, 2), petalTexel(index, 5), petal.unfurl);
  petal.gather = mix(petalTexel(index, 3), petalTexel(index, 6), petal.unfurl);
  petal.outline = petalTexel(index, 7);
  petal.tip = petalTexel(index, 8);
  petal.ripple = petalTexel(index, 9);
  petal.standX = petalTexel(index, 16);
  petal.standY = petalTexel(index, 17);
  petal.standZ = petalTexel(index, 18);
  petal.lean.x += bloomMood.y * 0.09 * sin(petal.seed * 9.0 + bloomMood.y * 7.0);
  petal.lean.y += bloomMood.y * 0.14 * sin(petal.seed * 5.0 + bloomMood.y * 9.0);
  return petal;
}

vec3 petalStand(Petal petal, vec3 point) {
  vec4 local = vec4(point, 1.0);
  return vec3(dot(petal.standX, local), dot(petal.standY, local), dot(petal.standZ, local));
}

vec3 petalPoint(Petal petal, vec2 uv) {
  float u = uv.x;
  float v = uv.y;
  float size = petal.place.w;
  float len = petal.outline.x * size;
  float halfWidth = petal.outline.y * size;
  float claw = petal.outline.z;
  float widest = petal.outline.w;
  float beyond = max(v - widest, 0.0) / max(1.0 - widest, 0.01) * petal.tip.z;
  float profile = v < widest
    ? mix(claw, 1.0, pow(sin(clamp(v / widest, 0.0, 1.0) * 1.5708), 1.25))
    : pow(max(1.0 - beyond * beyond, 0.0004), mix(0.5, 1.35, petal.tip.w));
  float across = abs(u);
  float reach = v * (1.0 - (petal.tip.x * pow(across, 2.4) + petal.tip.y * exp(-u * u * 7.0)) * v * v);

  vec2 spine = vec2(0.0);
  float stepLength = reach / 8.0;
  for (int i = 0; i < 8; i++) {
    float along = (float(i) + 0.5) * stepLength;
    float angle = petal.lean.x + petal.lean.y * along + petal.lean.z * along * along * along * along;
    spine += vec2(sin(angle), cos(angle));
  }
  spine *= stepLength * len;
  float tilt = petal.lean.x + petal.lean.y * reach + petal.lean.z * pow(reach, 4.0);
  float radius = petal.place.y + spine.x;
  float height = petal.place.z + spine.y;

  float width = max(profile * halfWidth, 0.0005);
  float wrap = petal.gather.x;
  float curvature = mix(petal.lean.w / max(halfWidth, 0.001), 1.0 / max(radius, 0.035), wrap);
  float roll = petal.place.x * smoothstep(0.12, 0.85, reach);
  vec2 section = vec2(0.0);
  float stride = u * width / 6.0;
  for (int i = 0; i < 6; i++) {
    float arc = (float(i) + 0.5) * stride;
    float share = abs(arc) / width;
    float angle = curvature * arc - roll * share * share * share * sign(arc);
    section += vec2(cos(angle), sin(angle)) * stride;
  }

  vec2 inward = normalize(mix(vec2(-cos(tilt), sin(tilt)), vec2(-1.0, 0.0), wrap));
  float edge = smoothstep(0.2, 1.05, length(vec2(u * 0.95, v * v * 0.9)));
  float around = atan(u, v - 0.3);
  float wave = sin(around * petal.ripple.y + petal.seed * 6.0)
    + 0.4 * sin(around * petal.ripple.y * 1.87 + petal.seed * 11.0);
  float lift = wave * petal.ripple.x * petal.gather.w * size * edge * edge * smoothstep(0.0, 0.55, profile);
  lift += petal.ripple.z * petal.gather.w * size * min(profile * 1.6, 1.0) * sin(u * 1.9 + petal.seed * 13.0) * sin(v * 3.3 + petal.seed * 7.0) * v;
  lift -= petal.ripple.w * width * exp(-u * u * 14.0) * smoothstep(0.0, 0.3, v);
  lift -= petal.gather.y * u * width * smoothstep(0.0, 0.35, v);
  float twist = petal.gather.z * reach;
  float sideways = section.x * cos(twist) - section.y * sin(twist);
  float outOfPlane = section.x * sin(twist) + section.y * cos(twist) + lift;

  float azimuth = petal.timing.x + petal.skew * reach;
  vec3 radial = vec3(cos(azimuth), 0.0, sin(azimuth));
  vec3 tangent = vec3(-sin(azimuth), 0.0, cos(azimuth));
  vec2 upright = vec2(radius, height) + inward * outOfPlane;
  return petalStand(petal, radial * upright.x + vec3(0.0, upright.y, 0.0) + tangent * sideways);
}

void petalSurface(Petal petal, vec2 uv, out vec3 surface, out vec3 normal) {
  float acrossStep = uv.x > 0.0 ? -0.02 : 0.02;
  float alongStep = uv.y > 0.5 ? -0.015 : 0.015;
  surface = petalPoint(petal, uv);
  vec3 acrossSlope = (petalPoint(petal, uv + vec2(acrossStep, 0.0)) - surface) * sign(acrossStep);
  vec3 alongSlope = (petalPoint(petal, uv + vec2(0.0, alongStep)) - surface) * sign(alongStep);
  normal = normalize(cross(acrossSlope, alongSlope) + vec3(0.0, 1e-9, 0.0));
}
`
