import type { Vector3, Vector3Tuple } from 'three'
import type { CharacterRig, LightPlan } from '../../screenplay/shot'

const LANTERN_GLOW = '#ffc27a'
const BOUNCED_GLOW = '#ffb98a'
const PALE_AIR = '#b9c8ff'

export interface NightLamps {
  subject: Vector3
  reach: number
  key: number
  keyFrom: Vector3Tuple
  fill: number
  fillFrom: Vector3Tuple
  rim: number
  rimFrom: Vector3Tuple
}

export const lanternsOn = ({ subject, reach, key, keyFrom, fill, fillFrom, rim, rimFrom }: NightLamps): CharacterRig => ({
  subject,
  reach,
  key: { from: keyFrom, strength: key, color: LANTERN_GLOW },
  fill: { from: fillFrom, strength: fill, color: BOUNCED_GLOW },
  rim: { from: rimFrom, strength: rim, color: PALE_AIR },
})

export const festaNight = (rig?: CharacterRig, exposure = 1): LightPlan => ({ hour: 21.6, exposure, rig })
