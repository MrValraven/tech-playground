import type { Matrix4, Vector3 } from 'three'
import { TorusGeometry } from 'three'
import type { PieceTray } from './pieceTray'
import { between, sheet, tinted, turned } from './shapeTools'

const COBALT = '#2f5796'
const PORCELAIN = '#f6f2e8'

export function throwPaintedPot(tray: PieceTray, frame: Matrix4, radius: number, height: number) {
  const profile = (level: number) => radius * between(level, [[0, 0.62], [0.05, 0.66], [0.45, 0.88], [0.82, 0.93], [0.88, 1.03], [0.97, 1.05], [1, 1.01]])
  const point = (across: number, down: number, target: Vector3) => {
    const angle = across * Math.PI * 2
    return target.set(Math.cos(angle) * profile(1 - down), (1 - down) * height, Math.sin(angle) * profile(1 - down))
  }
  tray.add('majolica', sheet(64, 40, point, { uvAcross: 2, uvDown: -1, isFlipped: true }), frame)
  tray.add('glaze', turned([[radius * 1.01, height], [radius * 0.94, height * 0.995], [radius * 0.9, height * 0.88]], PORCELAIN), frame)
  tray.add('clay', turned([[radius * 0.92, height * 0.885], [radius * 0.5, height * 0.91], [0, height * 0.9]], '#3f2f22', 20), frame)
}

export function throwClayPot(tray: PieceTray, frame: Matrix4, radius: number, height: number) {
  tray.add('clay', turned([[0, 0], [radius * 0.66, 0], [radius * 0.7, height * 0.03], [radius * 0.9, height * 0.72], [radius * 0.93, height * 0.74], [radius * 1.02, height * 0.76], [radius * 1.04, height * 0.97], [radius, height], [radius * 0.93, height * 0.99], [radius * 0.9, height * 0.88]], '#bd7a55', 40), frame)
  tray.add('clay', turned([[radius * 0.9, height * 0.88], [0, height * 0.92]], '#3f2f22', 20), frame)
  tray.add('clay', turned([[0, 0.001], [radius * 0.98, 0.001], [radius * 1.18, 0.016], [radius * 1.14, 0.018], [radius * 0.98, 0.006], [0, 0.005]], '#b06f4b', 40), frame)
}

export function setCoffee(tray: PieceTray, frame: Matrix4) {
  tray.add('glaze', turned([[0, 0.003], [0.026, 0], [0.028, 0.003], [0.05, 0.008], [0.068, 0.0155], [0.07, 0.0168], [0.068, 0.0178], [0.05, 0.0105], [0.03, 0.0062], [0, 0.006]], PORCELAIN), frame)
  tray.add('glaze', turned([[0.0665, 0.0162], [0.0708, 0.0168], [0.0664, 0.0181]], COBALT), frame)
  tray.add('glaze', turned([[0.018, 0.006], [0.0195, 0.009], [0.027, 0.018], [0.0325, 0.034], [0.034, 0.05], [0.0345, 0.0565], [0.0333, 0.0572], [0.0322, 0.05], [0.0305, 0.034], [0.024, 0.016], [0, 0.0135]], PORCELAIN), frame)
  tray.add('glaze', turned([[0.0338, 0.0505], [0.0346, 0.0508], [0.0349, 0.0562], [0.034, 0.0566]], COBALT), frame)
  tray.add('polish', turned([[0.0312, 0.0435], [0.029, 0.0434], [0, 0.0432]], '#2a160c'), frame)
  tray.add('glaze', turned([[0.0318, 0.0437], [0.0288, 0.0439]], '#a8713c'), frame)
  tray.add('glaze', tinted(new TorusGeometry(0.0135, 0.0028, 10, 24, Math.PI * 1.25).rotateZ(-Math.PI * 0.62).translate(0.0375, 0.034, 0), PORCELAIN), frame)
}
