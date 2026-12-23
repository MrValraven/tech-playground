import type { HeadLook } from '../../../../components/portrait/figure/Head'
import { PAINTER_FEATURES } from '../sculpt/painterFeatures'
import { PAINTER_COMPLEXION } from './painterComplexion'

export const PAINTER_LOOK: HeadLook = {
  name: 'painter',
  eye: PAINTER_FEATURES.eye,
  mouth: PAINTER_FEATURES.mouth,
  skin: {
    base: '#c78f70',
    sheen: '#e8a184',
    tints: {
      blush: '#b4614f',
      lip: '#96403f',
      liner: '#160d0e',
      shadow: '#80452f',
      freckle: '#8a4a2c',
      paint: '#0058c4',
    },
    complexion: PAINTER_COMPLEXION,
  },
  iris: { inner: '#94682f', outer: '#46553a' },
  brow: { color: '#120c09', tipColor: '#2b1c14' },
  lash: { color: '#050303', tipColor: '#0c0706' },
}
