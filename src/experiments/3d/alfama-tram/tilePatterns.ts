import { fillDisc, fillPetal, fillPolygon, paintQuarters, paintTileJoints } from './canvasPaint'
import type { Painter } from './canvasPaint'

export const paintCobaltRosette: Painter = (context, size) => {
  const half = size / 2
  context.fillStyle = '#eef0ec'
  context.fillRect(0, 0, size, size)
  paintQuarters(context, size, () => {
    fillPolygon(context, '#a9c3e2', [[half, half], [half * 0.16, half], [half, half * 0.16]])
    for (const angle of [0.125, 0.375]) fillPetal(context, '#1b4a9a', angle * Math.PI, half * 0.12, half * 0.74, half * 0.26)
    for (const angle of [0, 0.25, 0.5]) fillPetal(context, '#6c9ad2', angle * Math.PI, half * 0.2, half * 0.6, half * 0.12)
    context.strokeStyle = '#1b4a9a'
    context.lineWidth = half * 0.06
    context.beginPath()
    context.arc(0, 0, half * 0.84, 0, Math.PI / 2)
    context.stroke()
    context.beginPath()
    context.arc(half, half, half * 0.36, Math.PI, Math.PI * 1.5)
    context.stroke()
    fillDisc(context, '#1b4a9a', half, half, half * 0.24)
    fillDisc(context, '#e3b23c', half, half, half * 0.11)
    fillDisc(context, '#e3b23c', 0, 0, half * 0.13)
  })
  paintTileJoints(context, size, '#c9cabf', 4)
}

export const paintGreenLozenge: Painter = (context, size) => {
  const half = size / 2
  context.fillStyle = '#d3e3cf'
  context.fillRect(0, 0, size, size)
  paintQuarters(context, size, () => {
    fillPolygon(context, '#1c6a4c', [[0, 0], [half * 0.92, 0], [0, half * 0.92]])
    fillPolygon(context, '#e4eddc', [[0, 0], [half * 0.72, 0], [0, half * 0.7]])
    fillPolygon(context, '#4d9a75', [[0, 0], [half * 0.56, 0], [0, half * 0.56]])
    fillPolygon(context, '#1c6a4c', [[0, 0], [half * 0.3, 0], [0, half * 0.3]])
    fillPolygon(context, '#1c6a4c', [[half, half], [half * 0.62, half], [half, half * 0.62]])
    fillPolygon(context, '#d9b24a', [[half, half], [half * 0.8, half], [half, half * 0.8]])
  })
  paintTileJoints(context, size, '#bccbb8', 4)
}

export const paintDiamondPoint: Painter = (context, size) => {
  const half = size / 2
  context.fillStyle = '#f0ead6'
  context.fillRect(0, 0, size, size)
  for (const [column, row] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const isBlue = (column + row) % 2 === 0
    const shades = isBlue ? ['#7ea6d4', '#4a78b5', '#1d3f78', '#2f5c9c'] : ['#f7dc86', '#e9b93f', '#b87d1c', '#d39a2a']
    const left = column * half + half * 0.07
    const top = row * half + half * 0.07
    const side = half * 0.86
    const middle: [number, number] = [left + side / 2, top + side / 2]
    const corners: [number, number][] = [
      [left, top],
      [left + side, top],
      [left + side, top + side],
      [left, top + side],
    ]
    fillPolygon(context, shades[0], [corners[0], corners[1], middle])
    fillPolygon(context, shades[1], [corners[1], corners[2], middle])
    fillPolygon(context, shades[2], [corners[2], corners[3], middle])
    fillPolygon(context, shades[3], [corners[3], corners[0], middle])
  }
  paintTileJoints(context, size, '#cfc7ae', 4)
}

export const paintLinkedRings: Painter = (context, size) => {
  const half = size / 2
  context.fillStyle = '#dfeaf0'
  context.fillRect(0, 0, size, size)
  paintQuarters(context, size, () => {
    context.strokeStyle = '#24508c'
    context.lineWidth = half * 0.12
    for (const [x, y] of [[0, 0], [half, half]]) {
      context.beginPath()
      context.arc(x, y, half * 0.72, 0, Math.PI * 2)
      context.stroke()
    }
    fillPetal(context, '#24508c', Math.PI / 4, 0, half * 0.6, half * 0.22)
    fillPolygon(context, '#8db6d8', [[half, 0], [half * 0.72, 0], [half, half * 0.28]])
    fillPolygon(context, '#8db6d8', [[0, half], [half * 0.28, half], [0, half * 0.72]])
    fillDisc(context, '#e3b23c', 0, 0, half * 0.12)
    fillDisc(context, '#24508c', half, half, half * 0.2)
    fillDisc(context, '#e3b23c', half, half, half * 0.09)
  })
  paintTileJoints(context, size, '#b9c9d3', 4)
}

