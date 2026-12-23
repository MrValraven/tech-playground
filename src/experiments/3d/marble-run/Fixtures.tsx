import { BufferAttribute, BufferGeometry, LatheGeometry, PlaneGeometry, Vector2 } from 'three'
import { FUNNEL, funnelCenter, funnelOutletHeight, funnelProfile, trayFloorHeight, trayOutline, trayRimHeight } from './course'
import { BASE_CENTER_DEPTH, BASE_RADIUS, WHEEL } from './dimensions'
import { finishes } from './finishes'
import { useDisposable } from './useDisposable'

const BASE_THICKNESS = 0.7
const GLASS_THICKNESS = 0.04
const TRAY_SEGMENTS = 144
const TRAY_RINGS = 18
const TRAY_THICKNESS = 0.06
const TRAY_FEET = [
  [-1.75, -0.2],
  [1.75, -0.2],
  [-1.6, 0.65],
  [1.6, 0.65],
] as const

const BASE_EDGE: readonly (readonly [inset: number, height: number])[] = [
  [0.42, -0.7],
  [0.36, -0.65],
  [0.33, -0.56],
  [0.14, -0.54],
  [0.05, -0.49],
  [0.01, -0.42],
  [0, -0.34],
  [0.02, -0.26],
  [0.07, -0.2],
  [0.15, -0.175],
  [0.16, -0.15],
  [0.16, -0.1],
  [0.18, -0.05],
  [0.23, -0.015],
  [0.3, 0],
]

function createBaseGeometry() {
  const profile = [
    new Vector2(0, -BASE_THICKNESS),
    ...BASE_EDGE.map(([inset, height]) => new Vector2(BASE_RADIUS - inset, height)),
    new Vector2(BASE_RADIUS - 0.7, 0),
    new Vector2(0, 0),
  ]
  return new LatheGeometry(profile, 160)
}

function createFunnelGeometry() {
  const outletHeight = funnelOutletHeight - funnelCenter.y
  const inner = [...funnelProfile, [FUNNEL.throatRadius, outletHeight] as const]
  const outer = inner.map(([radius, height]) => new Vector2(radius + GLASS_THICKNESS, height - GLASS_THICKNESS * 0.5))
  return new LatheGeometry([...inner.map(([radius, height]) => new Vector2(radius, height)), ...outer.reverse()], 128)
}

function createTrayGeometry() {
  const positions: number[] = []
  const rimPath = [
    [1.012, 0.55],
    [1.024, 0.9],
    [1.042, 1],
    [1.06, 0.9],
    [1.066, 0.5],
  ] as const
  for (let segment = 0; segment < TRAY_SEGMENTS; segment++) {
    const edge = trayOutline((segment / TRAY_SEGMENTS) * Math.PI * 2)
    const forward = edge.z - WHEEL.z
    const edgeHeight = trayFloorHeight(edge.x, edge.z)
    const rimHeight = trayRimHeight(edge.z)
    for (let ring = 0; ring <= TRAY_RINGS; ring++) {
      const share = ring / TRAY_RINGS
      const z = WHEEL.z + forward * share
      positions.push(edge.x * share, trayFloorHeight(edge.x * share, z), z)
    }
    for (const [reach, rise] of rimPath) {
      positions.push(edge.x * reach, edgeHeight + rimHeight * rise, WHEEL.z + forward * reach)
    }
    for (let ring = TRAY_RINGS; ring >= 0; ring--) {
      const share = (ring / TRAY_RINGS) * 1.045
      const z = WHEEL.z + forward * share
      positions.push(edge.x * share, trayFloorHeight(edge.x * share, z) - TRAY_THICKNESS, z)
    }
  }
  const columns = (TRAY_RINGS + 1) * 2 + rimPath.length
  const indices: number[] = []
  for (let segment = 0; segment < TRAY_SEGMENTS; segment++) {
    for (let column = 0; column < columns - 1; column++) {
      const here = segment * columns + column
      const following = ((segment + 1) % TRAY_SEGMENTS) * columns + column
      indices.push(here, following, here + 1, following, following + 1, here + 1)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

const createFixtureGeometries = () => ({
  base: createBaseGeometry(),
  funnel: createFunnelGeometry(),
  tray: createTrayGeometry(),
  floor: new PlaneGeometry(120, 120),
})

export default function Fixtures() {
  const geometries = useDisposable(createFixtureGeometries)

  return (
    <>
      <mesh
        castShadow
        receiveShadow
        geometry={geometries.base}
        position-z={BASE_CENTER_DEPTH}
        material={finishes.wood}
      />
      <mesh receiveShadow geometry={geometries.floor} rotation-x={-Math.PI / 2} position-y={-BASE_THICKNESS}>
        <shadowMaterial color="#1d4a78" opacity={0.26} transparent />
      </mesh>
      <mesh castShadow receiveShadow geometry={geometries.tray} material={finishes.tray} />
      {TRAY_FEET.map(([x, z]) => {
        const height = trayFloorHeight(x, z) - TRAY_THICKNESS * 0.5
        return (
          <mesh key={`${x},${z}`} castShadow position={[x, height / 2, z]} material={finishes.steel}>
            <cylinderGeometry args={[0.045, 0.045, height, 24]} />
          </mesh>
        )
      })}
      <group position={funnelCenter}>
        <mesh geometry={geometries.funnel} material={finishes.glass} renderOrder={2} />
        <mesh castShadow rotation-x={Math.PI / 2} position-y={-0.03} material={finishes.steel}>
          <torusGeometry args={[FUNNEL.rimRadius + 0.03, 0.045, 16, 128]} />
        </mesh>
        <mesh
          castShadow
          rotation-x={Math.PI / 2}
          position-y={funnelOutletHeight - funnelCenter.y}
          material={finishes.steel}
        >
          <torusGeometry args={[FUNNEL.throatRadius + 0.02, 0.035, 14, 64]} />
        </mesh>
      </group>
    </>
  )
}
