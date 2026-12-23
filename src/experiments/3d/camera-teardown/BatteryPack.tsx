import { useEffect, useMemo } from 'react'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { createBatteryTexture } from './engravings'
import { createPrintedMaterial, finishes } from './finishes'

export default function BatteryPack() {
  const geometry = useMemo(() => new RoundedBoxGeometry(3.2, 4, 1.1, 5, 0.16), [])
  const labelMaterial = useMemo(() => createPrintedMaterial(createBatteryTexture(), 0.42), [])

  useEffect(
    () => () => {
      labelMaterial.map?.dispose()
      labelMaterial.dispose()
    },
    [labelMaterial]
  )

  return (
    <group position-z={0.2}>
      <mesh castShadow receiveShadow geometry={geometry} material={finishes.chipBlack} />
      {[0, Math.PI].map(turn => (
        <group key={turn} rotation-y={turn}>
          <mesh receiveShadow position-z={0.553} material={labelMaterial}>
            <planeGeometry args={[2.86, 3.575]} />
          </mesh>
        </group>
      ))}
      {[-0.9, -0.3, 0.3, 0.9].map(x => (
        <mesh key={x} position={[x, 2, 0.1]} material={finishes.gold}>
          <boxGeometry args={[0.34, 0.03, 0.5]} />
        </mesh>
      ))}
    </group>
  )
}
