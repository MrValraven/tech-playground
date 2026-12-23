import { ClampToEdgeWrapping, DataTexture, DataUtils, HalfFloatType, LinearFilter, MathUtils, RedFormat } from 'three'

const CURVE_STEPS = 2048
const MIDDLE_LIGHT = 0.6
const CONTRAST = 1.06
const LINEAR_START = 0.2
const LINEAR_LENGTH = 0.34
const TOE = 1.22
const LINEAR_SPAN = ((1 - LINEAR_START) * LINEAR_LENGTH) / CONTRAST
const SHOULDER_START = LINEAR_START + LINEAR_SPAN
const SHOULDER_LEVEL = LINEAR_START + CONTRAST * LINEAR_SPAN
const SHOULDER_BEND = CONTRAST / (1 - SHOULDER_LEVEL)

function developedLight(light: number) {
  if (light >= SHOULDER_START) return 1 - (1 - SHOULDER_LEVEL) * Math.exp(-SHOULDER_BEND * (light - SHOULDER_START))
  const toeShare = 1 - MathUtils.smoothstep(light, 0, LINEAR_START)
  const toe = LINEAR_START * (light / LINEAR_START) ** TOE
  return toe * toeShare + (LINEAR_START + CONTRAST * (light - LINEAR_START)) * (1 - toeShare)
}

export function createFilmCurve() {
  const levels = new Uint16Array(CURVE_STEPS)
  for (let step = 0; step < CURVE_STEPS; step++) {
    const share = step / CURVE_STEPS
    levels[step] = DataUtils.toHalfFloat(developedLight((share * MIDDLE_LIGHT) / (1 - share)))
  }
  const curve = new DataTexture(levels, CURVE_STEPS, 1, RedFormat, HalfFloatType)
  curve.minFilter = LinearFilter
  curve.magFilter = LinearFilter
  curve.wrapS = ClampToEdgeWrapping
  curve.needsUpdate = true
  return curve
}

export const filmCurveShader = `
  uniform sampler2D filmCurve;

  float developedChannel(float share) {
    return texture(filmCurve, vec2(share, 0.5)).r;
  }

  vec3 developedLight(vec3 light) {
    vec3 share = light / (light + ${MIDDLE_LIGHT.toFixed(1)}) + ${(0.5 / CURVE_STEPS).toFixed(8)};
    return vec3(developedChannel(share.r), developedChannel(share.g), developedChannel(share.b));
  }`
