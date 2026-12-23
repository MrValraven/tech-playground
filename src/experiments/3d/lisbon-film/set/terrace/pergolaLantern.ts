import { CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SphereGeometry, TorusGeometry, Vector3 } from 'three'
import type { BufferGeometry, Material } from 'three'
import { ambience } from '../../../alfama-tram/ambience'
import { glowMaterial } from '../../../alfama-tram/glow'
import { clamp, shareOf } from '../../screenplay/easing'
import { atBar } from '../../screenplay/timing'

export const LANTERN_SPOT = new Vector3(17.15, 8.2, 4.75)
export const LAMP_COMES_ON = 1.5

const BEAM_HEIGHT = 8.94
const GLOW_SIZE = 1.7
const UNLIT_GLASS = 0.2
const LIT_FROM = atBar(21) + LAMP_COMES_ON
const LIT_UNTIL = atBar(32) - 0.01

export function lampShareAt(filmTime: number) {
  if (filmTime > LIT_UNTIL) return 0
  const seconds = filmTime - LIT_FROM
  const spark = shareOf(seconds, 0, 0.06) * 0.6 - shareOf(seconds, 0.1, 0.16) * 0.45
  return clamp(spark + shareOf(seconds, 0.26, 0.6) * 0.85, 0, 1)
}

function hang(group: Group, geometry: BufferGeometry, material: Material, height: number) {
  const piece = new Mesh(geometry, material)
  piece.position.y = height
  group.add(piece)
  return piece
}

export function createPergolaLantern() {
  const lantern = new Group()
  lantern.name = 'pergola lantern'
  lantern.position.copy(LANTERN_SPOT)
  const iron = new MeshStandardMaterial({ color: '#23272b', roughness: 0.55, metalness: 0.4 })
  const glass = new MeshBasicMaterial({ color: '#ffc27a' })
  const glow = glowMaterial.clone()
  const cordLength = BEAM_HEIGHT - LANTERN_SPOT.y - 0.16
  hang(lantern, new CylinderGeometry(0.004, 0.004, cordLength, 6), iron, 0.16 + cordLength / 2)
  hang(lantern, new TorusGeometry(0.022, 0.005, 8, 20), iron, 0.165)
  hang(lantern, new CylinderGeometry(0.02, 0.092, 0.05, 20), iron, 0.12)
  hang(lantern, new CylinderGeometry(0.078, 0.07, 0.018, 20), iron, -0.094)
  const flame = hang(lantern, new SphereGeometry(0.075, 24, 16).scale(1, 1.2, 1), glass, 0.005)
  for (let bar = 0; bar < 4; bar++) {
    const angle = (bar / 4) * Math.PI * 2 + 0.4
    const upright = hang(lantern, new CylinderGeometry(0.004, 0.004, 0.19, 6), iron, 0.005)
    upright.position.x = Math.cos(angle) * 0.08
    upright.position.z = Math.sin(angle) * 0.08
  }
  const halo = hang(lantern, new PlaneGeometry(), glow, 0)
  halo.scale.setScalar(GLOW_SIZE)
  halo.renderOrder = 5
  halo.frustumCulled = false
  const litGlass = glass.color.clone().multiplyScalar(2.4)
  const darkGlass = glass.color.clone().multiplyScalar(UNLIT_GLASS)
  flame.frustumCulled = false
  flame.onBeforeRender = () => {
    const share = lampShareAt(ambience.elapsed.value)
    glass.color.lerpColors(darkGlass, litGlass, share)
    glow.uniforms.lampShare.value = share
  }
  return {
    group: lantern,
    dispose() {
      for (const { geometry } of lantern.children as Mesh[]) geometry.dispose()
      for (const material of [iron, glass, glow]) material.dispose()
    },
  }
}
