import { BufferGeometry, Color, Group, InstancedMesh, Line, LineBasicMaterial, Matrix4, MeshBasicMaterial, SphereGeometry, Vector3 } from 'three'

const HOOKS = [-18.6, -17, -15.4, -13.8, -12.2]
const HOOK_HEIGHT = -5.46
const IN_FRONT_OF_THE_STEPS = 19.3
const SAG = 0.32
const BULBS_PER_SWAG = 6
const LANTERN_COUNT = BULBS_PER_SWAG * (HOOKS.length - 1)
const LANTERN_RADIUS = 0.032
const POINTS_PER_SWAG = 12
const GLOW = 1.25
const COLORS = ['#ffb04a', '#ffc873', '#ff9f43']

function onTheWire(along: number, target: Vector3) {
  const swag = Math.min(HOOKS.length - 2, Math.floor(along))
  const share = along - swag
  return target.set(HOOKS[swag] + (HOOKS[swag + 1] - HOOKS[swag]) * share, HOOK_HEIGHT - SAG * 4 * share * (1 - share), IN_FRONT_OF_THE_STEPS)
}

export function hangStairLanterns() {
  const group = new Group()
  const shape = new SphereGeometry(LANTERN_RADIUS, 16, 12).scale(1, 1.15, 1).translate(0, -LANTERN_RADIUS * 1.2, 0)
  const paper = new MeshBasicMaterial({ toneMapped: false })
  const lanterns = new InstancedMesh(shape, paper, LANTERN_COUNT)
  const spot = new Vector3()
  const placement = new Matrix4()
  const color = new Color()
  for (let index = 0; index < LANTERN_COUNT; index++) {
    lanterns.setMatrixAt(index, placement.setPosition(onTheWire((index + 0.5) / BULBS_PER_SWAG, spot)))
    lanterns.setColorAt(index, color.set(COLORS[index % COLORS.length]).multiplyScalar(GLOW))
  }
  const wirePoints = Array.from({ length: POINTS_PER_SWAG * (HOOKS.length - 1) + 1 }, (_, index) => onTheWire(index / POINTS_PER_SWAG, new Vector3()))
  const wire = new Line(new BufferGeometry().setFromPoints(wirePoints), new LineBasicMaterial({ color: '#1b1a1f' }))
  group.add(lanterns, wire)
  return {
    group,
    dispose() {
      shape.dispose()
      paper.dispose()
      lanterns.dispose()
      wire.geometry.dispose()
      wire.material.dispose()
    },
  }
}
