import type { Restore } from '../memory'
import { rememberValues } from '../memory'
import type { Weave } from './weave'

export const TICK = 1 / 300
const TICK_SQUARED = TICK * TICK
const CALM = 0.9988
const COMPRESSION_SHARE = 0.35

export interface ClothSimulation {
  weave: Weave
  places: Float64Array
  earlier: Float64Array
  pushes: Float64Array
  freedom: Float64Array
  tick: (bendStiffness: number) => void
  rest: () => void
  rewind: () => void
  remember: () => Restore
}

function pullTogether(places: Float64Array, freedom: Float64Array, pairs: Int32Array, lengths: Float64Array, tension: number, compression: number) {
  for (let index = 0; index < lengths.length; index++) {
    const first = pairs[index * 2]
    const second = pairs[index * 2 + 1]
    const firstFreedom = freedom[first]
    const secondFreedom = freedom[second]
    const share = firstFreedom + secondFreedom
    if (share === 0) continue
    const x = places[second] - places[first]
    const y = places[second + 1] - places[first + 1]
    const z = places[second + 2] - places[first + 2]
    const length = Math.sqrt(x * x + y * y + z * z) + 1e-9
    const excess = length - lengths[index]
    const correction = (excess * (excess > 0 ? tension : compression)) / (length * share)
    const firstPull = correction * firstFreedom
    const secondPull = correction * secondFreedom
    places[first] += x * firstPull
    places[first + 1] += y * firstPull
    places[first + 2] += z * firstPull
    places[second] -= x * secondPull
    places[second + 1] -= y * secondPull
    places[second + 2] -= z * secondPull
  }
}

export function createClothSimulation(weave: Weave): ClothSimulation {
  const size = weave.count * 3
  const places = new Float64Array(size)
  const earlier = new Float64Array(size)
  const pushes = new Float64Array(size)
  const freedom = new Float64Array(size).fill(1)
  let tickCount = 0

  return {
    weave,
    places,
    earlier,
    pushes,
    freedom,
    tick(bendStiffness) {
      for (let index = 0; index < size; index++) {
        const place = places[index]
        if (freedom[index] > 0) places[index] = place + (place - earlier[index]) * CALM + pushes[index] * TICK_SQUARED
        earlier[index] = place
      }
      tickCount += 1
      if (tickCount % 2 === 0) pullTogether(places, freedom, weave.bends, weave.bendLengths, bendStiffness * 2, bendStiffness * 2)
      pullTogether(places, freedom, weave.slants, weave.slantLengths, 1, COMPRESSION_SHARE)
      pullTogether(places, freedom, weave.threads, weave.threadLengths, 1, COMPRESSION_SHARE)
    },
    rest: () => earlier.set(places),
    rewind() {
      tickCount = 0
    },
    remember() {
      const restoreValues = rememberValues(places, earlier, pushes, freedom)
      const ticksThen = tickCount
      return () => {
        restoreValues()
        tickCount = ticksThen
      }
    },
  }
}
