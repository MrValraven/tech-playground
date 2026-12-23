import { Vector3 } from 'three'
import type { Performer } from '../cast/performer'
import type { FilmPart } from '../stage/filmPart'
import { TICK } from './cloth/clothSimulation'
import type { Capsule } from './cloth/collisions'
import { NODE_COUNT } from './cloth/weave'
import type { FlightManner, FlightPath } from './motions/flight'
import { middleOf } from './motions/grips'
import type { Corner } from './motions/sheet'
import { Sheet } from './motions/sheet'
import { Parcel } from './parcel/parcel'
import type { Restore } from './memory'
import { rememberAll } from './memory'
import { createShawlMeshes } from './shawlMeshes'
import { foldTogether } from './wearing/foldedLayers'
import { Wrap } from './wearing/wrap'

export type { Corner, FlightManner, FlightPath }

export interface Shawl extends FilmPart {
  remember: () => Restore
  hangBetween: (left: Vector3, right: Vector3) => void
  holdCorner: (corner: Corner, point: Vector3) => void
  release: (corner: Corner) => void
  flyAlong: (path: FlightPath) => void
  setFlight: (manner: Partial<FlightManner>) => void
  snagAt: (point: Vector3) => void
  holdByHands: (performer: Performer) => void
  layFolded: (position: Vector3, turn: number) => void
  setUnfolding: (share: number) => void
  wearOn: (performer: Performer) => void
  drapeOnto: (performer: Performer, share: number) => void
  drapeHold: (side: Corner, target: Vector3) => Vector3
  settleOver: (centre: Vector3, outward: Vector3) => void
  setWind: (x: number, y: number, z: number) => void
  setPresence: (scale: number) => void
  avoid: (capsules: readonly Capsule[]) => void
  middle: (target: Vector3) => Vector3
}

type Stage = 'away' | 'sheet' | 'parcel' | 'worn'

const noCapsules: readonly Capsule[] = []

export function createShawl(): Shawl {
  const meshes = createShawlMeshes()
  const sheet = new Sheet()
  const wrap = new Wrap()
  const parcel = new Parcel(meshes.foldedWool)
  meshes.group.add(parcel.mesh)
  const grid = new Float64Array(NODE_COUNT * 3)
  const heart = new Vector3()
  const wind = sheet.wind
  let stage: Stage = 'away'
  let waitingSeconds = 0
  let presence = 1
  let obstacles = noCapsules

  const enter = (next: Stage) => {
    stage = next
    meshes.group.visible = next !== 'away'
    meshes.cloth.visible = next !== 'parcel'
    parcel.mesh.visible = next === 'parcel'
  }
  enter('away')

  const middle = (target: Vector3) => {
    if (stage === 'parcel') return parcel.middle(target)
    return middleOf((stage === 'worn' ? wrap : sheet).cloth.places, target)
  }

  return {
    group: meshes.group,
    reset() {
      sheet.reset()
      wrap.reset()
      parcel.unfold(0)
      waitingSeconds = 0
      presence = 1
      wrap.obstacles = obstacles = noCapsules
      enter('away')
    },
    remember() {
      const restoreParts = rememberAll(sheet.remember(), wrap.remember(), parcel.remember())
      const then = { stage, waitingSeconds, presence, obstacles }
      return () => {
        restoreParts()
        waitingSeconds = then.waitingSeconds
        presence = then.presence
        obstacles = then.obstacles
        enter(then.stage)
      }
    },
    advance(frameTime) {
      if (stage === 'away') return
      waitingSeconds += frameTime
      const ticks = Math.floor(waitingSeconds / TICK + 1e-6)
      if (ticks === 0) return
      waitingSeconds -= ticks * TICK
      if (stage === 'sheet') sheet.advance(ticks, obstacles)
      else if (stage === 'worn') wrap.advance(ticks, wind)
      else parcel.advance(ticks, wind)
    },
    show() {
      if (stage === 'away') return
      const lead = waitingSeconds / TICK
      if (stage === 'parcel') {
        meshes.showFringe(parcel.roots, parcel.roots, parcel.fringe, lead, 1)
      } else if (stage === 'worn') {
        foldTogether(wrap.cloth, grid, lead)
        meshes.showCloth(grid)
        meshes.showFringe(grid, wrap.roots, wrap.fringe, lead)
      } else {
        const { places, earlier } = sheet.cloth
        for (let index = 0; index < grid.length; index++) grid[index] = places[index] + (places[index] - earlier[index]) * lead
        meshes.showCloth(grid)
        meshes.showFringe(grid, places, sheet.fringe, lead)
      }
      meshes.enlarge(presence, middle(heart))
    },
    hangBetween(left, right) {
      sheet.hangBetween(left, right)
      enter('sheet')
    },
    holdCorner: (corner, point) => sheet.holdCorner(corner, point),
    release: corner => sheet.release(corner),
    flyAlong(path) {
      sheet.flyAlong(path)
      enter('sheet')
    },
    setFlight: manner => Object.assign(sheet.manner, manner),
    snagAt(point) {
      sheet.snagAt(point)
      enter('sheet')
    },
    holdByHands(performer) {
      parcel.holdBy(performer)
      enter('parcel')
    },
    layFolded(position, turn) {
      parcel.lay(position, turn)
      enter('parcel')
    },
    setUnfolding: share => parcel.unfold(share),
    wearOn(performer) {
      wrap.begin(performer, 1)
      enter('worn')
    },
    drapeOnto(performer, share) {
      if (stage === 'worn' && wrap.isWornBy(performer)) {
        wrap.share = share
        return
      }
      wrap.begin(performer, share)
      enter('worn')
    },
    drapeHold: (side, target) => wrap.heldSpot(side, target),
    settleOver(centre, outward) {
      sheet.settleOver(centre, outward)
      enter('sheet')
    },
    setWind: (x, y, z) => wind.set(x, y, z),
    setPresence(scale) {
      presence = scale
    },
    avoid(capsules) {
      wrap.obstacles = obstacles = capsules
    },
    middle,
    dispose() {
      meshes.dispose()
      parcel.dispose()
    },
  }
}
