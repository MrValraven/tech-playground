import { BUST_BOUNDS, headAndShouldersDistance } from './formFields'
import { sculptSurface } from './sculptedSurface'
import type { SculptedSurface } from './sculptedSurface'

const scope = self as unknown as {
  postMessage: (surface: SculptedSurface, transfer: Transferable[]) => void
}

const surface = sculptSurface(headAndShouldersDistance, BUST_BOUNDS)
scope.postMessage(surface, [surface.points.buffer, surface.normals.buffer, surface.indices.buffer])
