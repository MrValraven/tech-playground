import { ambience } from '../ambience'

interface Wave {
  headingX: number
  headingZ: number
  length: number
  height: number
}

const GRAVITY = 9.8
const PACE = 0.62

const waves = (
  [
    { headingX: 0.92, headingZ: 0.39, length: 8.4, height: 0.05 },
    { headingX: -0.4, headingZ: 0.92, length: 4.3, height: 0.028 },
    { headingX: -0.95, headingZ: -0.3, length: 3.1, height: 0.019 },
    { headingX: 0.7, headingZ: -0.71, length: 2.2, height: 0.013 },
    { headingX: 0.2, headingZ: 0.98, length: 1.5, height: 0.008 },
  ] satisfies Wave[]
).map(({ headingX, headingZ, length, height }) => {
  const stretch = (Math.PI * 2) / length
  return { alongX: headingX * stretch, alongZ: headingZ * stretch, height, pace: Math.sqrt(GRAVITY * stretch) * PACE }
})

export const chopOf = (breeze: number) => 0.55 + breeze * 1.05

export function waveHeight(x: number, z: number) {
  const elapsed = ambience.elapsed.value
  let height = 0
  for (const wave of waves) {
    height += Math.sin(x * wave.alongX + z * wave.alongZ + elapsed * wave.pace) * wave.height
  }
  return height * chopOf(ambience.breeze.value)
}

const decimal = (value: number) => value.toFixed(5)

const waveTerms = waves
  .map(
    ({ alongX, alongZ, height, pace }) => `
      phase = place.x * ${decimal(alongX)} + place.y * ${decimal(alongZ)} + elapsed * ${decimal(pace)};
      field += vec3(sin(phase), cos(phase) * ${decimal(alongX)}, cos(phase) * ${decimal(alongZ)}) * ${decimal(height)};`
  )
  .join('')

export const waveFieldShader = `
  uniform float elapsed;
  uniform float breeze;
  vec3 waveField(vec2 place) {
    float phase;
    vec3 field = vec3(0.0);
    ${waveTerms}
    return field * (0.55 + breeze * 1.05);
  }`
