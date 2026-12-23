import { Color } from 'three'
import type { HSL } from 'three'
import type { Cloth, Look } from '../../../alfama-tram/people/look'

const NIGHT_COLORS = ['#2f5d73', '#4f6b58', '#b8985a', '#3c4a6b', '#cfc2a6', '#6d6480']
const BROWN_HAIR = '#4c2e1e'
const PINK_BEGINS = 0.9
const ORANGE_BEGINS = 0.058
const FADED = 0.25
const NEARLY_WHITE = 0.76

const color = new Color()
const tone: HSL = { h: 0, s: 0, l: 0 }

function isRed(paint: string) {
  color.set(paint).getHSL(tone, 'srgb')
  return (tone.h > PINK_BEGINS || tone.h < ORANGE_BEGINS) && tone.s > FADED && tone.l < NEARLY_WHITE
}

const quiet = (paint: string) => (isRed(paint) ? NIGHT_COLORS[color.getHex('srgb') % NIGHT_COLORS.length] : paint)

const quietCloth = <Garment extends Cloth>(garment: Garment): Garment => ({
  ...garment,
  color: quiet(garment.color),
  ...(garment.trim && { trim: quiet(garment.trim) }),
})

export function leaveRedToTheShawl(look: Look) {
  look.top = quietCloth(look.top)
  look.lower = quietCloth(look.lower)
  look.shoes = { ...look.shoes, color: quiet(look.shoes.color) }
  if (look.coat) look.coat = quietCloth(look.coat)
  if (look.scarf) look.scarf = quietCloth(look.scarf)
  if (look.headwear) look.headwear = quietCloth(look.headwear)
  if (look.bag) look.bag = quietCloth(look.bag)
  if (look.apron) look.apron = quiet(look.apron)
  if (isRed(look.hair.color)) look.hair = { ...look.hair, color: BROWN_HAIR }
}
