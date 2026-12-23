export interface SpineTarget {
  tipRadius: number
  tipHeight: number
  baseRadius: number
  baseHeight: number
  bend: number
  tipCurl: number
}

export function spineToward({ tipRadius, tipHeight, baseRadius, baseHeight, bend, tipCurl }: SpineTarget) {
  const steps = 16
  let outward = 0
  let upward = 0
  for (let step = 0; step < steps; step++) {
    const along = (step + 0.5) / steps
    const angle = bend * along + tipCurl * along ** 4
    outward += Math.sin(angle) / steps
    upward += Math.cos(angle) / steps
  }
  const outwardGap = tipRadius - baseRadius
  const upwardGap = tipHeight - baseHeight
  return {
    lean: Math.atan2(outwardGap, upwardGap) - Math.atan2(outward, upward),
    length: Math.hypot(outwardGap, upwardGap) / Math.hypot(outward, upward),
  }
}
