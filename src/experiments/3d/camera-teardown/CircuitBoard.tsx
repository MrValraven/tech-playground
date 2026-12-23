import { useEffect, useMemo } from 'react'
import { BoxGeometry, MeshStandardMaterial, Path } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { createCenteredHole, createCenteredShape, createSlabGeometry } from './bodyGeometry'
import { createSeededRandom } from './canvasTexture'
import { BOARD_SIZE, createBoardTexture, createChipTexture } from './engravings'
import Fastener from './Fastener'
import { createPrintedMaterial, finishes } from './finishes'
import InstancedParts from './InstancedParts'
import type { PartPlacement } from './InstancedParts'

const BOARD_FRONT = -0.62
const FASTENER_SPOTS = [
  [-5.55, 1.95],
  [5.55, 1.95],
  [-5.55, -1.95],
  [5.55, -1.95],
  [1.6, 1.98],
] as const

const CHIPS = [
  { x: 0.9, y: 0.1, width: 1.75, height: 1.75, depth: 0.17, lines: ['VX-90', 'IMAGE CORE', '2318 A7'] },
  { x: 3.2, y: 0.75, width: 1.05, height: 1.3, depth: 0.13, lines: ['M8G', 'LPDDR', '26-14'] },
  { x: 3.2, y: -0.85, width: 1.05, height: 1.3, depth: 0.13, lines: ['M8G', 'LPDDR', '26-14'] },
  { x: -1.75, y: 1.1, width: 1, height: 1, depth: 0.12, lines: ['PM-41', 'POWER', 'B2'] },
  { x: -1.75, y: -0.75, width: 1.2, height: 0.8, depth: 0.12, lines: ['FL-128', 'STORE', '09'] },
  { x: 4.85, y: 0.6, width: 0.75, height: 0.75, depth: 0.11, lines: ['GY-6', 'AXIS'] },
] as const

function createSmallPartPlacements() {
  const random = createSeededRandom(77)
  const capacitors: PartPlacement[] = []
  const resistors: PartPlacement[] = []
  const caps: PartPlacement[] = []
  const isFree = (x: number, y: number) =>
    CHIPS.every(chip => Math.abs(chip.x - x) > chip.width / 2 + 0.2 || Math.abs(chip.y - y) > chip.height / 2 + 0.16) &&
    FASTENER_SPOTS.every(([spotX, spotY]) => Math.hypot(spotX - x, spotY - y) > 0.4) &&
    !(x > -5.4 && x < -2.6 && Math.abs(y) < 1.65) &&
    !(Math.abs(y) > 1.5 && Math.abs(x - 3.7) < 1.5) &&
    !(y < -1.5 && Math.abs(x + 0.4) < 1.3)
  const occupied: [number, number][] = []
  for (let attempt = 0; attempt < 900 && occupied.length < 150; attempt++) {
    const x = Math.round((random() - 0.5) * 11 * 5) / 5
    const y = Math.round((random() - 0.5) * 4.1 * 6) / 6
    if (!isFree(x, y) || occupied.some(([takenX, takenY]) => Math.abs(takenX - x) < 0.19 && Math.abs(takenY - y) < 0.16)) continue
    occupied.push([x, y])
    const turn = random() > 0.6 ? Math.PI / 2 : 0
    const part = random() > 0.45 ? capacitors : resistors
    part.push({ position: [x, y, BOARD_FRONT + 0.035], turn })
    ;[-0.065, 0.065].forEach(offset =>
      caps.push({
        position: [x + Math.cos(turn) * offset, y + Math.sin(turn) * offset, BOARD_FRONT + 0.036],
        turn,
      })
    )
  }
  return { capacitors, resistors, caps }
}

const smallParts = createSmallPartPlacements()
const connectorPins = Array.from({ length: 22 }, (_, pin): PartPlacement => ({
  position: [3.7 + (pin - 10.5) * 0.105, 1.83, BOARD_FRONT + 0.1],
}))

function spreadBoardCoordinates(geometry: ReturnType<typeof createSlabGeometry>) {
  const { position, normal, uv } = geometry.attributes
  for (let vertex = 0; vertex < position.count; vertex++) {
    const readingDirection = normal.getZ(vertex) < -0.5 ? -1 : 1
    uv.setXY(
      vertex,
      (readingDirection * position.getX(vertex)) / BOARD_SIZE.width + 0.5,
      position.getY(vertex) / BOARD_SIZE.height + 0.5
    )
  }
  return geometry
}

