import { Group, MathUtils, Object3D, PointLight, SpotLight, Vector3 } from 'three'
import { ambience } from '../../alfama-tram/ambience'
import { finishes } from '../../alfama-tram/finishes'
import { streetHeight, trackZ, wirePoint } from '../../alfama-tram/terrain'
import { DRIVER_STAND, HEADLIGHT, TROLLEY_BASE_HEIGHT } from '../../alfama-tram/tramBody'
import type { FilmPart } from '../stage/filmPart'
import { CONTROL_HANDLES } from './tram/controls'
import { createTramModel } from './tram/tramModel'

const TRAM_SCALE = 1.08
const HALF_WHEELBASE = 1.45 * TRAM_SCALE
const WHEEL_RADIUS = 0.36 * TRAM_SCALE
const POLE_REACH = 3.5
const RAIL_TOP = 0.056
const WINDSCREEN = new Vector3(4.12, 1.92, 0)
const SWAY = 0.0035
const GLASS_OPACITY = 0.2
const GLASS_REFLECTION = 2.4
const PALE_WOOD = '#6f6450'

const forwardAxis = new Vector3(0, 0, 1)

export interface FilmTram extends FilmPart {
  placeAt: (x: number, direction: 1 | -1) => void
  driverSpot: (target: Vector3) => Vector3
  driverHeading: () => number
  handleSpot: (side: 'left' | 'right', target: Vector3) => Vector3
  windscreenSpot: (target: Vector3) => Vector3
  forward: (target: Vector3) => Vector3
  setGlassShare: (share: number) => void
  setHasPassengers: (hasPassengers: boolean) => void
  setHasPaleWood: (hasPaleWood: boolean) => void
}

export function createFilmTram(): FilmTram {
  const model = createTramModel()
  const group = new Group()
  const carriage = new Group()
  const lamps = new Group()
  carriage.add(model.body, model.pole, model.shoe)
  model.body.scale.setScalar(TRAM_SCALE)
  model.body.rotation.order = 'YZX'
  const beam = new SpotLight('#ffdfa6', 0, 24, 0.42, 0.9, 1.7)
  const beamTarget = new Object3D()
  beam.position.set(HEADLIGHT.x + 0.3, HEADLIGHT.y, 0)
  beamTarget.position.set(14, -1.6, 0)
  beam.target = beamTarget
  const cabinLight = new PointLight('#ffc37a', 0, 8, 2)
  cabinLight.position.set(0, 2.2, 0)
  lamps.scale.setScalar(TRAM_SCALE)
  lamps.rotation.order = 'YZX'
  lamps.add(beam, beamTarget, cabinLight)
  group.add(carriage, lamps)

  const front = new Vector3()
  const rear = new Vector3()
  const heading = new Vector3(1, 0, 0)
  const trolleyBase = new Vector3()
  const contact = new Vector3()

  const axleSpot = (target: Vector3, x: number) => target.set(x, streetHeight(x) + RAIL_TOP, trackZ(x))
  const toWorld = (local: Vector3, target: Vector3) => target.copy(local).applyMatrix4(model.body.matrixWorld)

  const setGlassShare = (share: number) => {
    model.glassMaterial.opacity = GLASS_OPACITY * share
    model.glassMaterial.envMapIntensity = GLASS_REFLECTION * share
  }

  const setHasPassengers = (hasPassengers: boolean) => {
    model.passengers.visible = hasPassengers
  }

  const setHasPaleWood = (hasPaleWood: boolean) => {
    model.woodMaterial.color.set(hasPaleWood ? PALE_WOOD : finishes.tramWood.color)
  }

  const raisePole = (direction: 1 | -1) => {
    trolleyBase.set(0, TROLLEY_BASE_HEIGHT, 0).applyMatrix4(model.body.matrixWorld)
    wirePoint(trolleyBase.x - POLE_REACH * direction, contact)
    contact.y -= 0.05
    model.shoe.position.copy(contact)
    model.pole.position.copy(trolleyBase)
    contact.sub(trolleyBase)
    model.pole.scale.set(1, 1, contact.length())
    model.pole.quaternion.setFromUnitVectors(forwardAxis, contact.normalize())
  }

  return {
    group,
    reset() {
      setGlassShare(1)
      setHasPassengers(true)
      setHasPaleWood(false)
      carriage.visible = false
      beam.intensity = 0
      cabinLight.intensity = 0
    },
    placeAt(x, direction) {
      carriage.visible = true
      axleSpot(front, x + HALF_WHEELBASE * direction)
      axleSpot(rear, x - HALF_WHEELBASE * direction)
      heading.copy(front).sub(rear).normalize()
      const { body, axles } = model
      body.position.copy(front).add(rear).multiplyScalar(0.5)
      body.rotation.set(Math.sin(x * 2.3) * SWAY, Math.atan2(-heading.z, heading.x), Math.asin(heading.y) + Math.sin(x * 3.1) * SWAY * 0.4)
      body.updateMatrixWorld()
      lamps.position.copy(body.position)
      lamps.rotation.copy(body.rotation)
      axles.forEach(axle => {
        axle.rotation.z = (-x * direction) / WHEEL_RADIUS
      })
      raisePole(direction)
    },
    driverSpot: target => target.copy(DRIVER_STAND as Vector3).applyMatrix4(model.body.matrixWorld),
    driverHeading: () => Math.atan2(heading.x, heading.z),
    handleSpot: (side, target) => toWorld(CONTROL_HANDLES[side], target),
    windscreenSpot: target => toWorld(WINDSCREEN, target),
    setGlassShare,
    setHasPassengers,
    setHasPaleWood,
    forward: target => target.copy(heading),
    advance: () => undefined,
    show() {
      const lampShare = carriage.visible ? MathUtils.smoothstep(ambience.sky.nightShare, 0.15, 0.5) : 0
      model.headlightLens.emissiveIntensity = 0.5 + lampShare * 7
      beam.intensity = lampShare * 260
      cabinLight.intensity = lampShare * 16
    },
    dispose() {
      model.dispose()
      beam.dispose()
      cabinLight.dispose()
    },
  }
}
