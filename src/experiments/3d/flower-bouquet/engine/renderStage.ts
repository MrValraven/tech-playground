import type { PerspectiveCamera, WebGLRenderer } from 'three'
import type { Stage } from './stage'

export interface StageView {
  turn: number
  breezeStrength: number
  breezePhase: number
}

export function renderStage(
  stage: Stage,
  renderer: WebGLRenderer,
  camera: PerspectiveCamera,
  view: StageView,
) {
  const { shared } = stage
  shared.occlusionShare.value = stage.isBaked ? 1 : 0
  shared.turn.value.makeRotationY(view.turn)
  shared.breezeStrength.value = view.breezeStrength
  shared.breezePhase.value = view.breezePhase
  stage.castShadows(renderer)
  renderer.setRenderTarget(null)
  renderer.render(stage.scene, camera)
}
