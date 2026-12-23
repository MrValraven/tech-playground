import { CanvasTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RGBAFormat, RepeatWrapping, UnsignedByteType } from 'three'
import type { FabricName } from './fabrics'

const PATTERN_SIZE = 2048
const FIRST_INK = '#ff0000'
const SECOND_INK = '#00ff00'
const WOVEN_FIGURE = '#0000ff'

type Painter = (context: CanvasRenderingContext2D) => void

function strokeSquare(context: CanvasRenderingContext2D, inset: number, width: number, color: string) {
  context.strokeStyle = color
  context.lineWidth = width
  context.strokeRect(inset, inset, PATTERN_SIZE - inset * 2, PATTERN_SIZE - inset * 2)
}

function placeAt(context: CanvasRenderingContext2D, x: number, y: number, turn: number, scale: number, paint: () => void) {
  context.save()
  context.translate(x, y)
  context.rotate(turn)
  context.scale(scale, scale)
  paint()
  context.restore()
}

function ginkgoEdge(angle: number) {
  const notch = 0.34 * Math.exp(-((angle / 0.085) ** 2))
  return 100 * (1 - notch + 0.028 * Math.sin(angle * 11) + 0.018 * Math.cos(angle * 23) - 0.06 * angle * angle)
}

function paintGinkgoLeaf(context: CanvasRenderingContext2D, fill: string, vein: string, veinCount = 23, veinWidth = 1.5) {
  const spread = 1.12
  context.beginPath()
  context.moveTo(0, 0)
  context.quadraticCurveTo(-34, -20, Math.sin(-spread) * ginkgoEdge(-spread), -Math.cos(spread) * ginkgoEdge(-spread))
  for (let step = 0; step <= 80; step++) {
    const angle = -spread + (step / 80) * spread * 2
    context.lineTo(Math.sin(angle) * ginkgoEdge(angle), -Math.cos(angle) * ginkgoEdge(angle))
  }
  context.quadraticCurveTo(34, -20, 0, 0)
  context.fillStyle = fill
  context.fill()
  context.strokeStyle = vein
  context.lineCap = 'round'
  context.lineWidth = veinWidth
  for (let index = 0; index < veinCount; index++) {
    const angle = (index / (veinCount - 1) - 0.5) * 1.96
    const reach = ginkgoEdge(angle) * (index % 2 === 0 ? 0.92 : 0.8)
    context.beginPath()
    context.moveTo(Math.sin(angle) * 14, -Math.cos(angle) * 14)
    context.quadraticCurveTo(
      Math.sin(angle * 0.8) * reach * 0.55,
      -Math.cos(angle * 0.8) * reach * 0.55,
      Math.sin(angle) * reach,
      -Math.cos(angle) * reach,
    )
    context.stroke()
  }
  context.strokeStyle = fill
  context.lineWidth = 4.5
  context.beginPath()
  context.moveTo(0, -6)
  context.bezierCurveTo(2, 22, -4, 44, 12, 70)
  context.stroke()
}

const paintSilk: Painter = context => {
  const centre = PATTERN_SIZE / 2
  const border = 262
  const fieldStep = 188
  context.save()
  context.beginPath()
  context.rect(border, border, PATTERN_SIZE - border * 2, PATTERN_SIZE - border * 2)
  context.clip()
  for (let row = -5; row <= 5; row++) {
    for (let column = -5; column <= 5; column++) {
      const x = centre + (column + (row % 2 === 0 ? 0 : 0.5)) * fieldStep
      const y = centre + row * fieldStep * 0.87
      const isPrinted = (((column * 2 + row * 3) % 5) + 5) % 5 === 0
      const turn = Math.PI * 0.5 * (((column + row * 2) % 4) + 4) + 0.5
      placeAt(context, x, y, turn, isPrinted ? 0.86 : 0.8, () =>
        isPrinted
          ? paintGinkgoLeaf(context, FIRST_INK, SECOND_INK)
          : paintGinkgoLeaf(context, WOVEN_FIGURE, '#000000', 9, 4),
      )
    }
  }
  context.restore()

  context.strokeStyle = SECOND_INK
  context.lineWidth = PATTERN_SIZE * 0.082
  context.strokeRect(150, 150, PATTERN_SIZE - 300, PATTERN_SIZE - 300)
  const leavesPerSide = 15
  for (let side = 0; side < 4; side++) {
    placeAt(context, centre, centre, (side * Math.PI) / 2, 1, () => {
      for (let index = 0; index < leavesPerSide; index++) {
        const x = (index - (leavesPerSide - 1) / 2) * ((PATTERN_SIZE - 300) / (leavesPerSide - 1))
        placeAt(context, x, 150 - centre + (index % 2 === 0 ? 34 : -34), index % 2 === 0 ? 0 : Math.PI, 0.66, () =>
          paintGinkgoLeaf(context, FIRST_INK, SECOND_INK),
        )
      }
    })
  }
  strokeSquare(context, 34, 40, FIRST_INK)
  strokeSquare(context, 256, 10, FIRST_INK)
  strokeSquare(context, 280, 4, FIRST_INK)
}

