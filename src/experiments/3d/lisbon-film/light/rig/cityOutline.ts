import { Matrix4, Vector3 } from 'three'

const CITY_OUTLINE = (
  [
    [46, -13, 42],
    [46, -8, 32],
    [46, 9, 22],
    [46, 20, 8],
    [46, 27, -14],
    [46, 29, -26],
    [46, 25, -42],
    [46, -13, -42],
    [-46, -13, 42],
    [-46, -8, 32],
    [-46, 7, 22],
    [-46, 14, -2],
    [-46, 22, -20],
    [-46, 21, -42],
    [-46, -13, -42],
    [-19, 30, -42],
    [-7, 34, -42],
    [17, 31, -34],
    [6, 31, -13],
  ] as const
).map(([x, y, z]) => new Vector3(x, y, z))

export interface LightBox {
  left: number
  right: number
  bottom: number
  top: number
}

export interface CityBox extends LightBox {
  floor: number
  ceiling: number
}

const corner = new Vector3()
const worldToLight = new Matrix4()

export function measureCityFrom(orientation: Matrix4, city: CityBox) {
  worldToLight.copy(orientation).transpose()
  city.left = city.bottom = city.floor = Infinity
  city.right = city.top = city.ceiling = -Infinity
  for (const point of CITY_OUTLINE) {
    corner.copy(point).applyMatrix4(worldToLight)
    city.left = Math.min(city.left, corner.x)
    city.right = Math.max(city.right, corner.x)
    city.bottom = Math.min(city.bottom, corner.y)
    city.top = Math.max(city.top, corner.y)
    city.floor = Math.min(city.floor, corner.z)
    city.ceiling = Math.max(city.ceiling, corner.z)
  }
}
