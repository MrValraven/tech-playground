import { useParams, useRouteError } from 'react-router-dom'
import { experiments } from '../../experiments'

const DOWNLOAD_FAILURE = /dynamically imported module|importing a module script failed/i

function explain(error: unknown, pageName: string) {
  const reason = error instanceof Error ? error.message : String(error)
  if (DOWNLOAD_FAILURE.test(reason)) {
    return `The code for ${pageName} could not be downloaded. Check that the playground is still running in the terminal, then reload.`
  }
  return `${pageName} stopped because of this error: ${reason}`
}

export default function PageError() {
  const error = useRouteError()
  const { slug } = useParams<{ slug: string }>()
  const pageName = experiments.find(experiment => experiment.slug === slug)?.name ?? 'This page'

  return (
    <div role="alert" className="flex h-full flex-col items-center justify-center gap-5 p-8 text-center">
      <p className="max-w-md text-sm leading-relaxed text-pretty text-white/80">{explain(error, pageName)}</p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="cursor-pointer rounded-md bg-white/90 px-4 py-2 text-sm font-medium text-neutral-950 transition-colors hover:bg-white"
      >
        Reload page
      </button>
    </div>
  )
}
