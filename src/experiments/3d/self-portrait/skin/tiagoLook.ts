import type { HeadLook } from '../../../../components/portrait/figure/Head'
import { TIAGO_FEATURES } from '../sculpt/tiagoFeatures'
import { TIAGO_COMPLEXION } from './tiagoComplexion'

export const STUBBLE_COLOURS = { color: '#21160f', tipColor: '#604838' } as const

export const TIAGO_LOOK: HeadLook = {
  name: 'tiago',
  eye: TIAGO_FEATURES.eye,
  mouth: TIAGO_FEATURES.mouth,
  skin: {
    base: '#dcaa8c',
    sheen: '#e8b094',
    tints: { blush: '#bd6760', lip: '#a35a62', stubble: '#33272a', freckle: '#5a3524' },
    complexion: TIAGO_COMPLEXION,
  },
  iris: { inner: '#40261a', outer: '#1d120c' },
  brow: { color: '#140d0a', tipColor: '#33241b' },
  lash: { color: '#050303', tipColor: '#0c0706' },
  outwardGaze: 0.03,
}
