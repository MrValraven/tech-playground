import { createContext } from 'react'
import type { Object3D } from 'three'

export interface CalloutEntry {
  id: string
  text: string
  anchor: Object3D
}

export interface CalloutRegistry {
  subscribe: (listener: () => void) => () => void
  getEntries: () => readonly CalloutEntry[]
  register: (entry: CalloutEntry) => () => void
}

export function createCalloutRegistry(): CalloutRegistry {
  let entries: readonly CalloutEntry[] = []
  const listeners = new Set<() => void>()
  const publish = (nextEntries: readonly CalloutEntry[]) => {
    entries = nextEntries
    listeners.forEach(listener => listener())
  }

  return {
    subscribe: listener => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    getEntries: () => entries,
    register: entry => {
      publish([...entries, entry])
      return () => publish(entries.filter(({ id }) => id !== entry.id))
    },
  }
}

export const CalloutContext = createContext<CalloutRegistry | null>(null)
