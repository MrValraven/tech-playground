import { BatchedMesh, Color, Vector4 } from 'three'
import type { ColorRepresentation, Matrix4 } from 'three'
import { createPaintMaterial } from './paintKit'
import type { PaintedModel } from './paintKit'

export function createFleet<ModelName extends string>(models: Record<ModelName, () => PaintedModel>, capacity: number) {
  const names = Object.keys(models) as ModelName[]
  const painted = names.map(name => models[name]())
  const vertexCount = painted.flatMap(({ detailed, shadowCaster }) => [detailed, shadowCaster]).reduce((sum, { attributes }) => sum + attributes.position.count, 0)
  const mesh = new BatchedMesh(capacity, vertexCount, 0, createPaintMaterial())
  mesh.sortObjects = false
  mesh.frustumCulled = false
  mesh.castShadow = true
  mesh.receiveShadow = true
  const detailedIds = painted.map(({ detailed }) => mesh.addGeometry(detailed))
  const shadowIds = painted.map(({ shadowCaster }) => mesh.addGeometry(shadowCaster))
  painted.forEach(({ detailed, shadowCaster }) => {
    detailed.dispose()
    shadowCaster.dispose()
  })
  const instances: { instance: number; model: number }[] = []
  const wear = (geometryIds: number[]) => instances.forEach(({ instance, model }) => mesh.setGeometryIdAt(instance, geometryIds[model]))
  const gatherShadows = mesh.onBeforeShadow.bind(mesh)
  mesh.onBeforeShadow = (...pass) => {
    wear(shadowIds)
    gatherShadows(...pass)
  }
  mesh.onAfterShadow = () => wear(detailedIds)
  const paint = new Color()
  const livery = new Vector4()

  return {
    mesh,
    add(name: ModelName, color: ColorRepresentation = '#ffffff', matrix?: Matrix4) {
      const model = names.indexOf(name)
      if (model < 0) throw new Error(`Alfama riverside: there is no model called ${name} in the fleet.`)
      const instance = mesh.addInstance(detailedIds[model])
      instances.push({ instance, model })
      paint.set(color)
      mesh.setColorAt(instance, livery.set(paint.r, paint.g, paint.b, 0))
      if (matrix) mesh.setMatrixAt(instance, matrix)
      return instance
    },
    brake(instance: number, strength: number) {
      mesh.getColorAt(instance, livery)
      if (Math.abs(livery.w - strength) < 0.004) return
      livery.w = strength
      mesh.setColorAt(instance, livery)
    },
    dispose() {
      mesh.dispose()
      mesh.material.dispose()
    },
  }
}
