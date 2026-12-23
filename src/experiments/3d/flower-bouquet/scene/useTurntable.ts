import { useEffect, useState } from 'react'

const TAP_TRAVEL = 9
const TAP_MILLISECONDS = 450

export class Turntable {
  angle = 0
  tilt = 0
  private speed = 0
  private isHeld = false
  private heldPointer = -1
  private lastX = 0
  private lastY = 0
  private travel = 0
  private heldSince = 0
  private lastMoveAt = 0
  private readonly onTap: (x: number, y: number) => void

  constructor(onTap: (x: number, y: number) => void) {
    this.onTap = onTap
  }

  listen(element: HTMLElement) {
    const press = (event: PointerEvent) => {
      if (this.isHeld) return
      this.isHeld = true
      this.heldPointer = event.pointerId
      this.lastX = event.clientX
      this.lastY = event.clientY
      this.travel = 0
      this.speed = 0
      this.heldSince = event.timeStamp
      this.lastMoveAt = event.timeStamp
      element.setPointerCapture(event.pointerId)
    }
    const move = (event: PointerEvent) => {
      if (!this.isHeld || event.pointerId !== this.heldPointer) return
      const acrossPixels = event.clientX - this.lastX
      const downPixels = event.clientY - this.lastY
      const elapsed = Math.max(1, event.timeStamp - this.lastMoveAt) / 1000
      this.travel += Math.abs(acrossPixels) + Math.abs(downPixels)
      const turned = (acrossPixels / element.clientWidth) * Math.PI * 1.15
      this.angle += turned
      this.tilt = Math.min(1, Math.max(-1, this.tilt + (downPixels / element.clientHeight) * 2.6))
      this.speed = this.speed * 0.6 + (turned / elapsed) * 0.4
      this.lastX = event.clientX
      this.lastY = event.clientY
      this.lastMoveAt = event.timeStamp
    }
    const release = (event: PointerEvent) => {
      if (event.pointerId !== this.heldPointer) return
      this.isHeld = false
      if (event.timeStamp - this.lastMoveAt > 90) this.speed = 0
      const isTap = this.travel < TAP_TRAVEL && event.timeStamp - this.heldSince < TAP_MILLISECONDS
      if (event.type === 'pointerup' && isTap) this.onTap(event.clientX, event.clientY)
    }
    element.addEventListener('pointerdown', press)
    element.addEventListener('pointermove', move)
    element.addEventListener('pointerup', release)
    element.addEventListener('pointercancel', release)
    return () => {
      element.removeEventListener('pointerdown', press)
      element.removeEventListener('pointermove', move)
      element.removeEventListener('pointerup', release)
      element.removeEventListener('pointercancel', release)
    }
  }

  step(seconds: number) {
    if (this.isHeld) return
    this.speed = Math.max(-5, Math.min(5, this.speed)) * Math.exp(-seconds * 2.1)
    this.angle += this.speed * seconds
    this.tilt *= Math.exp(-seconds * 0.35)
  }
}

export function useTurntable(element: HTMLElement, onTap: (x: number, y: number) => void) {
  const [turntable] = useState(() => new Turntable(onTap))
  useEffect(() => turntable.listen(element), [turntable, element])
  return turntable
}
