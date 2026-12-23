import { linearColour } from '../../../../components/portrait/jewellery/linearColour'

export const JEWEL_COLOURS = {
  cobalt: linearColour('#0a2fc4'),
  deepCobalt: linearColour('#061a72'),
  sky: linearColour('#2f86dc'),
  ochre: linearColour('#d98400'),
  vermilion: linearColour('#c92503'),
  rust: linearColour('#5e1405'),
  blush: linearColour('#ea9c86'),
  cream: linearColour('#f5dcae'),
  ink: linearColour('#1b1512'),
  cord: linearColour('#2a1a12'),
} as const

export type JewelColour = keyof typeof JEWEL_COLOURS