function createBoardGeometries() {
  const outline = createCenteredShape(BOARD_SIZE.width, BOARD_SIZE.height, 0.35)
  FASTENER_SPOTS.forEach(([x, y]) => outline.holes.push(new Path().absarc(x, y, 0.11, 0, Math.PI * 2, true)))
  outline.holes.push(createCenteredHole(0.5, 1.2, 0.2, 5.45, -0.75))
  const canShape = createCenteredShape(2.6, 3.05, 0.14)
  return {
    board: spreadBoardCoordinates(createSlabGeometry(outline, BOARD_FRONT - 0.13, BOARD_FRONT, 0.012, 1)),
    shieldCan: createSlabGeometry(canShape, 0, 0.13, 0.05, 2),
    shieldPanel: createSlabGeometry(createCenteredShape(2.1, 2.55, 0.1), 0.12, 0.15, 0.015, 1),
    capacitor: new BoxGeometry(0.13, 0.085, 0.07),
    endCap: new BoxGeometry(0.035, 0.09, 0.075),
    pin: new BoxGeometry(0.04, 0.2, 0.03),
    chips: CHIPS.map(chip => new RoundedBoxGeometry(chip.width, chip.height, chip.depth, 2, 0.025)),
  }
}

function createBoardMaterials() {
  return {
    board: createPrintedMaterial(createBoardTexture(), 0.36, 0.25),
    capacitor: new MeshStandardMaterial({ color: '#c39a6b', roughness: 0.5 }),
    chips: CHIPS.map(chip => createPrintedMaterial(createChipTexture(chip.lines), 0.5, 0.1)),
  }
}

export default function CircuitBoard() {
  const geometries = useMemo(() => createBoardGeometries(), [])
  const materials = useMemo(() => createBoardMaterials(), [])

  useEffect(
    () => () => {
      ;[materials.board, materials.capacitor, ...materials.chips].forEach(material => {
        material.map?.dispose()
        material.dispose()
      })
    },
    [materials]
  )

  return (
    <group>
      <mesh castShadow receiveShadow geometry={geometries.board} material={materials.board} />
      {CHIPS.map((chip, index) => (
        <group key={`${chip.x},${chip.y}`} position={[chip.x, chip.y, BOARD_FRONT]}>
          <mesh castShadow receiveShadow position-z={chip.depth / 2} geometry={geometries.chips[index]} material={finishes.chipBlack} />
          <mesh position-z={chip.depth + 0.002} material={materials.chips[index]}>
            <planeGeometry args={[chip.width - 0.06, chip.height - 0.06]} />
          </mesh>
          <mesh position-z={0.012} material={finishes.gold}>
            <boxGeometry args={[chip.width + 0.12, chip.height + 0.12, 0.02]} />
          </mesh>
        </group>
      ))}
      <group position={[-4, 0, BOARD_FRONT]}>
        <mesh castShadow receiveShadow geometry={geometries.shieldCan} material={finishes.satinSteel} />
        <mesh receiveShadow geometry={geometries.shieldPanel} material={finishes.chrome} />
      </group>
      <group position={[3.7, 1.9, BOARD_FRONT]}>
        <mesh castShadow position-z={0.05} material={finishes.ivoryPlastic}>
          <boxGeometry args={[2.5, 0.34, 0.12]} />
        </mesh>
        <mesh position-z={0.112} material={finishes.matteBlack}>
          <boxGeometry args={[2.32, 0.1, 0.01]} />
        </mesh>
      </group>
      <InstancedParts geometry={geometries.pin} material={finishes.gold} placements={connectorPins} />
      <group position={[-0.4, -1.9, BOARD_FRONT]}>
        <mesh castShadow position-z={0.05} material={finishes.chipBlack}>
          <boxGeometry args={[2.2, 0.36, 0.12]} />
        </mesh>
        <mesh position={[0, 0.02, 0.112]} material={finishes.ribbon}>
          <boxGeometry args={[1.95, 0.2, 0.012]} />
        </mesh>
      </group>
      <group position={[3.6, -1.9, BOARD_FRONT + 0.09]}>
        {[-0.75, 0, 0.75].map(x => (
          <group key={x} position-x={x}>
            <mesh castShadow material={finishes.knurledBlack}>
              <boxGeometry args={[0.52, 0.42, 0.18]} />
            </mesh>
            <mesh rotation-x={Math.PI / 2} position-z={0.09} material={finishes.copper}>
              <cylinderGeometry args={[0.15, 0.15, 0.02, 32]} />
            </mesh>
          </group>
        ))}
      </group>
      <InstancedParts geometry={geometries.capacitor} material={materials.capacitor} placements={smallParts.capacitors} />
      <InstancedParts geometry={geometries.capacitor} material={finishes.chipBlack} placements={smallParts.resistors} />
      <InstancedParts geometry={geometries.endCap} material={finishes.chrome} placements={smallParts.caps} />
      {FASTENER_SPOTS.map(([x, y]) => (
        <group key={`${x},${y}`}>
          <mesh position={[x, y, BOARD_FRONT + 0.004]} material={finishes.gold}>
            <ringGeometry args={[0.1, 0.24, 36]} />
          </mesh>
          <Fastener position={[x, y, BOARD_FRONT + 0.04]} radius={0.14} slotAngle={x} />
        </group>
      ))}
    </group>
  )
}