const paintLinen: Painter = context => {
  const drawBands = () => {
    for (const [offset, width] of [[120, 10], [142, 34], [188, 10], [310, 5], [326, 5]]) {
      context.fillRect(offset, 0, width, PATTERN_SIZE)
      context.fillRect(PATTERN_SIZE - offset - width, 0, width, PATTERN_SIZE)
    }
    for (let offset = 512; offset < PATTERN_SIZE - 460; offset += 256) {
      context.fillRect(offset - 2, 0, 5, PATTERN_SIZE)
    }
  }
  context.globalCompositeOperation = 'lighter'
  context.fillStyle = '#c00000'
  drawBands()
  placeAt(context, PATTERN_SIZE / 2, PATTERN_SIZE / 2, Math.PI / 2, 1, () => {
    context.translate(-PATTERN_SIZE / 2, -PATTERN_SIZE / 2)
    drawBands()
  })
  context.globalCompositeOperation = 'source-over'
}

function paintPomegranate(context: CanvasRenderingContext2D) {
  for (let side = -1; side <= 1; side += 2) {
    for (let leaf = 0; leaf < 4; leaf++) {
      placeAt(context, 0, 66 - leaf * 6, side * (0.55 + leaf * 0.42), 1, () => {
        context.beginPath()
        context.moveTo(0, 0)
        context.bezierCurveTo(-22, -40, -16, -84, 0, -112 + leaf * 9)
        context.bezierCurveTo(16, -84, 22, -40, 0, 0)
        context.fillStyle = FIRST_INK
        context.fill()
      })
    }
  }
  context.beginPath()
  context.moveTo(0, -64)
  context.bezierCurveTo(58, -52, 56, 44, 0, 60)
  context.bezierCurveTo(-56, 44, -58, -52, 0, -64)
  context.fillStyle = FIRST_INK
  context.fill()
  context.lineWidth = 5
  context.strokeStyle = '#000000'
  context.stroke()
  context.fillStyle = SECOND_INK
  for (let row = -3; row <= 3; row++) {
    for (let column = -2; column <= 2; column++) {
      const x = (column + (row % 2 === 0 ? 0 : 0.5)) * 14
      if (Math.hypot(x / 34, (row * 13) / 46) > 0.9) continue
      context.beginPath()
      context.arc(x, row * 13, 4, 0, Math.PI * 2)
      context.fill()
    }
  }
  placeAt(context, 0, -62, 0, 1, () => {
    context.fillStyle = FIRST_INK
    for (const turn of [-0.6, 0, 0.6]) {
      placeAt(context, 0, 4, turn, 1, () => {
        context.beginPath()
        context.ellipse(0, -20, 8, 22, 0, 0, Math.PI * 2)
        context.fill()
      })
    }
  })
}

