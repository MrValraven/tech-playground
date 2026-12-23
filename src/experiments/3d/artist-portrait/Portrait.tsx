import { use } from 'react'
import Head from '../../../components/portrait/figure/Head'
import Jewellery from '../../../components/portrait/jewellery/Jewellery'
import { METAL_TONES } from '../../../components/portrait/jewellery/metalMaterial'
import type { MetalName } from '../../../components/portrait/jewellery/metalMaterial'
import SharpnessKeeper from '../../../components/portrait/studio/SharpnessKeeper'
import type { OutfitName } from './figure/palette'
import Hair from './hair/Hair'
import Outfit from './outfit/Outfit'
import { PAINTER_LOOK } from './skin/painterLook'
import type { PortraitParts } from './workshop'

interface PortraitProps {
  parts: Promise<PortraitParts>
  outfit: OutfitName
  metal: MetalName
  breeze: number
}

export default function Portrait({ parts, outfit, metal, breeze }: PortraitProps) {
  const { head, hair, outfit: garments, prints, jewellery } = use(parts)
  return (
    <>
      <Head sculpted={head} look={PAINTER_LOOK} breeze={breeze} />
      <Hair groomed={hair} />
      <Outfit garments={garments} prints={prints} outfit={outfit} />
      <Jewellery forged={jewellery} metal={METAL_TONES[metal]} />
      <SharpnessKeeper />
    </>
  )
}
