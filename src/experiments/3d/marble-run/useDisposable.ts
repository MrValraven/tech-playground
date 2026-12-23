import { useEffect, useMemo } from 'react'

interface Disposable {
  dispose: () => void
}

export function useDisposable<Resources extends Record<string, Disposable>>(createResources: () => Resources) {
  const resources = useMemo(() => createResources(), [createResources])
  useEffect(() => () => Object.values(resources).forEach(resource => resource.dispose()), [resources])
  return resources
}
