import {
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  DepthTexture,
  HalfFloatType,
  Matrix4,
  Mesh,
  NearestFilter,
  OrthographicCamera,
  Points,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  UnsignedIntType,
  Vector2,
  Vector3,
  WebGLRenderTarget,
} from 'three'
import type { IUniform, Object3D, Texture, WebGLRenderer } from 'three'
import { assembleFlowers } from './assembly'
import type { Assembly, PlacedFlower, VertexBatch } from './assembly'
import { BloomTable } from './bloomTable'
import {
  createDepthMaterial,
  createDewMaterial,
  createGatherMaterial,
  createGroundShadowMaterial,
  createSharedUniforms,
  createSurfaceMaterial,
  OCCLUSION_TABLE_WIDTH,
  SHADOW_SPAN,
} from './materials'
import type { SharedUniforms, VertexKind } from './materials'
import { createNoiseTexture } from './noiseTexture'
import { PANEL_EDGE_GLSL } from './panelEdgeGlsl'

const BAKE_DIRECTIONS = 72
const BAKE_DEPTH_SIZE = 1024

function createDepthTarget(size: number) {
  const target = new WebGLRenderTarget(size, size, { minFilter: NearestFilter, magFilter: NearestFilter })
  target.depthTexture = new DepthTexture(size, size, UnsignedIntType)
  target.depthTexture.minFilter = NearestFilter
  target.depthTexture.magFilter = NearestFilter
  return target
}

function sphereDirection(index: number) {
  const height = 1 - ((index + 0.5) / BAKE_DIRECTIONS) * 2
  const around = index * 2.399963
  const ring = Math.sqrt(1 - height * height)
  return new Vector3(Math.cos(around) * ring, height, Math.sin(around) * ring)
}

interface OcclusionBake {
  blooms: BloomTable
  target: WebGLRenderTarget
}

export interface StageOptions {
  flowers: PlacedFlower[]
  centre: Vector3
  reach: number
  shadowSize: number
  cardFace: Texture | null
  hasGround: boolean
}

export class Stage {
  readonly scene = new Scene()
  readonly shared: SharedUniforms = createSharedUniforms()
  readonly blooms: BloomTable
  readonly assembly: Assembly
  private readonly shadowScene = new Scene()
  private readonly gatherScene = new Scene()
  private readonly lightCamera: OrthographicCamera
  private readonly shadowTarget: WebGLRenderTarget
  private readonly bakes: OcclusionBake[]
  private readonly bakeDepth = createDepthTarget(BAKE_DEPTH_SIZE)
  private readonly lightMatrix: IUniform<Matrix4> = { value: new Matrix4() }
  private readonly gatherDirection: IUniform<Vector3> = { value: new Vector3() }
  private readonly centre: Vector3
  private bakedDirections = 0

