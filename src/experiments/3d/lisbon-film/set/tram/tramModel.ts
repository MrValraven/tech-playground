import {
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SphereGeometry,
} from 'three'
import type { BufferGeometry, Material } from 'three'
import { finishes } from '../../../alfama-tram/finishes'
import { glowMaterial } from '../../../alfama-tram/glow'
import { DESTINATION, HEADLIGHT, createPassengerParts, createTramGlass, createTramParts, createWheelGeometry } from '../../../alfama-tram/tramBody'
import { tramSigns } from '../../../alfama-tram/tramSigns'
import { createControls } from './controls'

const WHEEL_LEVEL = 0.36
const AXLE_REACH = 1.45
const MARKER_X = 4.08
const BOTH_SIDES = [-1, 1] as const
const QUARTER_TURN = Math.PI / 2

export function createTramModel() {
  const headlightLens = new MeshStandardMaterial({ color: '#fffaf0', emissive: '#ffe3b0', emissiveIntensity: 0.4, roughness: 0.15 })
  const tailLens = new MeshStandardMaterial({ color: '#fffaf0', roughness: 0.15 })
  const leadingMarker = new MeshBasicMaterial({ color: '#5a0f0c' })
  const trailingMarker = new MeshBasicMaterial({ color: '#d8261a' })
  const glassMaterial = finishes.tramGlass.clone()
  const woodMaterial = finishes.tramWood.clone()
  const paints = { ...finishes, tramWood: woodMaterial }
  const geometries = new Set<BufferGeometry>()
  const body = new Group()

  const addMesh = (parent: Group, geometry: BufferGeometry, material: Material) => {
    geometries.add(geometry)
    const mesh = new Mesh(geometry, material)
    parent.add(mesh)
    return mesh
  }

  const addSolid = (parent: Group, geometry: BufferGeometry, material: Material) => {
    const mesh = addMesh(parent, geometry, material)
    mesh.castShadow = true
    mesh.receiveShadow = true
    return mesh
  }

  const addGroup = (turn: number) => {
    const turned = new Group()
    turned.rotation.y = turn
    body.add(turned)
    return turned
  }

  createTramParts({ hasDriver: false, hasPassengers: false }).forEach(({ finish, geometry }) => addSolid(body, geometry, paints[finish]))
  const passengers = new Group()
  body.add(passengers)
  createPassengerParts().forEach(({ finish, geometry }) => addSolid(passengers, geometry, paints[finish]))
  createControls().forEach(({ finish, geometry }) => addSolid(body, geometry, paints[finish]))
  const glass = addMesh(body, createTramGlass(), glassMaterial)
  glass.renderOrder = 2

  const wheelParts = createWheelGeometry()
  const axles = BOTH_SIDES.map(end => {
    const axle = new Group()
    axle.position.set(end * AXLE_REACH, WHEEL_LEVEL, 0)
    wheelParts.forEach(({ finish, geometry }) => addSolid(axle, geometry, paints[finish]))
    body.add(axle)
    return axle
  })

  const destinationBoard = new PlaneGeometry(DESTINATION.width, DESTINATION.height)
  const smallNumber = new PlaneGeometry(0.36, 0.18)
  const largeNumber = new PlaneGeometry(0.62, 0.31)
  const routeBoard = new PlaneGeometry(2.05, 0.3)
  const nameBoard = new PlaneGeometry(1.95, 0.38)
  const lens = new SphereGeometry(0.185, 28, 18)
  const marker = new SphereGeometry(0.055, 16, 12)

  for (const end of BOTH_SIDES) {
    const face = addGroup(end * QUARTER_TURN)
    addMesh(face, destinationBoard, tramSigns.destination).position.set(0, DESTINATION.y, DESTINATION.x + 0.045)
    addMesh(face, smallNumber, tramSigns.fleetNumber).position.set(0.34, 1.22, 4.115)
    const lamp = addMesh(face, lens, end === 1 ? headlightLens : tailLens)
    lamp.position.set(0, HEADLIGHT.y, HEADLIGHT.x + 0.015)
    lamp.scale.z = 0.35
    for (const side of BOTH_SIDES) {
      const light = addMesh(face, marker, end === 1 ? leadingMarker : trailingMarker)
      light.position.set(side * 0.57, 0.86, MARKER_X)
      light.scale.z = 0.5
    }
  }
  for (const side of BOTH_SIDES) {
    const flank = addGroup(side === 1 ? 0 : Math.PI)
    addMesh(flank, routeBoard, tramSigns.sideRoute).position.set(0, 2.53, 1.172)
    addMesh(flank, nameBoard, tramSigns.operatorName).position.set(0, 1.02, 1.17)
    addMesh(flank, largeNumber, tramSigns.fleetNumber).position.set(-2.25, 1.02, 1.17)
  }

  const halo = addMesh(body, new PlaneGeometry(), glowMaterial)
  halo.position.set(HEADLIGHT.x + 0.35, HEADLIGHT.y, 0)
  halo.scale.setScalar(2.6)
  halo.renderOrder = 5
  halo.frustumCulled = false

  const pole = new Group()
  addSolid(pole, new CylinderGeometry(0.022, 0.04, 1, 10).rotateX(QUARTER_TURN).translate(0, 0, 0.5), finishes.tramIron)
  const shoe = addMesh(new Group(), new SphereGeometry(0.07, 14, 10), finishes.brass)

  return {
    body,
    passengers,
    axles,
    pole,
    shoe,
    headlightLens,
    glassMaterial,
    woodMaterial,
    dispose() {
      geometries.forEach(geometry => geometry.dispose())
      for (const material of [headlightLens, tailLens, leadingMarker, trailingMarker, glassMaterial, woodMaterial]) material.dispose()
    },
  }
}
