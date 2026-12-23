import { createShadeCollector } from '../../../../components/portrait/jewellery/contactShade'
import { createMetalCollector } from '../../../../components/portrait/jewellery/jewelMeshes'
import type { LinkSet, MetalMesh, ShadeMesh } from '../../../../components/portrait/jewellery/jewelMeshes'
import { deliverWork } from '../../../../components/portrait/workshop/workerTask'
import { forgeEyeStuds } from './eyeStuds'
import { forgeFrame } from './glassesFrame'
import { forgeHorseshoeRing } from './horseshoeRing'
import { cutLenses } from './lensMeshes'
import type { LensMesh } from './lensMeshes'
import { bakeGlassesShade } from './glassesShade'
import { hangNeckChains, neckSurface } from './neckChains'

export interface MadeAccessories {
  frame: MetalMesh
  lenses: LensMesh
  piercings: MetalMesh
  chains: LinkSet[]
  glassesShade: ShadeMesh
  chainShade: ShadeMesh
  piercingShade: ShadeMesh
}

function makeAccessories(): MadeAccessories {
  const frame = createMetalCollector()
  const piercings = createMetalCollector()
  const shades = createShadeCollector(neckSurface)
  forgeFrame(frame)
  forgeHorseshoeRing(piercings, shades)
  forgeEyeStuds(piercings, shades)
  const { chains, shade } = hangNeckChains()
  return {
    frame: frame.finish(),
    lenses: cutLenses(),
    glassesShade: bakeGlassesShade(),
    piercings: piercings.finish(),
    chains,
    chainShade: shade,
    piercingShade: shades.finish(),
  }
}

deliverWork(makeAccessories())
