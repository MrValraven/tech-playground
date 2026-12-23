import type { Vector3 } from 'three'

export type Restore = () => void

export function rememberValues(...lists: Float64Array[]): Restore {
  const copies = lists.map(list => list.slice())
  return () => lists.forEach((list, index) => list.set(copies[index]))
}

export function rememberVectors(...vectors: Vector3[]): Restore {
  const copies = vectors.map(vector => vector.clone())
  return () => vectors.forEach((vector, index) => vector.copy(copies[index]))
}

export function rememberFields<Fields extends object>(target: Fields): Restore {
  const copy = { ...target }
  return () => {
    Object.assign(target, copy)
  }
}

export function rememberAll(...memories: Restore[]): Restore {
  return () => memories.forEach(restore => restore())
}
