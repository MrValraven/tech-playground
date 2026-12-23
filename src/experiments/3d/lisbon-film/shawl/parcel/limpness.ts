import type { BufferGeometry } from 'three'
import type { HangingEdge } from './hangingEdge'

const SOFTEST_RADIUS = 0.36

export class Limpness {
  private readonly geometry: BufferGeometry
  private readonly hanging: HangingEdge
  private readonly rest: Float32Array
  private curl = 0
  private shownShape = ''

  constructor(geometry: BufferGeometry, hanging: HangingEdge) {
    this.geometry = geometry
    this.hanging = hanging
    this.rest = new Float32Array(geometry.getAttribute('position').array)
    this.shownShape = this.shapeName()
  }

  set(share: number) {
    this.curl = Math.max(0, Math.min(1, share)) / SOFTEST_RADIUS
    this.settle()
  }

  settle() {
    const shape = this.shapeName()
    if (shape === this.shownShape) return
    this.shownShape = shape
    const position = this.geometry.getAttribute('position')
    this.bend(this.rest, position.array)
    position.needsUpdate = true
    this.geometry.computeVertexNormals()
  }

  remember() {
    const { curl } = this
    return () => {
      this.curl = curl
      this.settle()
    }
  }

  bend(from: ArrayLike<number>, to: { [index: number]: number; length: number }) {
    const { curl } = this
    for (let start = 0; start < from.length; start += 3) {
      const x = from[start]
      const y = from[start + 1]
      const angle = x * curl
      const sine = Math.sin(angle)
      const cosine = Math.cos(angle)
      to[start] = curl < 1e-4 ? x : sine / curl + sine * y
      to[start + 1] = curl < 1e-4 ? y : (cosine - 1) / curl + cosine * y
      to[start + 2] = from[start + 2]
    }
    this.hanging.shape(to)
  }

  private shapeName() {
    const { share, swing } = this.hanging
    return share < 1e-4 ? this.curl.toFixed(4) : `${this.curl.toFixed(4)} ${share.toFixed(4)} ${swing.toFixed(4)}`
  }
}
