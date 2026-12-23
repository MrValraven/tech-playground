import { archOutline, coralOutline, frondOutline, leafOutline, pebbleOutline, sunOutline, waveOutline } from './cutoutShapes'
import { brushInside, createPrintCanvas, strokeChance } from './printCanvas'

export const CUTOUTS_GROUND = '#1a2fa0'
const PAPER_BLUES = ['#1f3cb4', '#14237f', '#2348c4', '#182a92'] as const
const PAPERS = { vermilion: '#e63a17', ochre: '#eda51c', blush: '#f2a894', cream: '#fbeed3', sky: '#7fb0dc', plum: '#5a1f4c' } as const

type ShapeName = 'frond' | 'smallFrond' | 'leaf' | 'wave' | 'arch' | 'pebble' | 'sun' | 'coral'

const OUTLINES: Record<ShapeName, () => Path2D> = {
  frond: () => frondOutline(strokeChance, 5, 0.62),
  smallFrond: () => frondOutline(strokeChance, 4, 0.7),
  leaf: () => leafOutline(strokeChance, 0.36),
  wave: () => waveOutline(strokeChance, 2, 0.15),
  arch: () => archOutline(strokeChance, 0.5),
  pebble: () => pebbleOutline(strokeChance),
  sun: () => sunOutline(strokeChance, 9),
  coral: () => coralOutline(strokeChance),
}

type Placement = readonly [shape: ShapeName, paper: keyof typeof PAPERS, x: number, y: number, size: number, turn: number]

const ARRANGEMENT: readonly Placement[] = [
  ['pebble', 'plum', 0.47, 0.3, 0.12, 0.4],
  ['pebble', 'sky', 0.9, 0.62, 0.1, 1.2],
  ['frond', 'vermilion', 0.17, 0.2, 0.17, 0.35],
  ['arch', 'ochre', 0.48, 0.12, 0.105, -0.25],
  ['leaf', 'cream', 0.35, 0.36, 0.13, -0.7],
  ['coral', 'blush', 0.7, 0.23, 0.145, 0.3],
  ['wave', 'cream', 0.9, 0.06, 0.12, 0.25],
  ['sun', 'ochre', 0.92, 0.33, 0.085, 0.2],
  ['frond', 'cream', 0.6, 0.55, 0.185, -0.55],
  ['arch', 'vermilion', 0.85, 0.52, 0.11, 0.55],
  ['leaf', 'ochre', 0.12, 0.47, 0.115, 0.95],
  ['smallFrond', 'blush', 0.33, 0.62, 0.13, 0.75],
  ['wave', 'sky', 0.1, 0.65, 0.115, -0.35],
  ['leaf', 'vermilion', 0.47, 0.8, 0.13, 0.35],
  ['coral', 'ochre', 0.2, 0.83, 0.135, -0.35],
  ['frond', 'blush', 0.86, 0.81, 0.17, 0.5],
  ['pebble', 'cream', 0.655, 0.765, 0.045, 0],
  ['leaf', 'cream', 0.68, 0.92, 0.12, 1.35],
  ['sun', 'vermilion', 0.35, 0.95, 0.075, 0.5],
  ['smallFrond', 'cream', 0.03, 0.98, 0.1, -0.9],
  ['pebble', 'ochre', 0.33, 0.12, 0.034, 0.7],
  ['pebble', 'vermilion', 0.75, 0.4, 0.036, 0.2],
  ['pebble', 'blush', 0.24, 0.5, 0.03, 1.2],
  ['leaf', 'sky', 0.56, 0.31, 0.085, 0.15],
  ['wave', 'vermilion', 0.36, 0.49, 0.07, 0.15],
  ['pebble', 'cream', 0.02, 0.33, 0.032, 0],
  ['smallFrond', 'ochre', 0.73, 0.665, 0.075, 1.3],
  ['pebble', 'ochre', 0.98, 0.93, 0.03, 0],
]

export function paintCutouts() {
  const print = createPrintCanvas(CUTOUTS_GROUND, 5)
  for (let patch = 0; patch < 13; patch++) {
    const color = print.pick(PAPER_BLUES)
    const width = print.between(0.6, 1)
    const height = print.between(0.6, 1)
    const place = { x: print.random(), y: print.random(), turn: print.between(-0.12, 0.12), scale: print.between(260, 430), reach: 1.6 }
    print.mark(place, (context, isRelief) => {
      if (isRelief) return
      const outline = new Path2D()
      outline.moveTo(-width, -height)
      outline.lineTo(width, -height * 0.96)
      outline.lineTo(width * 0.97, height)
      outline.lineTo(-width * 0.98, height * 0.97)
      outline.closePath()
      brushInside(context, isRelief, outline, { color, direction: 0.05, spread: 1.05, strokes: 60, width: 0.09, contrast: 0.16, dryness: 0.1, ground: CUTOUTS_GROUND })
    })
  }
  for (const [shape, paper, x, y, size, turn] of ARRANGEMENT) {
    const direction = print.between(-0.5, 0.5)
    print.mark({ x, y, turn, scale: size * 2048, reach: 1.45 }, (context, isRelief) => {
      const outline = OUTLINES[shape]()
      context.save()
      context.globalAlpha = 0.28
      context.translate(0.018, 0.028)
      context.fillStyle = isRelief ? '#000000' : '#0a1040'
      context.fill(outline)
      context.restore()
      brushInside(context, isRelief, outline, {
        color: PAPERS[paper],
        direction,
        spread: 1.15,
        strokes: Math.round(90 + size * 560),
        width: 11 / (size * 2048),
        contrast: 0.12,
        dryness: 0.42,
        ground: CUTOUTS_GROUND,
      })
    })
  }
  return print.finish()
}
