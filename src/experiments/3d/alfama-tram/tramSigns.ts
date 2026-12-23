import { CanvasTexture, MeshStandardMaterial, SRGBColorSpace } from 'three'

const LETTERING = '"Helvetica Neue", Helvetica, Arial, sans-serif'

function paintSign(width: number, height: number, paint: (context: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('The tram paints its route signs on a 2D canvas, and this browser refused to create one.')
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  paint(context)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 16
  return texture
}

const destination = paintSign(1024, 340, context => {
  context.fillStyle = '#11100f'
  context.fillRect(0, 0, 1024, 340)
  context.fillStyle = '#fff2cf'
  context.font = `800 300px ${LETTERING}`
  context.fillText('28', 200, 186, 340)
  context.fillRect(398, 50, 8, 240)
  context.font = `700 128px ${LETTERING}`
  context.fillText('Prazeres', 712, 124, 560)
  context.font = `500 82px ${LETTERING}`
  context.fillText('Graça · Alfama', 712, 238, 560)
})

const sideRoute = paintSign(1024, 150, context => {
  context.fillStyle = '#11100f'
  context.fillRect(0, 0, 1024, 150)
  context.fillStyle = '#fff2cf'
  context.font = `800 128px ${LETTERING}`
  context.fillText('28', 110, 82)
  context.font = `600 68px ${LETTERING}`
  context.fillText('Graça · Alfama · Prazeres', 610, 80, 780)
})

const fleetNumber = paintSign(512, 256, context => {
  context.clearRect(0, 0, 512, 256)
  context.fillStyle = '#1f1a14'
  context.font = `800 200px ${LETTERING}`
  context.fillText('565', 256, 138)
})

const operatorName = paintSign(1024, 200, context => {
  context.clearRect(0, 0, 1024, 200)
  context.fillStyle = '#1f1a14'
  context.font = `700 140px ${LETTERING}`
  context.letterSpacing = '34px'
  context.fillText('CARRIS', 530, 108)
})

const litSign = (map: CanvasTexture) =>
  new MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.25, roughness: 0.3 })
const decal = (map: CanvasTexture) =>
  new MeshStandardMaterial({ map, transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 })

export const tramSigns = {
  destination: litSign(destination),
  sideRoute: litSign(sideRoute),
  fleetNumber: decal(fleetNumber),
  operatorName: decal(operatorName),
}

export function lightSigns(lampShare: number) {
  tramSigns.destination.emissiveIntensity = 0.25 + lampShare * 1.1
  tramSigns.sideRoute.emissiveIntensity = 0.2 + lampShare * 0.9
}
