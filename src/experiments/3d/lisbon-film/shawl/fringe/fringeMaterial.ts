import { Color, DoubleSide, MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking, Vector2 } from 'three'
import type { Camera, Mesh, PerspectiveCamera, WebGLProgramParametersWithUniforms, WebGLRenderer } from 'three'
import { ambience } from '../../../alfama-tram/ambience'
import { catchLanternLight } from '../../../alfama-tram/lanternLight'
import { GLOW_DECLARATIONS, SUN_GLOW, SUNWARD_DECLARATIONS, SUNWARD_SHADOW } from '../surface/glowGlsl'
import { FRINGE_DECLARATIONS } from './fringeGlsl'
import type { FringeTexture } from './fringeTexture'

const SILK_WIDTH = 0.0009
const SHADOW_WIDTH = 0.004

export function createFringeMaterials({ texture }: FringeTexture) {
  const pixelAngle = { value: 0.0005 }
  const weave = (shader: WebGLProgramParametersWithUniforms, strandWidth: number) => {
    Object.assign(shader.uniforms, {
      fringeSpots: { value: texture },
      strandWidth: { value: strandWidth },
      pixelAngle,
      sunward: { value: ambience.sky.sunDirection },
      glowTint: { value: new Color('#ff2814') },
      glowStrength: { value: 0.42 },
    })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>${SUNWARD_DECLARATIONS}${FRINGE_DECLARATIONS}`)
      .replace('#include <beginnormal_vertex>', 'vec3 strandPlace = strandSpot();\nvec3 objectNormal = fringeNormal;')
      .replace('#include <shadowmap_vertex>', SUNWARD_SHADOW)
  }

  const silk = new MeshStandardMaterial({ color: '#b8131f', roughness: 0.42, side: DoubleSide })
  silk.onBeforeCompile = shader => {
    weave(shader, SILK_WIDTH)
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = strandPlace;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${GLOW_DECLARATIONS}\nvarying float threadDepth;\nvarying float threadTone;\nvarying float threadSide;`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float heldTone = clamp(threadTone, 0.0, 1.0);
        float heldSide = clamp(threadSide, -1.0, 1.0);
        diffuseColor.rgb *= (0.66 + heldTone * 0.6) * (0.72 + 0.28 * smoothstep(0.0, 0.4, threadDepth)) * (1.0 - heldSide * heldSide * 0.35);`
      )
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = vNormal / max(length(vNormal), 0.0001);')
      .replace('#include <lights_fragment_end>', SUN_GLOW)
  }
  catchLanternLight(silk)

  const shadow = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide })
  shadow.onBeforeCompile = shader => {
    weave(shader, SHADOW_WIDTH)
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = strandSpot();')
  }

  const pictureSize = new Vector2()
  return {
    silk,
    shadow,
    watchPixels(mesh: Mesh) {
      mesh.onBeforeRender = (renderer: WebGLRenderer, _scene, camera: Camera) => {
        const target = renderer.getRenderTarget()
        const height = target ? target.height : renderer.getDrawingBufferSize(pictureSize).y
        pixelAngle.value = 2 / ((camera as PerspectiveCamera).projectionMatrix.elements[5] * height)
      }
    },
    dispose() {
      silk.dispose()
      shadow.dispose()
    },
  }
}
