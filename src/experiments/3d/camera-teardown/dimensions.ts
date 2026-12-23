export const BODY = {
  halfWidth: 6.9,
  halfDepth: 1.6,
  cornerRadius: 1.45,
  splitDepth: -0.9,
  wrapBottom: 0.55,
  wrapTop: 5.75,
  deckTop: 6.5,
  housingTop: 7.4,
}

export const LENS_AXIS = { x: 0.9, y: 3.15 }

export const IRIS = {
  bladeCount: 10,
  openRadius: 1.55,
  pivotRadius: 1.93,
  bladeWidth: 0.74,
}

export const APERTURE_STOPS = ['1.4', '2', '2.8', '4', '5.6', '8', '11', '16'] as const
export const APERTURE_LABEL_SPACING = 0.31

export function apertureNumberAt(stop: number) {
  return 1.4 * Math.SQRT2 ** stop
}

export function apertureRingAngleAt(stop: number) {
  return (stop - (APERTURE_STOPS.length - 1) / 2) * APERTURE_LABEL_SPACING
}

export function irisBladeAngleAt(stop: number) {
  const openingRadius = (IRIS.openRadius * apertureNumberAt(0)) / apertureNumberAt(stop)
  return 2 * Math.asin((IRIS.openRadius - openingRadius) / (2 * IRIS.pivotRadius))
}
