import { Suspense, useEffect, useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import PageLoader from '../components/page/PageLoader'
import { SceneReadyContext } from '../components/page/sceneReadyContext'
import { experiments } from '../experiments'
import type { Experiment } from '../experiments'

function MountSignal({ onMount }: { onMount: () => void }) {
  useEffect(() => onMount(), [onMount])
  return null
}

function OpeningExperiment({ experiment }: { experiment: Experiment }) {
  const { name, Component, hasScene } = experiment
  const [isLoaderPainted, setIsLoaderPainted] = useState(false)
  const [isReady, setIsReady] = useState(false)
  const [markReady] = useState(() => () => setIsReady(true))

  useEffect(() => {
    let paintTimer = 0
    const frame = requestAnimationFrame(() => {
      paintTimer = window.setTimeout(() => setIsLoaderPainted(true))
    })
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(paintTimer)
    }
  }, [])

  return (
    <div className="relative h-full" aria-busy={!isReady}>
      {isLoaderPainted && (
        <SceneReadyContext value={markReady}>
          <Suspense fallback={null}>
            <Component />
            {!hasScene && <MountSignal onMount={markReady} />}
          </Suspense>
        </SceneReadyContext>
      )}
      <PageLoader pageName={name} isOpen={!isReady} />
    </div>
  )
}

export default function ExperimentPage() {
  const { slug } = useParams<{ slug: string }>()
  const experiment = experiments.find(e => e.slug === slug)

  if (!experiment) return <Navigate to="/" replace />

  return <OpeningExperiment key={experiment.slug} experiment={experiment} />
}
