import { lazy } from 'react'
import type { ComponentType, LazyExoticComponent } from 'react'

type ExperimentModule = { default: ComponentType }
const modules = import.meta.glob<ExperimentModule>([
  './experiments/*/index.tsx',
  './experiments/3d/*/index.tsx',
])

export interface Experiment {
  slug: string
  name: string
  Component: LazyExoticComponent<ComponentType>
  hasScene: boolean
}

export interface ExperimentGroup {
  name: string
  experiments: Experiment[]
}

const isThreeDimensional = (path: string) => path.startsWith('./experiments/3d/')

function slugToName(slug: string): string {
  return slug
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

function collectExperiments(belongsToGroup: (path: string) => boolean): Experiment[] {
  return Object.entries(modules)
    .filter(([path]) => belongsToGroup(path))
    .map(([path, load]) => {
      const slug = path.split('/').at(-2) ?? path
      return { slug, name: slugToName(slug), Component: lazy(load), hasScene: isThreeDimensional(path) }
    })
    .sort((first, second) => first.slug.localeCompare(second.slug))
}

export const experimentGroups: ExperimentGroup[] = [
  { name: '3D', experiments: collectExperiments(isThreeDimensional) },
  { name: 'Interface', experiments: collectExperiments(path => !isThreeDimensional(path)) },
]

export const experiments: Experiment[] = experimentGroups.flatMap(group => group.experiments)
