import { DoubleSide, Group, Mesh, MeshStandardMaterial } from 'three'
import { createFlutterShadow, letFlutter } from './flutter'
import { castButtons, cutJacket } from './jacketPieces'
import { jacketSwayAngle } from './jacketSway'
import { movedPoint } from './lineShape'
import type { LineMotion } from './lineShape'
import { PEG_PLACES } from './pegs'
import { joined } from './shapeTools'
import { terraceTextures } from './terraceFinishes'

const PLACE = (PEG_PLACES.jacketLeft + PEG_PLACES.jacketRight) / 2

export function createHangingJacket() {
  const group = new Group()
  const cloth = letFlutter(new MeshStandardMaterial({ vertexColors: true, map: terraceTextures.twill, bumpMap: terraceTextures.twillRelief, bumpScale: 0.5, roughness: 0.86, side: DoubleSide }))
  const brass = letFlutter(new MeshStandardMaterial({ vertexColors: true, color: '#f2c665', roughness: 0.26, metalness: 1 }))
  const shadow = createFlutterShadow()
  const parts = [new Mesh(joined(cutJacket()), cloth), new Mesh(joined(castButtons()), brass)]
  for (const mesh of parts) {
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.customDepthMaterial = shadow
    group.add(mesh)
  }

  return {
    group,
    show(motion: LineMotion, seconds: number, breeze: number) {
      movedPoint(PLACE, motion, group.position)
      const gust = 0.6 + 0.4 * Math.sin(seconds * 0.71 + 1.1)
      group.rotation.set(breeze * (0.05 + gust * 0.09 * Math.sin(seconds * 1.9)), Math.PI + breeze * 0.07 * Math.sin(seconds * 1.3 + 0.7), breeze * 0.018 * Math.sin(seconds * 1.6) - jacketSwayAngle())
    },
    dispose() {
      parts.forEach(({ geometry }) => geometry.dispose())
      cloth.dispose()
      brass.dispose()
      shadow.dispose()
    },
  }
}
