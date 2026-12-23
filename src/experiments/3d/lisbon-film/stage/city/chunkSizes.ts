export interface ChunkSize {
  mostTriangles: number
  shortestSide: number
}

export const pieceChunks: ChunkSize = { mostTriangles: 9000, shortestSide: 10 }
export const wallChunks: ChunkSize = { mostTriangles: 9000, shortestSide: 10 }
