import { useEffect, useMemo } from 'react'
import { SPHERE_HEIGHT, SPHERE_RADIUS } from './formFields'
import type { FormName } from './formFields'
import Carved from './Carved'
import Bust from './Bust'
import {
  createColumnGeometries,
  createPlinthGeometries,
  createSocleGeometry,
  createVaseGeometry,
} from './formGeometry'
import RisingForm from './RisingForm'
import { stones } from './stone'

function createFormGeometries() {
  return {
    plinth: createPlinthGeometries(),
    column: createColumnGeometries(),
    vase: createVaseGeometry(),
    socle: createSocleGeometry(),
  }
}

export default function Forms({ form }: { form: FormName }) {
  const geometries = useMemo(() => createFormGeometries(), [])

  useEffect(
    () => () => {
      for (const geometry of Object.values(geometries).flat()) geometry.dispose()
    },
    [geometries],
  )

  return (
    <>
      <RisingForm isChosen={form === 'sphere'}>
        {geometries.plinth.map(geometry => (
          <Carved key={geometry.uuid} geometry={geometry} material={stones.travertine} />
        ))}
        <mesh castShadow receiveShadow position-y={SPHERE_HEIGHT} material={stones.portoro}>
          <sphereGeometry args={[SPHERE_RADIUS, 128, 96]} />
        </mesh>
      </RisingForm>
      <RisingForm isChosen={form === 'vase'}>
        {geometries.column.map(geometry => (
          <Carved key={geometry.uuid} geometry={geometry} material={stones.travertine} />
        ))}
        <Carved geometry={geometries.vase} material={stones.rosso} />
      </RisingForm>
      <RisingForm isChosen={form === 'bust'}>
        {geometries.plinth.map(geometry => (
          <Carved key={geometry.uuid} geometry={geometry} material={stones.travertine} />
        ))}
        <Carved geometry={geometries.socle} material={stones.portoro} />
        <Bust />
      </RisingForm>
    </>
  )
}
