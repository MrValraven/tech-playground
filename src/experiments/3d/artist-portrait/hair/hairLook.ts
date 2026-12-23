import type { ScalpCapLook } from '../../../../components/portrait/hair/scalpCapMesh'
import type { HairTones } from '../../../../components/portrait/hair/strandMaterial'

export const PAINTER_HAIR_TONES: HairTones = { root: '#0f0a08', length: '#140d0a', warm: '#2b1a12' }

const PARTING_GLSL = /* glsl */ `
float partingLineAt(vec3 rest) {
  float wander = 0.005 * sin(rest.z * 11.0) + 0.003 * sin(rest.z * 23.0 + 1.3);
  float line = mix(0.02, 0.125, smoothstep(-0.75, 0.05, rest.z)) + wander;
  float away = (rest.x - line) / 0.013;
  return exp(-away * away) * smoothstep(-0.2, 0.1, rest.z) * smoothstep(0.55, 0.7, rest.y);
}
`

export const PAINTER_SCALP_LOOK: ScalpCapLook = { name: 'painter', color: '#0b0604', partingGlsl: PARTING_GLSL }
