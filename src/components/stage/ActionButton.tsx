import type { ReactNode } from 'react'

interface ActionButtonProps {
  onClick: () => void
  children: ReactNode
}

export default function ActionButton({ onClick, children }: ActionButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-h-10 w-full cursor-pointer rounded-md bg-(--stage-ink) px-4 text-sm font-medium text-(--stage-background) transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--stage-accent)"
    >
      {children}
    </button>
  )
}
