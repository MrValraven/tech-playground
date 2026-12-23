import { between, mix, smooth } from './shapeTools'

export const JACKET = { hem: 0.66, breakDepth: 0.285, overlap: 0.028, pegReach: 0.135 }

export const bodyHalfWidth = (depth: number) => between(depth, [[0, 0.158], [0.08, 0.176], [0.19, 0.188], [0.28, 0.176], [0.37, 0.158], [0.47, 0.182], [0.57, 0.214], [0.66, 0.24]])
const bodyThickness = (depth: number) => between(depth, [[0, 0.02], [0.08, 0.036], [0.2, 0.048], [0.37, 0.036], [0.52, 0.05], [0.66, 0.062]])

export const shoulderLine = (x: number) => between(Math.abs(x), [[0, -0.03], [0.05, -0.018], [0.085, -0.007], [0.135, 0.002], [0.165, -0.014], [0.21, -0.042]])

const drapes = (x: number, depth: number) => smooth(depth, 0.04, 0.42) * (0.0098 * Math.sin(x * 43 + depth * 3 + 0.6) + 0.0046 * Math.sin(x * 71 - depth * 5 + 2)) + smooth(depth, 0.42, JACKET.hem) * 0.0095 * Math.sin(x * 34 + 1.1)

const bust = (x: number, depth: number) => 0.021 * Math.exp(-(((Math.abs(x) - 0.088) / 0.05) ** 2) - ((depth - 0.205) / 0.062) ** 2)

const pulls = (x: number, depth: number) => {
  const side = Math.sign(x) || 1
  const fade = 1 - smooth(depth, 0.02, 0.36)
  const inward = Math.exp(-(((Math.abs(x) - JACKET.pegReach + depth * 0.36) / (0.013 + depth * 0.06)) ** 2))
  const outward = Math.exp(-(((Math.abs(x) - JACKET.pegReach - depth * 0.1) / (0.01 + depth * 0.05)) ** 2))
  return fade * (0.0115 * inward + 0.007 * outward) * (side > 0 ? 1 : 0.85)
}

function fullness(x: number, y: number) {
  const depth = Math.max(0, -y)
  const edge = Math.min(1, Math.abs(x) / bodyHalfWidth(depth))
  const crest = Math.sqrt(smooth(shoulderLine(x) - y, -0.004, 0.06))
  return { depth, edge, body: bodyThickness(depth) * (1 - edge ** 2.8) ** 0.55 * crest }
}

export const foldShade = (x: number, y: number) => 0.92 + Math.max(-0.3, Math.min(0.42, (bust(x, -y - 0.016) - bust(x, -y + 0.03) + drapes(x, -y) + pulls(x, -y)) * 26))

export function frontSurface(x: number, y: number) {
  const { depth, edge, body } = fullness(x, y)
  return body + (bust(x, depth) + drapes(x, depth) + pulls(x, depth)) * (1 - edge ** 6)
}

export function backSurface(x: number, y: number) {
  const { depth, edge, body } = fullness(x, y)
  return -body * 0.86 + drapes(x + 0.4, depth) * (1 - edge ** 6)
}

export const openingEdge = (depth: number) => mix(-JACKET.overlap, 0.066, Math.max(0, (JACKET.breakDepth - depth) / JACKET.breakDepth) ** 0.92)

export const hemLine = (x: number) => -JACKET.hem + 0.0085 * Math.sin(x * 19 + 1) + 0.004 * Math.sin(x * 37)