  constructor(options: StageOptions) {
    const { flowers, centre, reach } = options
    this.centre = centre
    this.assembly = assembleFlowers(flowers)
    this.blooms = new BloomTable(flowers.length)
    const openBlooms = new BloomTable(flowers.length)
    const closedBlooms = new BloomTable(flowers.length)
    flowers.forEach((flower, index) => {
      const rest = { matrix: flower.matrix, flutter: 0, seed: flower.seed, attachment: flower.isLoose ? 0 : 1 }
      openBlooms.write(index, { ...rest, openness: flower.fullness })
      closedBlooms.write(index, { ...rest, openness: 0 })
      this.blooms.write(index, { ...rest, openness: 0 })
    })
    openBlooms.commit()
    closedBlooms.commit()
    this.blooms.commit()
    this.lightCamera = new OrthographicCamera(-reach, reach, reach, -reach, 0, SHADOW_SPAN)
    this.shadowTarget = createDepthTarget(options.shadowSize)
    const rows = Math.max(1, Math.ceil(this.assembly.bakedVertexCount / OCCLUSION_TABLE_WIDTH))
    const createOcclusionTarget = () =>
      new WebGLRenderTarget(OCCLUSION_TABLE_WIDTH, rows, {
        type: HalfFloatType,
        format: RGBAFormat,
        minFilter: NearestFilter,
        magFilter: NearestFilter,
        depthBuffer: false,
      })
    const openBake = { blooms: openBlooms, target: createOcclusionTarget() }
    const closedBake = { blooms: closedBlooms, target: createOcclusionTarget() }
    this.bakes = [openBake, closedBake]
    this.shared.petalTable.value = this.assembly.petalTable
    this.shared.bloomTable.value = this.blooms.texture
    this.shared.noiseTable.value = createNoiseTexture()
    this.shared.cardFace.value = options.cardFace
    this.shared.occlusionTable.value = openBake.target.texture
    this.shared.budOcclusionTable.value = closedBake.target.texture
    this.shared.shadowDepth.value = this.shadowTarget.depthTexture
    const gather = {
      lightMatrix: this.lightMatrix,
      lightDirection: this.gatherDirection,
      gatherDepth: { value: this.bakeDepth.depthTexture },
      occlusionSize: { value: new Vector2(OCCLUSION_TABLE_WIDTH, rows) },
    }
    const addBatch = (kind: VertexKind, batch: VertexBatch) => {
      const range = [batch.bakeStart, batch.bakeStride] as const
      const surface = new Mesh(batch.geometry, createSurfaceMaterial(kind, this.shared, ...range))
      const caster = new Mesh(batch.geometry, createDepthMaterial(kind, this.shared, ...range, this.lightMatrix))
      const gatherer = new Points(batch.points, createGatherMaterial(kind, this.shared, ...range, gather))
      this.scene.add(surface)
      this.shadowScene.add(caster)
      this.gatherScene.add(gatherer)
    }
    this.assembly.petals.forEach((batch) => addBatch('petal', batch))
    if (this.assembly.solids.bakeStride > 0) addBatch('solid', this.assembly.solids)
    if (this.assembly.dew.attributes.drop.count > 0) {
      this.scene.add(new Mesh(this.assembly.dew, createDewMaterial(this.shared)))
    }
    if (options.hasGround) {
      const ground = new Mesh(new CircleGeometry(6, 48).rotateX(-Math.PI / 2), createGroundShadowMaterial(this.shared))
      ground.renderOrder = -1
      this.scene.add(ground)
    }
    this.scene.add(createBackdrop())
    this.freezeTransforms(this.scene)
    this.freezeTransforms(this.shadowScene)
    this.freezeTransforms(this.gatherScene)
  }

  get isBaked() {
    return this.bakedDirections >= BAKE_DIRECTIONS
  }

  bake(renderer: WebGLRenderer, directionsPerStep: number) {
    if (this.isBaked) return
    const { shared } = this
    const liveTurn = shared.turn.value
    const livePhaseStrength = shared.breezeStrength.value
    const wasAutoClearing = renderer.autoClear
    shared.turn.value = new Matrix4()
    shared.breezeStrength.value = 0
    renderer.autoClear = false
    if (this.bakedDirections === 0) {
      renderer.setClearColor(0x000000, 0)
      for (const { target } of this.bakes) {
        renderer.setRenderTarget(target)
        renderer.clear()
      }
    }
    const lastDirection = Math.min(BAKE_DIRECTIONS, this.bakedDirections + directionsPerStep)
    for (; this.bakedDirections < lastDirection; this.bakedDirections++) {
      const direction = sphereDirection(this.bakedDirections)
      this.gatherDirection.value.copy(direction)
      this.aimLight(direction)
      for (const { blooms, target } of this.bakes) {
        shared.bloomTable.value = blooms.texture
        renderer.setRenderTarget(this.bakeDepth)
        renderer.clear()
        renderer.render(this.shadowScene, this.lightCamera)
        renderer.setRenderTarget(target)
        renderer.render(this.gatherScene, this.lightCamera)
      }
    }
    renderer.setRenderTarget(null)
    renderer.autoClear = wasAutoClearing
    shared.turn.value = liveTurn
    shared.breezeStrength.value = livePhaseStrength
    shared.bloomTable.value = this.blooms.texture
  }

