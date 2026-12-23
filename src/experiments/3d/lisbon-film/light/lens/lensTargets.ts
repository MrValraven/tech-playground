import {
  DepthTexture,
  FloatType,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  NearestFilter,
  RedFormat,
  RGBAFormat,
  RGFormat,
  UnsignedByteType,
  UnsignedIntType,
  WebGLRenderTarget,
} from 'three'

const SCENE_SAMPLES = 4
const NEAR_TILE_SMALL = 4
const NEAR_TILE_LARGE = 16
const GLOW_LEVELS = 6
const SIZES_LAYER = 2

const colorOptions = { type: HalfFloatType, format: RGBAFormat, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter } as const
const maskOptions = { type: UnsignedByteType, format: RedFormat, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter } as const
const shadeOptions = { type: HalfFloatType, format: RGFormat, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter } as const
const developedOptions = { type: UnsignedByteType, format: RGBAFormat, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter } as const
const measureOptions = { type: FloatType, format: RedFormat, depthBuffer: false, minFilter: NearestFilter, magFilter: NearestFilter } as const

function createSceneTarget() {
  const target = new WebGLRenderTarget(1, 1, { ...colorOptions, depthBuffer: true, samples: SCENE_SAMPLES })
  target.depthTexture = new DepthTexture(1, 1, UnsignedIntType)
  return target
}

function createFocusLayers() {
  const target = new WebGLRenderTarget(1, 1, { ...colorOptions, count: 4 })
  for (const [index, layer] of target.textures.entries()) {
    if (index === SIZES_LAYER) {
      layer.format = RGFormat
      continue
    }
    layer.generateMipmaps = true
    layer.minFilter = LinearMipmapLinearFilter
  }
  return target
}

export function createLensTargets() {
  const targets = {
    scene: createSceneTarget(),
    halfDepth: new WebGLRenderTarget(1, 1, measureOptions),
    rawShade: new WebGLRenderTarget(1, 1, maskOptions),
    shade: new WebGLRenderTarget(1, 1, shadeOptions),
    focusLayers: createFocusLayers(),
    smallTiles: new WebGLRenderTarget(1, 1, colorOptions),
    largeTiles: new WebGLRenderTarget(1, 1, colorOptions),
    spreadTiles: new WebGLRenderTarget(1, 1, colorOptions),
    rawBlurLayers: new WebGLRenderTarget(1, 1, { ...colorOptions, count: 2 }),
    blurLayers: new WebGLRenderTarget(1, 1, { ...colorOptions, count: 2 }),
    developed: new WebGLRenderTarget(1, 1, developedOptions),
  }
  const glowDown = Array.from({ length: GLOW_LEVELS }, () => new WebGLRenderTarget(1, 1, colorOptions))
  const glowUp = Array.from({ length: GLOW_LEVELS - 1 }, () => new WebGLRenderTarget(1, 1, colorOptions))
  const every = [...Object.values(targets), ...glowDown, ...glowUp]

  return {
    ...targets,
    glowDown,
    glowUp,
    fit(width: number, height: number) {
      const share = (divisor: number) => [Math.max(1, Math.ceil(width / divisor)), Math.max(1, Math.ceil(height / divisor))] as const
      targets.scene.setSize(width, height)
      targets.halfDepth.setSize(...share(2))
      targets.rawShade.setSize(...share(2))
      targets.shade.setSize(...share(2))
      targets.focusLayers.setSize(...share(2))
      targets.rawBlurLayers.setSize(...share(2))
      targets.blurLayers.setSize(...share(2))
      targets.developed.setSize(width, height)
      targets.smallTiles.setSize(...share(2 * NEAR_TILE_SMALL))
      targets.largeTiles.setSize(...share(2 * NEAR_TILE_LARGE))
      targets.spreadTiles.setSize(...share(2 * NEAR_TILE_LARGE))
      glowDown.forEach((target, level) => target.setSize(...share(4 * 2 ** level)))
      glowUp.forEach((target, level) => target.setSize(...share(4 * 2 ** level)))
    },
    dispose() {
      targets.scene.depthTexture?.dispose()
      every.forEach(target => target.dispose())
    },
  }
}

export type LensTargets = ReturnType<typeof createLensTargets>
