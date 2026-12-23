import { RepeatWrapping } from 'three'
import { createColorTexture, createSeededRandom, ENGRAVING_FONT } from './canvasTexture'
import { APERTURE_LABEL_SPACING, APERTURE_STOPS, apertureNumberAt } from './dimensions'

const WHITE = '#f4f1ea'
const RED = '#ff4a30'
const AMBER = '#ffb545'

export interface RingLabel {
  text: string
  angle: number
  color?: string
  row?: number
}

interface RingStripOptions {
  circumference: number
  width: number
  textHeight: number
  labels: readonly RingLabel[]
  ticks?: readonly { angle: number; color?: string; from: number; to: number; thickness?: number }[]
}

function createRingStripTexture({ circumference, width, textHeight, labels, ticks = [] }: RingStripOptions) {
  const canvasWidth = 4096
  const pixelsPerUnit = canvasWidth / circumference
  const texture = createColorTexture(canvasWidth, Math.round(width * pixelsPerUnit), (context, _, height) => {
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.font = `600 ${textHeight * pixelsPerUnit * 1.38}px ${ENGRAVING_FONT}`
    const columnAt = (angle: number) => canvasWidth / 2 + (angle / (Math.PI * 2)) * canvasWidth
    labels.forEach(({ text, angle, color = WHITE, row = 0.5 }) => {
      context.fillStyle = color
      context.fillText(text, columnAt(angle), height * row)
    })
    ticks.forEach(({ angle, color = WHITE, from, to, thickness = 0.045 }) => {
      const pixelThickness = thickness * pixelsPerUnit
      context.fillStyle = color
      context.fillRect(columnAt(angle) - pixelThickness / 2, height * from, pixelThickness, height * (to - from))
    })
  })
  texture.wrapS = RepeatWrapping
  texture.offset.x = 0.5
  return texture
}

export function createApertureStripTexture(radius: number, width: number) {
  const angles = APERTURE_STOPS.map((_, stop) => (stop - (APERTURE_STOPS.length - 1) / 2) * APERTURE_LABEL_SPACING)
  return createRingStripTexture({
    circumference: radius * Math.PI * 2,
    width,
    textHeight: 0.34,
    labels: APERTURE_STOPS.map((text, stop) => ({
      text,
      angle: angles[stop],
      color: stop === 0 ? RED : WHITE,
      row: 0.62,
    })),
    ticks: angles.map((angle, stop) => ({ angle, color: stop === 0 ? RED : WHITE, from: 0, to: 0.2 })),
  })
}

export function createFocusStripTexture(radius: number, width: number) {
  const distances = [
    ['0.7', '2.3'],
    ['1', '3.3'],
    ['1.5', '5'],
    ['2', '6.6'],
    ['3', '10'],
    ['5', '16'],
    ['10', '33'],
    ['∞', '∞'],
  ] as const
  const angleAt = (index: number) => (index - 4) * 0.3
  return createRingStripTexture({
    circumference: radius * Math.PI * 2,
    width,
    textHeight: 0.25,
    labels: [
      ...distances.flatMap(([meters, feet], index) => [
        { text: feet, angle: angleAt(index), color: RED, row: 0.27 },
        { text: meters, angle: angleAt(index), row: 0.74 },
      ]),
      { text: 'ft', angle: angleAt(-0.9), color: RED, row: 0.27 },
      { text: 'm', angle: angleAt(-0.9), row: 0.74 },
    ],
  })
}

export function createIndexStripTexture(radius: number, width: number) {
  return createRingStripTexture({
    circumference: radius * Math.PI * 2,
    width,
    textHeight: 0.2,
    labels: [],
    ticks: [
      { angle: 0, color: RED, from: 0, to: 1, thickness: 0.09 },
      ...[-3, -2, -1, 1, 2, 3].map(step => ({ angle: step * 0.11, from: 0.35, to: 1 })),
    ],
  })
}

export function createBezelTexture() {
  return createColorTexture(1024, 1024, context => {
    context.translate(512, 512)
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.font = `600 62px ${ENGRAVING_FONT}`
    const writeArc = (text: string, middleAngle: number, isLower: boolean) => {
      const letters = [...text]
      const widths = letters.map(letter => context.measureText(letter).width + 5)
      const radius = 459
      let travelled = -widths.reduce((total, width) => total + width, 0) / 2
      letters.forEach((letter, index) => {
        const offset = (travelled + widths[index] / 2) / radius
        travelled += widths[index]
        context.save()
        context.rotate(middleAngle + (isLower ? -offset : offset))
        context.translate(0, isLower ? radius : -radius)
        context.fillText(letter, 0, 0)
        context.restore()
      })
    }
    context.fillStyle = WHITE
    writeArc('35 mm  1:1.4', 0, false)
    writeArc('Ø 49   0.7 m', 0, true)
    context.fillStyle = RED
    context.beginPath()
    context.arc(-459, 0, 17, 0, Math.PI * 2)
    context.arc(459, 0, 17, 0, Math.PI * 2)
    context.fill()
  })
}

