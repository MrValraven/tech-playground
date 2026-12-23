import { MathUtils, Vector2 } from 'three'
import type { PerspectiveCamera, Scene, WebGLRenderer } from 'three'
import type { CameraPose, LightPlan } from '../screenplay/shot'
import { createLensPasses } from './lens/lensPasses'
import { createLensTargets } from './lens/lensTargets'

const MOST_PICTURE_LINES = 1080

export interface Lens {
  render: (renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, pose: CameraPose, light: LightPlan, time: number) => void
  dispose: () => void
}

export function createLens(): Lens {
  const targets = createLensTargets()
  const passes = createLensPasses(targets)
  const pictureSize = new Vector2()

  return {
    render(renderer, scene, camera, pose, light, time) {
      renderer.getDrawingBufferSize(pictureSize)
      const reduction = Math.min(1, MOST_PICTURE_LINES / Math.max(pictureSize.y, 1))
      const width = Math.max(1, Math.round(pictureSize.x * reduction))
      const height = Math.max(1, Math.round(pictureSize.y * reduction))
      targets.fit(width, height)
      camera.focus = pose.focusDistance
      passes.set(camera, pose, light, time, width / height, height)
      const { autoClear } = renderer
      renderer.autoClear = true
      renderer.setRenderTarget(targets.scene)
      renderer.render(scene, camera)
      renderer.autoClear = false
      passes.draw(renderer, MathUtils.clamp(pose.aperture, 0, 1) > 0)
      renderer.autoClear = autoClear
    },
    dispose() {
      passes.dispose()
      targets.dispose()
    },
  }
}
