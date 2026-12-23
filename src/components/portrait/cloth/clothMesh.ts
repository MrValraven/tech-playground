export interface ClothMesh {
  positions: Float32Array
  quads: Int32Array
  sheetQuads: Int32Array
  sheetParticles: Int32Array
  sheetPatterns: Float32Array
  sheetRests: Float32Array
  quadPanels: Uint8Array
}

interface EdgeTable {
  quadEdges: Int32Array
  starts: number[]
  ends: number[]
  firstQuads: number[]
  secondQuads: number[]
}

export function findEdges(quads: Int32Array, pointCount: number): EdgeTable {
  const quadEdges = new Int32Array(quads.length)
  const starts: number[] = []
  const ends: number[] = []
  const firstQuads: number[] = []
  const secondQuads: number[] = []
  const known = new Map<number, number>()
  for (let corner = 0; corner < quads.length; corner++) {
    const quad = corner >> 2
    const start = quads[corner]
    const end = quads[quad * 4 + ((corner + 1) & 3)]
    const key = start < end ? start * pointCount + end : end * pointCount + start
    const edge = known.get(key)
    if (edge === undefined) {
      known.set(key, starts.length)
      quadEdges[corner] = starts.length
      starts.push(start)
      ends.push(end)
      firstQuads.push(quad)
      secondQuads.push(-1)
    } else {
      quadEdges[corner] = edge
      secondQuads[edge] = quad
    }
  }
  return { quadEdges, starts, ends, firstQuads, secondQuads }
}

function refineQuads(quads: Int32Array, edges: EdgeTable, pointCount: number) {
  const quadCount = quads.length / 4
  const refined = new Int32Array(quads.length * 4)
  const edgeStart = pointCount + quadCount
  for (let quad = 0; quad < quadCount; quad++) {
    for (let corner = 0; corner < 4; corner++) {
      const target = (quad * 4 + corner) * 4
      const around = [
        quads[quad * 4 + corner],
        edgeStart + edges.quadEdges[quad * 4 + corner],
        pointCount + quad,
        edgeStart + edges.quadEdges[quad * 4 + ((corner + 3) & 3)],
      ]
      for (let step = 0; step < 4; step++) refined[target + ((corner + step) & 3)] = around[step]
    }
  }
  return refined
}

function averageLinear(values: Float32Array, width: number, quads: Int32Array, edges: EdgeTable) {
  const pointCount = values.length / width
  const quadCount = quads.length / 4
  const refined = new Float32Array((pointCount + quadCount + edges.starts.length) * width)
  refined.set(values)
  for (let quad = 0; quad < quadCount; quad++) {
    for (let axis = 0; axis < width; axis++) {
      let sum = 0
      for (let corner = 0; corner < 4; corner++) sum += values[quads[quad * 4 + corner] * width + axis]
      refined[(pointCount + quad) * width + axis] = sum / 4
    }
  }
  for (let edge = 0; edge < edges.starts.length; edge++) {
    for (let axis = 0; axis < width; axis++) {
      refined[(pointCount + quadCount + edge) * width + axis] =
        (values[edges.starts[edge] * width + axis] + values[edges.ends[edge] * width + axis]) / 2
    }
  }
  return refined
}

function smoothPositions(mesh: ClothMesh, edges: EdgeTable) {
  const { positions, quads } = mesh
  const pointCount = positions.length / 3
  const quadCount = quads.length / 4
  const edgeStart = pointCount + quadCount
  const refined = averageLinear(positions, 3, quads, edges)
  const valences = new Uint8Array(pointCount)
  const isBoundary = new Uint8Array(pointCount)
  const quadSums = new Float32Array(positions.length)
  const edgeSums = new Float32Array(positions.length)
  const rimSums = new Float32Array(positions.length)
  for (let corner = 0; corner < quads.length; corner++) {
    const point = quads[corner]
    valences[point]++
    for (let axis = 0; axis < 3; axis++) quadSums[point * 3 + axis] += refined[(pointCount + (corner >> 2)) * 3 + axis]
  }
  for (let edge = 0; edge < edges.starts.length; edge++) {
    const start = edges.starts[edge]
    const end = edges.ends[edge]
    const isRim = edges.secondQuads[edge] < 0
    for (let axis = 0; axis < 3; axis++) {
      const middle = refined[(edgeStart + edge) * 3 + axis]
      edgeSums[start * 3 + axis] += middle
      edgeSums[end * 3 + axis] += middle
      if (isRim) {
        rimSums[start * 3 + axis] += positions[end * 3 + axis]
        rimSums[end * 3 + axis] += positions[start * 3 + axis]
      } else {
        const first = refined[(pointCount + edges.firstQuads[edge]) * 3 + axis]
        const second = refined[(pointCount + edges.secondQuads[edge]) * 3 + axis]
        refined[(edgeStart + edge) * 3 + axis] = (middle * 2 + first + second) / 4
      }
    }
    if (isRim) {
      isBoundary[start] = 1
      isBoundary[end] = 1
    }
  }
  for (let point = 0; point < pointCount; point++) {
    const valence = valences[point]
    if (valence === 0) continue
    for (let axis = 0; axis < 3; axis++) {
      const index = point * 3 + axis
      refined[index] = isBoundary[point]
        ? (positions[index] * 6 + rimSums[index]) / 8
        : (quadSums[index] / valence + (2 * edgeSums[index]) / valence + (valence - 3) * positions[index]) / valence
    }
  }
  return refined
}

export function refineCloth(mesh: ClothMesh): ClothMesh {
  const particleCount = mesh.positions.length / 3
  const sheetCount = mesh.sheetParticles.length
  const quadCount = mesh.quads.length / 4
  const particleEdges = findEdges(mesh.quads, particleCount)
  const sheetEdges = findEdges(mesh.sheetQuads, sheetCount)
  const sheetParticles = new Int32Array(sheetCount + quadCount + sheetEdges.starts.length)
  sheetParticles.set(mesh.sheetParticles)
  for (let quad = 0; quad < quadCount; quad++) sheetParticles[sheetCount + quad] = particleCount + quad
  for (let corner = 0; corner < mesh.quads.length; corner++) {
    sheetParticles[sheetCount + quadCount + sheetEdges.quadEdges[corner]] =
      particleCount + quadCount + particleEdges.quadEdges[corner]
  }
  const quadPanels = new Uint8Array(quadCount * 4)
  for (let quad = 0; quad < quadPanels.length; quad++) quadPanels[quad] = mesh.quadPanels[quad >> 2]
  return {
    positions: smoothPositions(mesh, particleEdges),
    quads: refineQuads(mesh.quads, particleEdges, particleCount),
    sheetQuads: refineQuads(mesh.sheetQuads, sheetEdges, sheetCount),
    sheetParticles,
    sheetPatterns: averageLinear(mesh.sheetPatterns, 2, mesh.sheetQuads, sheetEdges),
    sheetRests: averageLinear(mesh.sheetRests, 3, mesh.sheetQuads, sheetEdges),
    quadPanels,
  }
}
