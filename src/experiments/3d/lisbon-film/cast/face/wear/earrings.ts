import { Mesh, MeshStandardMaterial, SphereGeometry, TorusGeometry } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { catchLanternLight } from '../../../../alfama-tram/lanternLight'
import type { Point } from '../sculpt/forms'

const GIRTH_SHARE = 0.15

export function createGold() {
  const gold = new MeshStandardMaterial({ color: '#d9a441', metalness: 1, roughness: 0.24, envMapIntensity: 1.5, emissive: '#3a2206', emissiveIntensity: 0.18 })
  catchLanternLight(gold)
  return gold
}

const hang = ([x, y, z]: Point, radius: number) =>
  new TorusGeometry(radius, radius * GIRTH_SHARE, 7, 32).rotateY(1.05 * Math.sign(x)).translate(x + radius * 0.34 * Math.sign(x), y - radius * 0.86, z)

export function createEarrings(lobes: readonly Point[], gold: MeshStandardMaterial, hoopRadius: number) {
  const pieces = lobes.flatMap(lobe => {
    const [x, y, z] = lobe
    return [hang(lobe, hoopRadius), new SphereGeometry(0.0075, 12, 8).translate(x + 0.014 * Math.sign(x), y + 0.004, z + 0.006)]
  })
  const geometry = mergeGeometries(pieces)
  pieces.forEach(piece => piece.dispose())
  return new Mesh(geometry, gold)
}
