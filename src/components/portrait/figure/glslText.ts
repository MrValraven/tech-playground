import { Color, Texture, Vector3, Vector4 } from 'three'

export function glslDecimal(value: number, digits = 5) {
  return value.toFixed(digits)
}

type UniformValue = number | Color | Vector3 | Vector4 | Texture

export type UniformSet = Record<string, { value: UniformValue }>

function glslTypeOf(value: UniformValue) {
  if (typeof value === 'number') return 'float'
  if (value instanceof Texture) return 'sampler2D'
  return value instanceof Vector4 ? 'vec4' : 'vec3'
}

export function declareUniforms(uniforms: UniformSet) {
  return Object.entries(uniforms)
    .map(([name, { value }]) => `uniform ${glslTypeOf(value)} ${name};\n`)
    .join('')
}
