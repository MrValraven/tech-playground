import { use, useEffect } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { SceneReadyContext } from '../page/sceneReadyContext'

export interface StageFrameProps {
  title: string
  description: string
  background: string
  ink: string
  accent: string
  graphicsProblem: string | null
  controls: ReactNode
  children: ReactNode
}

export default function StageFrame({
  title,
  description,
  background,
  ink,
  accent,
  graphicsProblem,
  controls,
  children,
}: StageFrameProps) {
  const markSceneReady = use(SceneReadyContext)
  const palette = {
    '--stage-background': background,
    '--stage-ink': ink,
    '--stage-accent': accent,
  } as CSSProperties

  useEffect(() => {
    if (graphicsProblem) markSceneReady()
  }, [graphicsProblem, markSceneReady])

  return (
    <div className="@container h-full" style={palette}>
      <div className="flex h-full flex-col bg-(--stage-background) text-(--stage-ink) @3xl:flex-row">
        <div className="relative min-h-0 min-w-0 flex-1">
          {graphicsProblem ? (
            <p className="flex h-full items-center justify-center p-8 text-center text-sm">{graphicsProblem}</p>
          ) : (
            children
          )}
        </div>
        <section
          aria-label={`${title} controls`}
          className="flex max-h-[45%] shrink-0 flex-col gap-6 overflow-y-auto px-6 py-6 @3xl:max-h-none @3xl:w-72 @3xl:py-10 @3xl:pr-8 @3xl:pl-2"
        >
          <header>
            <h1 className="m-0 text-2xl leading-tight font-semibold tracking-tight text-balance text-(--stage-ink)">
              {title}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-pretty opacity-75">{description}</p>
          </header>
          {controls}
        </section>
      </div>
    </div>
  )
}
