import { SphereGeometry, Vector3 } from 'three'
import type { FinishName } from '../../../alfama-tram/finishes'
import { block, column, createPartCollector, placeAt } from '../../../alfama-tram/geometryKit'

const CONSOLE_TOP = 1.65
const HANDLE_LEVEL = 1.76

export const CONTROL_HANDLES = {
  left: new Vector3(3.72, HANDLE_LEVEL, -0.3),
  right: new Vector3(3.72, HANDLE_LEVEL, 0.38),
}

export function createControls() {
  const parts = createPartCollector<FinishName>()
  parts.add('brass', column(0.17, 0.18, 0.035, 3.8, CONSOLE_TOP + 0.017, -0.2, 28))
  parts.add('brass', column(0.022, 0.026, 0.1, 3.8, CONSOLE_TOP + 0.07, -0.2, 14))
  parts.add('brass', block(0.15, 0.022, 0.034, 0, 0, 0), { frame: placeAt(3.76, HANDLE_LEVEL - 0.045, -0.25, 0.9) })
  parts.add('tramWood', column(0.017, 0.021, 0.075, CONTROL_HANDLES.left.x, HANDLE_LEVEL, CONTROL_HANDLES.left.z, 16))
  parts.add('tramIron', column(0.045, 0.06, 0.82, 3.86, 1.27, 0.34, 18))
  parts.add('brass', column(0.062, 0.062, 0.03, 3.86, 1.69, 0.34, 22))
  parts.add('brass', block(0.16, 0.022, 0.032, 0, 0, 0), { frame: placeAt(3.79, HANDLE_LEVEL - 0.045, 0.36, 0.3) })
  parts.add('tramWood', column(0.017, 0.021, 0.075, CONTROL_HANDLES.right.x, HANDLE_LEVEL, CONTROL_HANDLES.right.z, 16))
  parts.add('brass', new SphereGeometry(0.026, 14, 10), { frame: placeAt(3.8, CONSOLE_TOP + 0.13, -0.2, 0) })
  return parts.build()
}