interface DialLabel {
  text: string
  color?: string
}

function createDialTexture(labels: readonly DialLabel[], arc: number, fontSize: number) {
  return createColorTexture(1024, 1024, context => {
    context.fillStyle = '#161618'
    context.fillRect(0, 0, 1024, 1024)
    context.translate(512, 512)
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    labels.forEach(({ text, color = WHITE }, index) => {
      const angle = arc === Math.PI * 2 ? -(index / labels.length) * arc : (0.5 - index / (labels.length - 1)) * arc
      context.save()
      context.rotate(angle)
      context.fillStyle = color
      context.font = `600 ${text.length > 3 ? fontSize * 0.74 : fontSize}px ${ENGRAVING_FONT}`
      context.fillText(text, 0, 378)
      context.fillRect(-5, 462, 10, 36)
      context.restore()
    })
    context.strokeStyle = 'rgba(255, 255, 255, 0.08)'
    context.lineWidth = 3
    for (let radius = 20; radius < 270; radius += 12) {
      context.beginPath()
      context.arc(0, 0, radius, 0, Math.PI * 2)
      context.stroke()
    }
  })
}

export function createShutterSpeedDialTexture() {
  const speeds = ['125', '250', '500', '1000', '2000', 'A', 'B', '1', '2', '4', '8', '15', '30', '60']
  return createDialTexture(
    speeds.map(text => ({ text, color: text === 'A' ? RED : text === 'B' ? AMBER : WHITE })),
    Math.PI * 2,
    118
  )
}

export function createExposureDialTexture() {
  const steps = ['-3', '-2', '-1', '0', '1', '2', '3']
  return createDialTexture(
    steps.map(text => ({ text, color: text === '0' ? RED : WHITE })),
    Math.PI * 1.45,
    170
  )
}

export function createPlainTextTexture(text: string, width: number, height: number, color: string) {
  return createColorTexture(width, height, context => {
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.font = `600 ${height * 0.7}px ${ENGRAVING_FONT}`
    context.fillStyle = color
    context.fillText(text, width / 2, height / 2)
  })
}

export function createBatteryTexture() {
  return createColorTexture(1024, 1280, (context, width, height) => {
    context.fillStyle = '#1b1c1f'
    context.fillRect(0, 0, width, height)
    context.fillStyle = '#f2b134'
    context.fillRect(0, 250, width, 470)
    context.fillStyle = '#1b1c1f'
    context.font = `700 190px ${ENGRAVING_FONT}`
    context.fillText('7.4 V', 80, 460)
    context.font = `600 104px ${ENGRAVING_FONT}`
    context.fillText('1240 mAh  9.2 Wh', 84, 625)
    context.fillStyle = '#d9d6cf'
    context.font = `500 58px ${ENGRAVING_FONT}`
    ;['Lithium ion battery pack', 'Charge between 0 and 40 °C', 'Keep dry and away from heat'].forEach((line, index) =>
      context.fillText(line, 84, 830 + index * 88)
    )
    context.strokeStyle = '#d9d6cf'
    context.lineWidth = 7
    context.strokeRect(84, 1090, 110, 80)
    context.strokeRect(230, 1090, 110, 80)
    context.fillText('+', 122, 1151)
    context.fillText('−', 268, 1151)
    context.font = `700 90px ${ENGRAVING_FONT}`
    context.fillText('+', 170, 160)
    context.fillText('−', 800, 160)
  })
}

export function createChipTexture(lines: readonly string[]) {
  return createColorTexture(256, 256, context => {
    context.fillStyle = '#1a1b1e'
    context.fillRect(0, 0, 256, 256)
    context.fillStyle = '#a9adb3'
    lines.forEach((line, index) => {
      context.font = `600 ${index === 0 ? 46 : 32}px ${ENGRAVING_FONT}`
      context.fillText(line, 28, 92 + index * 48)
    })
    context.beginPath()
    context.arc(38, 218, 11, 0, Math.PI * 2)
    context.fill()
  })
}

export const BOARD_SIZE = { width: 12, height: 4.7 }

