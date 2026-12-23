import { Euler, Quaternion, Vector3 } from 'three'
import type { Matrix4 } from 'three'
import { FLOOR } from './lineShape'

const GRAVITY = 9.81
const RESTING_HEIGHT = 0.0056
const POP = { rise: 1.35, aside: 0.42, inward: -0.62 }
const BOUNCES = [0.95, 0.42]
const TUMBLES = 5

const place = new Vector3()
const attitude = new Euler()
const turn = new Quaternion()
const full = new Vector3(1, 1, 1)

export function createPegFall(side: 1 | -1) {
  let seconds = -1

  const heightAt = (from: number, rise: number, elapsed: number) => from + rise * elapsed - (GRAVITY * elapsed * elapsed) / 2

  return {
    begin() {
      if (seconds < 0) seconds = 0
    },
    cancel() {
      seconds = -1
    },
    isFalling: () => seconds >= 0,
    advance(frameTime: number) {
      if (seconds >= 0) seconds += frameTime
    },
    frame(start: Vector3, target: Matrix4) {
      const ground = FLOOR + RESTING_HEIGHT
      const landing = (POP.rise + Math.sqrt(POP.rise * POP.rise + 2 * GRAVITY * (start.y - ground))) / GRAVITY
      const hops = BOUNCES.map(rise => (rise * 2) / GRAVITY)
      const settled = landing + hops[0] + hops[1]
      let height = ground
      if (seconds < landing) height = heightAt(start.y, POP.rise, seconds)
      else if (seconds < landing + hops[0]) height = heightAt(ground, BOUNCES[0], seconds - landing)
      else if (seconds < settled) height = heightAt(ground, BOUNCES[1], seconds - landing - hops[0])
      const travelled = Math.min(seconds, landing) + Math.max(0, Math.min(seconds, settled) - landing) * 0.45
      place.set(start.x + side * POP.aside * travelled, height, start.z + POP.inward * travelled)
      const spun = Math.min(1, travelled / (landing + (settled - landing) * 0.45))
      attitude.set((TUMBLES * Math.PI + Math.PI / 2) * spun, side * 2.1 * spun, 0, 'YXZ')
      target.compose(place, turn.setFromEuler(attitude), full)
    },
  }
}
