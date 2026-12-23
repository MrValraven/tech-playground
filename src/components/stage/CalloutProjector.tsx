import { useFrame } from '@react-three/fiber'
import { useContext, useRef } from 'react'
import type { RefObject } from 'react'
import { MathUtils, PerspectiveCamera, Vector3 } from 'three'
import { CalloutContext } from './calloutRegistry'

const ROW_HEIGHT = 22
const EDGE_MARGIN = 16
const LEADER_GAP = 8
const ELBOW_LENGTH = 14
const SHIFT_SHARE = 0.7

const projectedAnchor = new Vector3()

interface CalloutProjectorProps {
  overlayRef: RefObject<HTMLDivElement | null>
}

function spreadRows(desiredRows: number[], height: number) {
  const rows = [...desiredRows]
  for (let index = 1; index < rows.length; index++) {
    rows[index] = Math.max(rows[index], rows[index - 1] + ROW_HEIGHT)
  }
  const lowestRow = height - EDGE_MARGIN - ROW_HEIGHT / 2
  for (let index = rows.length - 1; index >= 0; index--) {
    const limit = index === rows.length - 1 ? lowestRow : rows[index + 1] - ROW_HEIGHT
    rows[index] = Math.min(rows[index], limit)
  }
  return rows
}

export default function CalloutProjector({ overlayRef }: CalloutProjectorProps) {
  const registry = useContext(CalloutContext)
  const sceneShiftRef = useRef(0)

  useFrame(({ camera, size }, elapsed) => {
    const overlay = overlayRef.current
    const entries = registry?.getEntries() ?? []
    if (!overlay) return

    const textWidths = entries.map(
      ({ id }) => overlay.querySelector<HTMLElement>(`[data-callout-text="${CSS.escape(id)}"]`)?.offsetWidth ?? 0
    )
    const widestText = Math.max(0, ...textWidths)
    const targetShift = Math.min(widestText, size.width * 0.3) * SHIFT_SHARE
    sceneShiftRef.current = MathUtils.damp(sceneShiftRef.current, targetShift, 7, elapsed)
    if (camera instanceof PerspectiveCamera) {
      camera.setViewOffset(size.width, size.height, sceneShiftRef.current, 0, size.width, size.height)
    }
    if (entries.length === 0) return

    const placements = entries
      .map(({ id, anchor }) => {
        anchor.getWorldPosition(projectedAnchor).project(camera)
        return {
          id,
          anchorX: (projectedAnchor.x * 0.5 + 0.5) * size.width,
          anchorY: (-projectedAnchor.y * 0.5 + 0.5) * size.height,
          text: overlay.querySelector<HTMLElement>(`[data-callout-text="${CSS.escape(id)}"]`),
          line: overlay.querySelector<SVGGElement>(`[data-callout-line="${CSS.escape(id)}"]`),
        }
      })
      .sort((first, second) => first.anchorY - second.anchorY)
    const rows = spreadRows(
      placements.map(({ anchorY }) => anchorY),
      size.height
    )
    const columnX = size.width - EDGE_MARGIN - widestText

    placements.forEach(({ anchorX, anchorY, text, line }, index) => {
      if (!text || !line) return
      const rowY = rows[index]
      const lineEndX = columnX - LEADER_GAP
      text.style.transform = `translate(${columnX}px, ${rowY}px) translateY(-50%)`
      text.style.visibility = 'visible'
      line.setAttribute('visibility', 'visible')
      line
        .querySelector('polyline')
        ?.setAttribute('points', `${anchorX},${anchorY} ${lineEndX - ELBOW_LENGTH},${rowY} ${lineEndX},${rowY}`)
      line.querySelector('circle')?.setAttribute('transform', `translate(${anchorX} ${anchorY})`)
    })
  })

  return null
}
