import type { BufferGeometry, Material } from 'three'

interface CarvedProps {
  geometry: BufferGeometry
  material: Material
}

export default function Carved({ geometry, material }: CarvedProps) {
  return <mesh castShadow receiveShadow geometry={geometry} material={material} />
}
