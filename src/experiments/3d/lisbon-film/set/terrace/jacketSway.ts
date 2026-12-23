const FURTHEST_SWAY = 0.075

let towardShawl = 0

export function swayJacket(share: number) {
  towardShawl = Math.min(1, Math.max(0, share))
}

export const jacketSwayAngle = () => towardShawl * FURTHEST_SWAY
