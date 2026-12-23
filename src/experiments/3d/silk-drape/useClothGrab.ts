import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { Plane, Raycaster, Vector2, Vector3 } from 'three'
import type { Camera } from 'three'
import { pickCloth } from './clothPicking'
import type { ClothHit } from './clothPicking'
import type { ClothSession } from './clothSession'
import type { FormName } from './formFields'

const HIGHEST_REACH = 4.2
const WIDEST_REACH = 3.6

interface OrbitSwitch {
  enabled: boolean
}

function createGrabTool(session: ClothSession) {
  const raycaster = new Raycaster()
  const pointer = new Vector2()
  const dragPlane = new Plane()
  const planeNormal = new Vector3()
  const pullPoint = new Vector3()
  const hit: ClothHit = { point: -1, distance: Infinity }
  let isHoverStale = false
  let dragPointerId: number | null = null

  const aim = (event: PointerEvent, element: HTMLElement, camera: Camera) => {
    const bounds = element.getBoundingClientRect()
    pointer.set(
      ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
      1 - ((event.clientY - bounds.top) / bounds.height) * 2,
    )
    raycaster.setFromCamera(pointer, camera)
  }

  const pick = (form: FormName) => session.hasCloth() && pickCloth(session.paddedPoints, form, raycaster.ray, hit)

  const pull = () => {
    if (!raycaster.ray.intersectPlane(dragPlane, pullPoint)) return
    const reach = Math.hypot(pullPoint.x, pullPoint.z)
    const share = reach > WIDEST_REACH ? WIDEST_REACH / reach : 1
    session.send({
      type: 'pull',
      x: pullPoint.x * share,
      y: Math.min(Math.max(pullPoint.y, 0.03), HIGHEST_REACH),
      z: pullPoint.z * share,
    })
  }

  return {
    isDragging: () => dragPointerId !== null,
    press: (event: PointerEvent, element: HTMLElement, camera: Camera, form: FormName) => {
      if (event.button !== 0 || !event.isPrimary) return false
      aim(event, element, camera)
      if (!pick(form)) return false
      dragPointerId = event.pointerId
      element.setPointerCapture(event.pointerId)
      raycaster.ray.at(hit.distance, pullPoint)
      dragPlane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(planeNormal), pullPoint)
      session.send({ type: 'grab', point: hit.point })
      return true
    },
    move: (event: PointerEvent, element: HTMLElement, camera: Camera) => {
      aim(event, element, camera)
      if (dragPointerId === event.pointerId) pull()
      else isHoverStale = event.buttons === 0
    },
    letGo: (event: PointerEvent) => {
      if (dragPointerId !== event.pointerId) return false
      dragPointerId = null
      session.send({ type: 'release' })
      return true
    },
    refreshHover: (element: HTMLElement, form: FormName) => {
      if (!isHoverStale || dragPointerId !== null) return
      isHoverStale = false
      element.style.cursor = pick(form) ? 'grab' : 'default'
    },
  }
}

export function useClothGrab(session: ClothSession, form: FormName) {
  const getState = useThree(state => state.get)
  const tool = useMemo(() => createGrabTool(session), [session])

  useEffect(() => {
    const element = getState().gl.domElement
    const setOrbiting = (isEnabled: boolean) => {
      const controls = getState().controls as unknown as OrbitSwitch | null
      if (controls) controls.enabled = isEnabled
    }
    const handleDown = (event: PointerEvent) => {
      if (!tool.press(event, element, getState().camera, form)) return
      setOrbiting(false)
      element.style.cursor = 'grabbing'
    }
    const handleMove = (event: PointerEvent) => tool.move(event, element, getState().camera)
    const handleUp = (event: PointerEvent) => {
      if (!tool.letGo(event)) return
      setOrbiting(true)
      element.style.cursor = 'grab'
    }
    element.addEventListener('pointerdown', handleDown, { capture: true })
    element.addEventListener('pointermove', handleMove)
    element.addEventListener('pointerup', handleUp)
    element.addEventListener('pointercancel', handleUp)
    return () => {
      element.removeEventListener('pointerdown', handleDown, { capture: true })
      element.removeEventListener('pointermove', handleMove)
      element.removeEventListener('pointerup', handleUp)
      element.removeEventListener('pointercancel', handleUp)
      element.style.cursor = ''
      setOrbiting(true)
    }
  }, [getState, tool, form])

  useFrame(({ gl }) => tool.refreshHover(gl.domElement, form))
}
