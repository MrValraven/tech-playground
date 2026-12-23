import { Frustum, Matrix4 } from 'three'
import type { Box3, Camera, Sphere, Vector3 } from 'three'

const worldToScreen = new Matrix4()

export class CasterFrustum extends Frustum {
  viewEdges = new Frustum()

  private readView(viewCamera: Camera) {
    worldToScreen.multiplyMatrices(viewCamera.projectionMatrix, viewCamera.matrixWorldInverse)
    this.viewEdges.setFromProjectionMatrix(worldToScreen, viewCamera.coordinateSystem, viewCamera.reversedDepth)
  }

  keepWhatShadesTheViewFromAfar(viewCamera: Camera, towardLight: Vector3, spare: number) {
    this.readView(viewCamera)
    for (const plane of this.viewEdges.planes) plane.constant = plane.normal.dot(towardLight) < 0 ? Infinity : plane.constant + spare
  }

  keepWhatShadesTheViewFrom(viewCamera: Camera, lamp: Vector3, spare: number) {
    this.readView(viewCamera)
    for (const plane of this.viewEdges.planes) plane.constant += spare + Math.max(0, -plane.distanceToPoint(lamp))
  }

  override intersectsBox(box: Box3) {
    return super.intersectsBox(box) && this.viewEdges.intersectsBox(box)
  }

  override intersectsSphere(sphere: Sphere) {
    return super.intersectsSphere(sphere) && this.viewEdges.intersectsSphere(sphere)
  }
}