const paintVelvet: Painter = context => {
  const stepX = 256
  const stepY = 372
  for (let row = -1; row <= PATTERN_SIZE / (stepY / 2) + 1; row++) {
    for (let column = -1; column <= PATTERN_SIZE / stepX + 1; column++) {
      const x = (column + (row % 2 === 0 ? 0 : 0.5)) * stepX
      const y = (row * stepY) / 2
      placeAt(context, x, y, 0, 1, () => {
        context.strokeStyle = FIRST_INK
        context.lineWidth = 13
        context.beginPath()
        context.moveTo(0, stepY / 2)
        context.bezierCurveTo(6, stepY * 0.3, stepX * 0.5, stepY * 0.22, stepX / 2, 0)
        context.bezierCurveTo(stepX * 0.5, -stepY * 0.22, 6, -stepY * 0.3, 0, -stepY / 2)
        context.bezierCurveTo(-6, -stepY * 0.3, -stepX * 0.5, -stepY * 0.22, -stepX / 2, 0)
        context.bezierCurveTo(-stepX * 0.5, stepY * 0.22, -6, stepY * 0.3, 0, stepY / 2)
        context.stroke()
        paintPomegranate(context)
      })
    }
  }
  strokeSquare(context, 70, 140, '#000000')
  strokeSquare(context, 60, 26, SECOND_INK)
  strokeSquare(context, 98, 8, SECOND_INK)
  strokeSquare(context, 138, 5, SECOND_INK)
}

const PAINTERS: Record<FabricName, Painter> = { silk: paintSilk, linen: paintLinen, velvet: paintVelvet }

export function createPatternTexture(fabric: FabricName) {
  const canvas = document.createElement('canvas')
  canvas.width = PATTERN_SIZE
  canvas.height = PATTERN_SIZE
  const context = canvas.getContext('2d')
  if (!context) throw new Error('The fabric patterns need a 2D canvas context, and this browser refused to create one.')
  context.fillStyle = '#000000'
  context.fillRect(0, 0, PATTERN_SIZE, PATTERN_SIZE)
  PAINTERS[fabric](context)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = NoColorSpace
  texture.anisotropy = 8
  return texture
}

const WEAVE_SIZE = 256
const WEAVE_THREADS = 8

function hashThread(thread: number, seed: number) {
  const value = Math.sin(thread * 127.1 + seed * 311.7) * 43758.5453
  return value - Math.floor(value)
}

function weaveHeight(column: number, row: number) {
  const across = (((column + WEAVE_SIZE) % WEAVE_SIZE) / WEAVE_SIZE) * WEAVE_THREADS
  const along = (((row + WEAVE_SIZE) % WEAVE_SIZE) / WEAVE_SIZE) * WEAVE_THREADS
  const warpThread = Math.floor(across)
  const weftThread = Math.floor(along)
  const warpProfile = Math.sqrt(Math.max(1 - ((across - warpThread - 0.5) * 2) ** 2, 0))
  const weftProfile = Math.sqrt(Math.max(1 - ((along - weftThread - 0.5) * 2) ** 2, 0))
  const isWarpOver = (warpThread + weftThread) % 2 === 0
  const wave = Math.sin((along - Math.floor(along)) * Math.PI)
  const crossWave = Math.sin((across - Math.floor(across)) * Math.PI)
  const warp = warpProfile * (isWarpOver ? 0.55 + 0.45 * wave : 0.45 - 0.35 * wave) * (0.8 + 0.4 * hashThread(warpThread, 1))
  const weft = weftProfile * (isWarpOver ? 0.45 - 0.35 * crossWave : 0.55 + 0.45 * crossWave) * (0.8 + 0.4 * hashThread(weftThread, 2))
  return Math.max(warp, weft)
}

export function createWeaveTexture() {
  const pixels = new Uint8Array(WEAVE_SIZE * WEAVE_SIZE * 4)
  for (let row = 0; row < WEAVE_SIZE; row++) {
    for (let column = 0; column < WEAVE_SIZE; column++) {
      const slopeX = weaveHeight(column + 1, row) - weaveHeight(column - 1, row)
      const slopeY = weaveHeight(column, row + 1) - weaveHeight(column, row - 1)
      const index = (row * WEAVE_SIZE + column) * 4
      pixels[index] = Math.min(Math.max(127.5 + slopeX * 480, 0), 255)
      pixels[index + 1] = Math.min(Math.max(127.5 + slopeY * 480, 0), 255)
      pixels[index + 2] = Math.min(weaveHeight(column, row), 1) * 255
      pixels[index + 3] = 255
    }
  }
  const texture = new DataTexture(pixels, WEAVE_SIZE, WEAVE_SIZE, RGBAFormat, UnsignedByteType)
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.minFilter = LinearMipmapLinearFilter
  texture.magFilter = LinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = 8
  texture.needsUpdate = true
  return texture
}
