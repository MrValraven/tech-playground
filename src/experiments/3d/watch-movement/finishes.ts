import { CanvasTexture, MeshPhysicalMaterial, MeshStandardMaterial, RepeatWrapping } from 'three'

const TEXTURE_SIZE = 512

function createTexture(unitsPerTile: number, paint: (context: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = TEXTURE_SIZE
  canvas.height = TEXTURE_SIZE
  const context = canvas.getContext('2d')
  if (!context) throw new Error('The watch finishes need a 2D canvas context, and this browser refused to create one.')
  paint(context)
  const texture = new CanvasTexture(canvas)
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.repeat.set(1 / unitsPerTile, 1 / unitsPerTile)
  texture.anisotropy = 8
  return texture
}

function paintGenevaStripes(context: CanvasRenderingContext2D) {
  const stripeCount = 2
  const stripeWidth = TEXTURE_SIZE / stripeCount
  for (let stripe = 0; stripe < stripeCount; stripe++) {
    const gradient = context.createLinearGradient(stripe * stripeWidth, 0, (stripe + 1) * stripeWidth, 0)
    gradient.addColorStop(0, '#3a3a3a')
    gradient.addColorStop(0.5, '#a8a8a8')
    gradient.addColorStop(0.97, '#f4f4f4')
    gradient.addColorStop(1, '#3a3a3a')
    context.fillStyle = gradient
    context.fillRect(stripe * stripeWidth, 0, stripeWidth, TEXTURE_SIZE)
  }
}

function paintPerlage(context: CanvasRenderingContext2D) {
  const spotsPerSide = 4
  const spacing = TEXTURE_SIZE / spotsPerSide
  context.fillStyle = '#777777'
  context.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE)
  for (let row = -1; row <= spotsPerSide; row++) {
    for (let column = -1; column <= spotsPerSide; column++) {
      const x = (column + 0.5) * spacing
      const y = (row + 0.5) * spacing
      for (let ring = 12; ring > 0; ring--) {
        context.beginPath()
        context.arc(x, y, (ring / 12) * spacing * 0.68, 0, Math.PI * 2)
        context.fillStyle = ring % 2 === 0 ? '#606060' : '#b4b4b4'
        context.fill()
      }
    }
  }
}

const genevaStripes = createTexture(3.2, paintGenevaStripes)
const perlage = createTexture(3.4, paintPerlage)

export const finishes = {
  plate: new MeshStandardMaterial({
    color: '#8f969b',
    metalness: 1,
    roughness: 0.5,
    roughnessMap: perlage,
    bumpMap: perlage,
    bumpScale: 0.35,
  }),
  bridge: new MeshStandardMaterial({
    color: '#d5d8da',
    metalness: 1,
    roughness: 0.42,
    roughnessMap: genevaStripes,
    bumpMap: genevaStripes,
    bumpScale: 2.2,
  }),
  bridgeEdge: new MeshStandardMaterial({ color: '#eef0f1', metalness: 1, roughness: 0.12 }),
  brass: new MeshStandardMaterial({ color: '#d9a441', metalness: 1, roughness: 0.27 }),
  gold: new MeshStandardMaterial({ color: '#f0b95a', metalness: 1, roughness: 0.16 }),
  steel: new MeshStandardMaterial({ color: '#d3d8dc', metalness: 1, roughness: 0.24 }),
  bluedSteel: new MeshStandardMaterial({ color: '#3f6bf0', metalness: 0.9, roughness: 0.24 }),
  ruby: new MeshPhysicalMaterial({
    color: '#d1123f',
    emissive: '#5c0418',
    metalness: 0,
    roughness: 0.08,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
  }),
  slot: new MeshStandardMaterial({ color: '#16204a', metalness: 0.6, roughness: 0.6 }),
}