export const paintCrimsonLeaf: Painter = (context, size) => {
  const half = size / 2
  context.fillStyle = '#f1e8d2'
  context.fillRect(0, 0, size, size)
  paintQuarters(context, size, () => {
    fillPolygon(context, '#93342c', [[half, 0], [half, half * 0.42], [half * 0.58, 0]])
    fillPolygon(context, '#93342c', [[0, half], [half * 0.42, half], [0, half * 0.58]])
    fillPetal(context, '#93342c', Math.PI / 4, half * 0.1, half * 1.3, half * 0.34)
    fillPetal(context, '#e0a985', Math.PI / 4, half * 0.3, half * 1.08, half * 0.14)
    fillPetal(context, '#33617a', 0, half * 0.1, half * 0.52, half * 0.18)
    fillPetal(context, '#33617a', Math.PI / 2, half * 0.1, half * 0.52, half * 0.18)
    fillDisc(context, '#33617a', 0, 0, half * 0.12)
  })
  paintTileJoints(context, size, '#d0c5a9', 4)
}

export const paintGlazeRelief: Painter = (context, size) => {
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, size, size)
  paintTileJoints(context, size, '#000000', 12)
  paintTileJoints(context, size, '#404040', 5)
}

export const paintHoneyStar: Painter = (context, size) => {
  const half = size / 2
  context.fillStyle = '#f3ecd8'
  context.fillRect(0, 0, size, size)
  paintQuarters(context, size, () => {
    fillPolygon(context, '#d79a2e', [[0, 0], [half * 0.66, half * 0.24], [half * 0.36, half * 0.36], [half * 0.24, half * 0.66]])
    fillPolygon(context, '#8a4a1c', [[0, 0], [half * 0.4, half * 0.15], [half * 0.22, half * 0.22], [half * 0.15, half * 0.4]])
    fillPolygon(context, '#5f7d3c', [[half, half], [half * 0.56, half * 0.82], [half * 0.72, half * 0.72], [half * 0.82, half * 0.56]])
    context.strokeStyle = '#5f7d3c'
    context.lineWidth = half * 0.05
    context.beginPath()
    context.arc(half, half, half * 0.66, Math.PI, Math.PI * 1.5)
    context.stroke()
  })
  paintTileJoints(context, size, '#d3c8a9', 4)
}

export const paintSeaWave: Painter = (context, size) => {
  const half = size / 2
  context.fillStyle = '#eaf1ec'
  context.fillRect(0, 0, size, size)
  paintQuarters(context, size, () => {
    context.lineWidth = half * 0.13
    for (const [radius, color] of [[0.92, '#1f6f78'], [0.68, '#5aa5a5'], [0.44, '#1f6f78']] as const) {
      context.strokeStyle = color
      context.beginPath()
      context.arc(half, 0, half * radius, Math.PI / 2, Math.PI)
      context.stroke()
    }
    fillDisc(context, '#e2a63a', half, 0, half * 0.2)
    fillPolygon(context, '#1f6f78', [[0, half], [half * 0.22, half], [0, half * 0.78]])
  })
  paintTileJoints(context, size, '#c3d2cb', 4)
}

export const paintInkGarland: Painter = (context, size) => {
  const half = size / 2
  context.fillStyle = '#f5f3ec'
  context.fillRect(0, 0, size, size)
  paintQuarters(context, size, () => {
    fillPetal(context, '#33508a', Math.PI / 4, half * 0.16, half * 0.92, half * 0.3)
    fillPetal(context, '#f5f3ec', Math.PI / 4, half * 0.34, half * 0.76, half * 0.1)
    for (const angle of [0.06, 0.44]) fillPetal(context, '#7f9ccb', angle * Math.PI, half * 0.42, half * 0.96, half * 0.14)
    fillDisc(context, '#33508a', 0, 0, half * 0.1)
    fillPolygon(context, '#33508a', [[half, half], [half * 0.84, half], [half, half * 0.84]])
  })
  paintTileJoints(context, size, '#d3d3c9', 4)
}
