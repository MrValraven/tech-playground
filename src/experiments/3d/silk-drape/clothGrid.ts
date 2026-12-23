export const CLOTH_POINTS = 113
export const CLOTH_SIZE = 3.9
export const CLOTH_SPACING = CLOTH_SIZE / (CLOTH_POINTS - 1)
export const CLOTH_THICKNESS = 0.02
export const PADDED_POINTS = CLOTH_POINTS + 2
export const PADDED_LENGTH = PADDED_POINTS * PADDED_POINTS * 4

const SOFTENING = 0.5
const SHAPE_RECOVERY = -0.42
const softened = new Float32Array(CLOTH_POINTS * CLOTH_POINTS * 3)
const crossed = new Float32Array(CLOTH_POINTS * CLOTH_POINTS * 3)

function softenAlong(
  source: Float32Array,
  target: Float32Array,
  step: number,
  isAcrossRow: boolean,
  strength: number,
) {
  const last = CLOTH_POINTS - 1
  for (let row = 0; row < CLOTH_POINTS; row++) {
    for (let column = 0; column < CLOTH_POINTS; column++) {
      const offset = (row * CLOTH_POINTS + column) * 3
      const place = isAcrossRow ? column : row
      const isEnd = place === 0 || place === last
      for (let index = offset; index < offset + 3; index++) {
        target[index] = isEnd
          ? source[index]
          : source[index] * (1 - strength) + (source[index - step] + source[index + step]) * 0.5 * strength
      }
    }
  }
}

export function softenGrid(positions: Float32Array) {
  softened.set(positions)
  for (const strength of [SOFTENING, SHAPE_RECOVERY]) {
    softenAlong(softened, crossed, 3, true, strength)
    softenAlong(crossed, softened, CLOTH_POINTS * 3, false, strength)
  }
  return softened
}

export function writePaddedGrid(positions: Float32Array, padded: Float32Array) {
  for (let row = 0; row < CLOTH_POINTS; row++) {
    for (let column = 0; column < CLOTH_POINTS; column++) {
      const source = (row * CLOTH_POINTS + column) * 3
      const target = ((row + 1) * PADDED_POINTS + column + 1) * 4
      padded[target] = positions[source]
      padded[target + 1] = positions[source + 1]
      padded[target + 2] = positions[source + 2]
      padded[target + 3] = 1
    }
  }
  const last = PADDED_POINTS - 1
  for (let line = 1; line < last; line++) {
    extrapolate(padded, line * PADDED_POINTS, 1)
    extrapolate(padded, line * PADDED_POINTS + last, -1)
  }
  for (let column = 0; column < PADDED_POINTS; column++) {
    extrapolate(padded, column, PADDED_POINTS)
    extrapolate(padded, last * PADDED_POINTS + column, -PADDED_POINTS)
  }
}

function extrapolate(padded: Float32Array, index: number, inwardStep: number) {
  const target = index * 4
  const edge = (index + inwardStep) * 4
  const inner = (index + inwardStep * 2) * 4
  for (let axis = 0; axis < 3; axis++) {
    padded[target + axis] = padded[edge + axis] * 2 - padded[inner + axis]
  }
  padded[target + 3] = 1
}