export function createBoardTexture() {
  const random = createSeededRandom(2318)
  return createColorTexture(2048, 802, (context, width, height) => {
    const scale = width / BOARD_SIZE.width
    context.fillStyle = '#0c4a3d'
    context.fillRect(0, 0, width, height)
    context.fillStyle = '#0f5748'
    for (let patch = 0; patch < 14; patch++) {
      context.fillRect(random() * width, random() * height, 120 + random() * 300, 60 + random() * 160)
    }
    context.lineWidth = 3.4
    context.lineJoin = 'round'
    for (let bundle = 0; bundle < 44; bundle++) {
      const startX = random() * width
      const startY = random() * height
      const direction = random() > 0.5 ? 1 : -1
      const slope = random() > 0.5 ? 1 : -1
      const firstRun = 60 + random() * 260
      const diagonal = 30 + random() * 130
      const lastRun = 60 + random() * 300
      const lineCount = 3 + Math.floor(random() * 8)
      context.strokeStyle = random() > 0.3 ? '#2f8f74' : '#48a98a'
      for (let line = 0; line < lineCount; line++) {
        const y = startY + line * 9
        const bend = startX + direction * (firstRun - slope * direction * line * 4)
        context.beginPath()
        context.moveTo(startX, y)
        context.lineTo(bend, y)
        context.lineTo(bend + direction * diagonal, y + slope * diagonal)
        context.lineTo(bend + direction * (diagonal + lastRun), y + slope * diagonal)
        context.stroke()
        context.fillStyle = '#d8b25c'
        context.beginPath()
        context.arc(startX, y, 4.4, 0, Math.PI * 2)
        context.arc(bend + direction * (diagonal + lastRun), y + slope * diagonal, 4.4, 0, Math.PI * 2)
        context.fill()
      }
    }
    context.fillStyle = '#d8b25c'
    for (let via = 0; via < 260; via++) {
      context.beginPath()
      context.arc(random() * width, random() * height, 2.4 + random() * 2.4, 0, Math.PI * 2)
      context.fill()
    }
    for (let row = 0; row < 3; row++) {
      for (let column = 0; column < 12; column++) {
        context.fillRect((9.6 + column * 0.13) * scale, (3.55 + row * 0.2) * scale, 0.085 * scale, 0.12 * scale)
      }
    }
    context.fillStyle = '#eef3ee'
    context.font = `600 26px ${ENGRAVING_FONT}`
    for (let mark = 0; mark < 34; mark++) {
      const prefix = ['R', 'C', 'U', 'L', 'Q'][Math.floor(random() * 5)]
      context.fillText(`${prefix}${Math.floor(random() * 90 + 10)}`, random() * width * 0.95, random() * height)
    }
    context.font = `600 34px ${ENGRAVING_FONT}`
    context.fillText('MAIN BOARD  REV 4', 0.5 * scale, 4.45 * scale)
  })
}

export function paintRearScreen(context: CanvasRenderingContext2D, width: number, height: number, stop: number) {
  const sky = context.createLinearGradient(0, 0, 0, height)
  sky.addColorStop(0, '#254f7a')
  sky.addColorStop(0.42, '#e0906a')
  sky.addColorStop(0.6, '#ffd09a')
  context.fillStyle = sky
  context.fillRect(0, 0, width, height)
  context.fillStyle = '#fff3d4'
  context.beginPath()
  context.arc(width * 0.66, height * 0.5, height * 0.085, 0, Math.PI * 2)
  context.fill()
  const ridges = ['#a5636a', '#6d4660', '#3b2f4b', '#191a2c']
  ridges.forEach((color, ridge) => {
    context.fillStyle = color
    context.beginPath()
    context.moveTo(0, height)
    for (let x = 0; x <= width; x += 8) {
      const wave =
        Math.sin(x * 0.006 * (1 + ridge * 0.35) + ridge * 2.1) * 34 + Math.sin(x * 0.017 + ridge * 4) * (14 - ridge * 2)
      context.lineTo(x, height * (0.56 + ridge * 0.1) + wave)
    }
    context.lineTo(width, height)
    context.fill()
  })
  context.fillStyle = 'rgba(0, 0, 0, 0.55)'
  context.fillRect(0, height - 84, width, 84)
  context.fillStyle = WHITE
  context.font = `600 44px ${ENGRAVING_FONT}`
  context.textBaseline = 'middle'
  context.textAlign = 'left'
  context.fillText('1/125', 40, height - 40)
  context.fillText(`f/${APERTURE_STOPS[Math.round(stop)] ?? apertureNumberAt(stop).toFixed(1)}`, 250, height - 40)
  context.textAlign = 'right'
  context.fillText('ISO 200', width - 40, height - 40)
  context.strokeStyle = WHITE
  context.lineWidth = 4
  context.strokeRect(width * 0.58, height * 0.38, width * 0.16, height * 0.24)
}