  castShadows(renderer: WebGLRenderer) {
    this.aimLight(this.shared.keyDirection.value)
    this.shared.shadowMatrix.value
      .makeTranslation(0.5, 0.5, 0.5)
      .multiply(new Matrix4().makeScale(0.5, 0.5, 0.5))
      .multiply(this.lightMatrix.value)
    renderer.setRenderTarget(this.shadowTarget)
    renderer.clear()
    renderer.render(this.shadowScene, this.lightCamera)
    renderer.setRenderTarget(null)
  }

  dispose() {
    this.shadowTarget.dispose()
    this.bakeDepth.dispose()
    this.bakes.forEach(({ target }) => target.dispose())
    this.assembly.petalTable.dispose()
    for (const scene of [this.scene, this.shadowScene, this.gatherScene]) {
      scene.traverse((object) => {
        if (object instanceof Mesh || object instanceof Points) {
          object.geometry.dispose()
          if (object.material instanceof ShaderMaterial) object.material.dispose()
        }
      })
    }
  }

  private aimLight(direction: Vector3) {
    this.lightCamera.position.copy(this.centre).addScaledVector(direction, SHADOW_SPAN / 2)
    this.lightCamera.up.set(0, Math.abs(direction.y) > 0.95 ? 0 : 1, Math.abs(direction.y) > 0.95 ? 1 : 0)
    this.lightCamera.lookAt(this.centre)
    this.lightCamera.updateMatrixWorld()
    this.lightMatrix.value.multiplyMatrices(this.lightCamera.projectionMatrix, this.lightCamera.matrixWorldInverse)
  }

  private freezeTransforms(root: Object3D) {
    root.traverse((object) => {
      object.frustumCulled = false
      object.updateMatrixWorld()
      object.matrixAutoUpdate = false
    })
  }
}

function createBackdrop() {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
  const material = new ShaderMaterial({
    vertexShader: `
      varying vec2 vScreen;
      void main() {
        vScreen = position.xy * 0.5 + 0.5;
        gl_Position = vec4(position.xy, 0.9999, 1.0);
      }
    `,
    fragmentShader: `
      ${PANEL_EDGE_GLSL}
      varying vec2 vScreen;
      void main() {
        vec3 crown = vec3(0.85, 0.755, 0.74);
        vec3 heart = vec3(0.94, 0.86, 0.825);
        vec3 floorTone = vec3(0.925, 0.835, 0.80);
        vec3 tone = mix(floorTone, heart, smoothstep(0.05, 0.4, vScreen.y));
        tone = mix(tone, crown, smoothstep(0.35, 1.1, vScreen.y));
        float glow = exp(-dot(vScreen - vec2(0.3, 0.62), (vScreen - vec2(0.3, 0.62)) * vec2(3.0, 5.0)));
        tone += vec3(0.075, 0.06, 0.045) * glow;
        vec2 fromCentre = (vScreen - vec2(0.5, 0.48)) * vec2(0.9, 1.0);
        tone *= 1.0 - dot(fromCentre, fromCentre) * 0.22;
        vec3 pageTone = vec3(0.8627, 0.7725, 0.7333);
        float nearTop = smoothstep(0.78, 0.995, vScreen.y);
        tone = mix(tone, pageTone, max(nearTop, nearPanelEdge(vScreen)));
        float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
        gl_FragColor = vec4(tone + grain / 160.0, 1.0);
      }
    `,
    depthTest: false,
    depthWrite: false,
  })
  const backdrop = new Mesh(geometry, material)
  backdrop.renderOrder = -2
  return backdrop
}
