import { use } from 'react'
import Head from '../../../components/portrait/figure/Head'
import SharpnessKeeper from '../../../components/portrait/studio/SharpnessKeeper'
import Accessories from './accessories/Accessories'
import type { MetalName, OutfitName } from './figure/palette'
import BeardAndSides from './hair/BeardAndSides'
import Hair from './hair/Hair'
import Outfit from './outfit/Outfit'
import { TIAGO_LOOK } from './skin/tiagoLook'
import type { SelfPortraitParts } from './workshop'

interface PortraitProps {
  parts: Promise<SelfPortraitParts>
  outfit: OutfitName
  metal: MetalName
  hasGlasses: boolean
  breeze: number
}

export default function Portrait({ parts, outfit, metal, hasGlasses, breeze }: PortraitProps) {
  const { head, hair, outfit: garments, accessories } = use(parts)
  return (
    <>
      <Head sculpted={head} look={TIAGO_LOOK} breeze={breeze} />
      <BeardAndSides grown={head.stubble} />
      <Hair groomed={hair} />
      <Outfit garments={garments} outfit={outfit} />
      <Accessories made={accessories} metal={metal} hasGlasses={hasGlasses} />
      <SharpnessKeeper />
    </>
  )
}
