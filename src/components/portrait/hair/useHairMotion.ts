import { useFrame } from '@react-three/fiber'
import { PerspectiveCamera, Vector2 } from 'three'
import type { Vector3 } from 'three'
import { chooseStrandDetail, hairUniforms, trailHead } from './hairMotion'

const drawingSize = new Vector2()

export function useHairMotion(hairMiddle: Vector3) {
  useFrame(({ gl, camera }, delta) => {
    trailHead(delta)
    hairUniforms.drawingHeight.value = gl.getDrawingBufferSize(drawingSize).y
    if (camera instanceof PerspectiveCamera) chooseStrandDetail(camera.position.distanceTo(hairMiddle), camera.fov)
  })
}
