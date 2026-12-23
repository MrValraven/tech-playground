import { Euler, Group, Matrix4, Vector3 } from 'three'
import { ambience } from '../../alfama-tram/ambience'
import type { FilmPart } from '../stage/filmPart'
import { createBasket } from './terrace/basket'
import { BASKET } from './terrace/basketShape'
import { sewCap } from './terrace/cap'
import { createClothesLine } from './terrace/clothesLine'
import { createHangingJacket } from './terrace/jacket'
import { swayJacket } from './terrace/jacketSway'
import { createKeepsakes } from './terrace/keepsakes'
import { LINE_ENDS, PIER_TOP, RAIL_Z, createLineMotion, linePoint, moveLine } from './terrace/lineShape'
import { PEG_PLACES, createPegs } from './terrace/pegs'
import type { ShawlPeg } from './terrace/pegs'
import { createPergolaLantern } from './terrace/pergolaLantern'
import { createPieceTray, disposeMeshes } from './terrace/pieceTray'

export const LINE = { left: linePoint(PEG_PLACES.left), right: linePoint(PEG_PLACES.right) }
export const BASKET_NEST = new Vector3(BASKET.x, BASKET.seat + BASKET.nest, BASKET.z)

const CAP_ATTITUDE = new Euler(-0.16, Math.PI - 0.42, 0, 'YXZ')
const CAP_PLACE = new Vector3(LINE_ENDS.west - 0.135, PIER_TOP + 0.092, RAIL_Z - 0.1)

export type BasketState = 'closedShawl' | 'open' | 'away'

export interface Terrace extends FilmPart {
  pegSpot: (peg: ShawlPeg, target: Vector3) => Vector3
  slipPeg: (peg: ShawlPeg, share: number) => void
  dropPeg: (peg: ShawlPeg) => void
  carryPeg: (peg: ShawlPeg, frame: Matrix4, openShare: number) => void
  setBasket: (state: BasketState) => void
  unfoldLining: (share: number) => void
  setHangingJacket: (isHanging: boolean) => void
}

function layCap() {
  const tray = createPieceTray()
  sewCap(tray, new Matrix4().makeRotationFromEuler(CAP_ATTITUDE).setPosition(CAP_PLACE))
  return tray.build()
}

export function createTerrace(): Terrace {
  const group = new Group()
  const line = createClothesLine()
  const pegs = createPegs()
  const basket = createBasket()
  const keepsakes = createKeepsakes()
  const jacket = createHangingJacket()
  const cap = layCap()
  const lantern = createPergolaLantern()
  const motion = createLineMotion()
  let seconds = 0
  group.add(line.group, pegs.group, basket.group, keepsakes, jacket.group, cap, lantern.group)

  const setBasket = (state: BasketState) => {
    basket.group.visible = state !== 'away'
    basket.unfold(state === 'open' ? 1 : 0)
  }
  const setHangingJacket = (isHanging: boolean) => {
    pegs.hangJacket(isHanging)
    jacket.group.visible = isHanging
    cap.visible = isHanging
  }

  return {
    group,
    pegSpot: (peg, target) => pegs.pinchedPoint(peg, motion, target),
    slipPeg: pegs.slip,
    dropPeg: pegs.drop,
    carryPeg: pegs.carry,
    setBasket,
    unfoldLining: basket.unfold,
    setHangingJacket,
    reset() {
      seconds = 0
      pegs.reset()
      swayJacket(0)
      setBasket('open')
      setHangingJacket(false)
      moveLine(motion, seconds, ambience.breeze.value)
    },
    advance(frameTime) {
      seconds += frameTime
      moveLine(motion, seconds, ambience.breeze.value)
      pegs.advance(frameTime)
    },
    show() {
      line.show(motion)
      pegs.show(motion)
      basket.show()
      if (jacket.group.visible) jacket.show(motion, seconds, ambience.breeze.value)
    },
    dispose() {
      line.dispose()
      pegs.dispose()
      basket.dispose()
      jacket.dispose()
      lantern.dispose()
      disposeMeshes(keepsakes)
      disposeMeshes(cap)
    },
  }
}
