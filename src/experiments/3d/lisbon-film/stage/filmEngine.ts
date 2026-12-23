import { MathUtils, PerspectiveCamera, Vector3 } from 'three'
import type { Scene, WebGLRenderer } from 'three'
import { ambience } from '../../alfama-tram/ambience'
import { createBackdrop } from '../light/backdrop'
import { createFilmLight } from '../light/filmLight'
import { createLens } from '../light/lens'
import type { CameraPose, LightPlan, Shot } from '../screenplay/shot'
import { shotAt, shots } from '../screenplay/shots'
import { createFilmWorld } from './filmWorld'

export const PICTURE_ASPECT = 2

const SENSOR_HEIGHT = 18
const STEP = 1 / 60
const LONGEST_CATCH_UP = 0.5
const BREEZE = 0.45
const DEFAULT_PREROLL = 0.5
const SAMPLED_HOURS = 6

export function createFilmEngine() {
  const world = createFilmWorld()
  const light = createFilmLight()
  const backdrop = createBackdrop()
  const lens = createLens()
  const pose: CameraPose = { position: new Vector3(), target: new Vector3(), focalLength: 50, focusDistance: 10, aperture: 0, fade: 0 }
  const freeView: { pose: Partial<CameraPose> | null; light: Partial<LightPlan> | null } = { pose: null, light: null }
  let lightPlan: LightPlan = { hour: 6.3 }
  let shownTime = 0
  let playedShot: Shot | null = null
  let actedSeconds = 0
  let rehearsedShots = 0
  const openings = new Map<Shot, () => void>()

  const actUntil = (shot: Shot, seconds: number) => {
    while (seconds - actedSeconds > 0.0001) {
      const frameTime = Math.min(STEP, seconds - actedSeconds)
      actedSeconds += frameTime
      shot.act?.(world, actedSeconds, frameTime)
      world.advance(frameTime)
    }
  }

  const lightAt = ({ light: lighting }: Shot, seconds: number) => (typeof lighting === 'function' ? lighting(seconds, world, pose) : lighting)

  const settleInto = (shot: Shot) => {
    const prerollSeconds = shot.prerollSeconds ?? DEFAULT_PREROLL
    actedSeconds = -prerollSeconds
    world.reset()
    world.river.sailTo(shot.from + actedSeconds)
    shot.begin?.(world)
    actUntil(shot, 0)
    openings.set(shot, world.remember())
  }

  const recallOpening = (shot: Shot, restore: () => void) => {
    world.reset()
    world.river.sailTo(shot.from)
    shot.begin?.(world)
    shot.act?.(world, 0, STEP)
    world.advanceForgetful(STEP)
    restore()
    actedSeconds = 0
  }

  const cutTo = (shot: Shot) => {
    playedShot = shot
    const restore = openings.get(shot)
    if (restore) recallOpening(shot, restore)
    else settleInto(shot)
  }

  const frameShot = (shot: Shot, seconds: number, camera: PerspectiveCamera) => {
    pose.fade = 0
    shot.frame(pose, seconds, world)
    if (freeView.pose) {
      const { position, target, ...lensSettings } = freeView.pose
      Object.assign(pose, lensSettings)
      if (position) pose.position.copy(position)
      if (target) pose.target.copy(target)
    }
    camera.position.copy(pose.position)
    camera.lookAt(pose.target)
    camera.near = 0.08
    camera.far = 1600
    camera.fov = MathUtils.radToDeg(2 * Math.atan(SENSOR_HEIGHT / 2 / pose.focalLength))
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }

  const update = (time: number, scene: Scene, renderer: WebGLRenderer, camera: PerspectiveCamera) => {
    const shot = shotAt(time)
    const seconds = time - shot.from
    if (shot !== playedShot || seconds < actedSeconds - 0.0001 || seconds - actedSeconds > LONGEST_CATCH_UP) cutTo(shot)
    actUntil(shot, seconds)
    ambience.wetness.value = 0
    ambience.breeze.value = BREEZE
    ambience.elapsed.value = time
    ambience.gustPhase.value = time * (0.5 + BREEZE * 1.1)
    shownTime = time
    frameShot(shot, seconds, camera)
    lightPlan = { ...lightAt(shot, seconds), ...freeView.light }
    light.apply(scene, renderer, lightPlan)
    world.show()
    backdrop.update(scene, time)
  }

  return {
    world,
    pose,
    freeView,
    shots,
    lights: light.parts,
    backdrop: backdrop.group,
    update,
    hasRehearsed: () => rehearsedShots >= shots.length,
    rehearseNextShot(scene: Scene, renderer: WebGLRenderer, camera: PerspectiveCamera) {
      const shot = shots[rehearsedShots]
      for (let sample = 0; sample <= SAMPLED_HOURS; sample++) light.prepare(renderer, lightAt(shot, ((shot.to - shot.from) * sample) / SAMPLED_HOURS))
      update(shot.from, scene, renderer, camera)
      rehearsedShots += 1
    },
    render(scene: Scene, renderer: WebGLRenderer, camera: PerspectiveCamera) {
      lens.render(renderer, scene, camera, pose, lightPlan, shownTime)
    },
    dispose() {
      lens.dispose()
      backdrop.dispose()
      world.dispose()
      light.dispose()
    },
  }
}

export type FilmEngine = ReturnType<typeof createFilmEngine>
