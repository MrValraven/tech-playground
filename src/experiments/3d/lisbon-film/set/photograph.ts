import { BackSide, BufferGeometry, Float32BufferAttribute, FrontSide, Group, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Quaternion, Vector3 } from 'three'
import { catchLanternLight } from '../../alfama-tram/lanternLight'
import type { Performer, Side } from '../cast/performer'
import type { FilmPart } from '../stage/filmPart'
import { cutPrintPaper, paintBackOfPrint } from './photograph/photoPaper'
import { PRINT, createPrintTarget, printPhotograph } from './photograph/printing'

export interface Photograph extends FilmPart {
  layOn: (x: number, y: number, z: number, turn: number) => void
  holdIn: (performer: Performer, side?: Side) => void
  turnFace: (share: number) => void
  hide: () => void
}

const GRIP = new Vector3(0, 0.072, 0.014)
const alongX = new Vector3(1, 0, 0)

function createPaper(front: Mesh['material'], back: Mesh['material']) {
  const geometry = cutPrintPaper()
  const sides = [new Mesh(geometry, front), new Mesh(geometry, back)]
  sides.forEach(side => {
    side.receiveShadow = true
  })
  sides[0].castShadow = true
  return { geometry, sides }
}

function createFirstFrameHook(develop: Mesh['onBeforeRender']) {
  const speck = new BufferGeometry()
  speck.setAttribute('position', new Float32BufferAttribute(new Float32Array(9), 3))
  const hook = new Mesh(speck, new MeshBasicMaterial({ colorWrite: false, depthWrite: false }))
  hook.frustumCulled = false
  hook.onBeforeRender = develop
  return hook
}

export function createPhotograph(): Photograph {
  const group = new Group()
  const print = createPrintTarget()
  const backTexture = paintBackOfPrint()
  const front = new MeshStandardMaterial({ map: print.texture, emissive: '#ffffff', emissiveMap: print.texture, emissiveIntensity: 0.09, side: FrontSide, alphaTest: 0.5, alphaToCoverage: true, roughness: 0.46, envMapIntensity: 0.7 })
  const back = new MeshStandardMaterial({ map: backTexture, side: BackSide, alphaTest: 0.5, alphaToCoverage: true, roughness: 0.86 })
  back.onBeforeCompile = shader => {
    shader.uniforms.printShape = { value: print.texture }
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D printShape;')
      .replace('#include <alphatest_fragment>', 'diffuseColor.a = texture2D(printShape, vec2(vMapUv.x, -vMapUv.y)).a;\n#include <alphatest_fragment>')
  }
  catchLanternLight(front)
  catchLanternLight(back)
  const { geometry, sides } = createPaper(front, back)
  geometry.computeBoundingBox()
  const curledRise = geometry.boundingBox?.max.y ?? 0
  const paper = new Group()
  paper.add(...sides)
  const rest = new Vector3()
  const restTurn = new Quaternion()
  const flip = new Quaternion()
  const upright = new Vector3(0, 1, 0)
  const palm = new Matrix4()
  const layInPalm = new Matrix4().makeRotationX(Math.PI / 2).setPosition(GRIP)
  let faceShare = 0
  let holder: { performer: Performer; side: Side } | null = null
  let isPrinted = false

  const hook = createFirstFrameHook(renderer => {
    if (isPrinted) return
    isPrinted = true
    printPhotograph(renderer, print)
  })
  group.add(paper, hook)

  const hide = () => {
    paper.visible = false
    holder = null
  }

  return {
    group,
    layOn(x, y, z, turn) {
      holder = null
      paper.visible = true
      rest.set(x, y, z)
      restTurn.setFromAxisAngle(upright, turn)
    },
    holdIn(performer, side = 'right') {
      paper.visible = true
      holder = { performer, side }
    },
    turnFace(share) {
      faceShare = Math.min(1, Math.max(0, share))
    },
    hide,
    reset() {
      hide()
      faceShare = 0
    },
    advance: () => undefined,
    show() {
      if (!paper.visible) return
      flip.setFromAxisAngle(alongX, faceShare * Math.PI)
      if (holder) {
        holder.performer.palmFrame(holder.side, palm)
        palm.multiply(layInPalm).decompose(paper.position, paper.quaternion, paper.scale)
        paper.quaternion.multiply(flip)
        return
      }
      paper.position.copy(rest)
      paper.position.y += Math.sin(faceShare * Math.PI) * PRINT.height * 0.56 + faceShare * curledRise
      paper.quaternion.copy(restTurn).multiply(flip)
    },
    dispose() {
      geometry.dispose()
      front.dispose()
      back.dispose()
      backTexture.dispose()
      print.dispose()
      hook.geometry.dispose()
      hook.material.dispose()
    },
  }
}
