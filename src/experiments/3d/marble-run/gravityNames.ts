const BODIES = [
  { name: 'Moon', gravity: 1.6 },
  { name: 'Mars', gravity: 3.7 },
  { name: 'Uranus', gravity: 8.7 },
  { name: 'Earth', gravity: 9.8 },
  { name: 'Neptune', gravity: 11.2 },
  { name: 'Jupiter', gravity: 24.8 },
]

export const MOON_GRAVITY = 1.6
export const JUPITER_GRAVITY = 24.8

export function describeGravity(gravity: number) {
  const body = BODIES.find(candidate => Math.abs(candidate.gravity - gravity) < 0.05)
  const reading = `${gravity.toFixed(1)} m/s²`
  return body ? `${body.name}, ${reading}` : reading
}
