import { chainReach, threadChain } from '../../../../components/portrait/jewellery/chains'
import { SKIN_CLEARANCE, createShadeCollector } from '../../../../components/portrait/jewellery/contactShade'
import { createLoopWalker, drapeLoop } from '../../../../components/portrait/jewellery/drape'
import { createGlazeCollector, createMetalCollector } from '../../../../components/portrait/jewellery/jewelMeshes'
import type { ForgedJewellery } from '../../../../components/portrait/jewellery/jewelMeshes'
import { smoothstep } from '../../../../components/portrait/sculpt/fieldMath'
import { deliverWork } from '../../../../components/portrait/workshop/workerTask'
import { beadReachAt, threadBeads } from './beads'
import { painterSurface } from './bodySurface'
import { FINE_CHAIN, PAPERCLIP_CHAIN } from './chainStyles'
import { forgeEarrings } from './earrings'
import { ALGAE_BOX, COIN_BOX, algaeOutline, coinDistance, forgeAlgaePendant, forgeCoinPendant } from './pendants'
import { forgeSeptumRing } from './septumRing'

const CLOTH_CLEARANCE = 0.0095
const CLOTH_START = -2.6

function clearanceAt(height: number) {
  return SKIN_CLEARANCE + (CLOTH_CLEARANCE - SKIN_CLEARANCE) * smoothstep(CLOTH_START + 0.1, CLOTH_START - 0.1, height)
}

function forgeJewellery(): ForgedJewellery {
  const metals = createMetalCollector()
  const glazes = createGlazeCollector()
  const shades = createShadeCollector(painterSurface, clearanceAt)

  const fineReach = chainReach(FINE_CHAIN)
  const longReach = chainReach(PAPERCLIP_CHAIN)
  const fineLoop = drapeLoop({ surface: painterSurface, lowestHeight: -2.3, startWidth: 0.6, reachAt: () => fineReach })
  const beadLoop = drapeLoop({ surface: painterSurface, lowestHeight: -2.82, startWidth: 0.75, reachAt: beadReachAt, beneath: [fineLoop] })
  const longLoop = drapeLoop({ surface: painterSurface, lowestHeight: -3.14, startWidth: 0.95, reachAt: () => longReach, beneath: [fineLoop, beadLoop] })

  const chains = [threadChain(fineLoop, FINE_CHAIN, painterSurface), threadChain(longLoop, PAPERCLIP_CHAIN, painterSurface)]
  threadBeads(beadLoop, glazes, metals)

  const fineWalker = createLoopWalker(fineLoop.points)
  const longWalker = createLoopWalker(longLoop.points)
  const coin = forgeCoinPendant(fineWalker.pointAt(fineWalker.length / 2), metals, glazes)
  const algae = forgeAlgaePendant(longWalker.pointAt(longWalker.length / 2), metals, glazes)
  forgeSeptumRing(metals)
  const drops = forgeEarrings(metals, glazes)

  shades.addLoop(fineLoop, () => fineReach, 0.6)
  shades.addLoop(beadLoop, beadReachAt, 0.72)
  shades.addLoop(longLoop, () => longReach, 0.6)
  shades.addShape(coin.placement, COIN_BOX, coinDistance, 0.4)
  shades.addShape(algae.placement, ALGAE_BOX, algaeOutline, 0.62)

  return { metal: metals.finish(), glaze: glazes.finish(), chains, drops, shade: shades.finish() }
}

deliverWork(forgeJewellery())
