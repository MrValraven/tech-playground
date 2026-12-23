import { useSyncExternalStore } from 'react'
import type { CalloutRegistry } from './calloutRegistry'

interface CalloutOverlayProps {
  registry: CalloutRegistry
}

export default function CalloutOverlay({ registry }: CalloutOverlayProps) {
  const entries = useSyncExternalStore(registry.subscribe, registry.getEntries)

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden select-none">
      <svg className="absolute inset-0 size-full" aria-hidden="true">
        {entries.map(({ id }) => (
          <g key={id} data-callout-line={id} visibility="hidden">
            <polyline fill="none" stroke="var(--stage-ink)" strokeOpacity={0.55} />
            <circle r={2.5} fill="var(--stage-accent)" />
          </g>
        ))}
      </svg>
      {entries.map(({ id, text }) => (
        <span
          key={id}
          data-callout-text={id}
          className="invisible absolute top-0 left-0 text-xs font-medium whitespace-nowrap text-(--stage-ink)"
        >
          {text}
        </span>
      ))}
    </div>
  )
}
