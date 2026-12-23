interface PageLoaderProps {
  pageName: string
  isOpen: boolean
}

export default function PageLoader({ pageName, isOpen }: PageLoaderProps) {
  return (
    <div
      role="status"
      className={`absolute inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-neutral-950 transition-[opacity,visibility] duration-500 ${isOpen ? 'visible opacity-100' : 'invisible opacity-0'}`}
    >
      <p className="text-sm text-white/75">{`Opening ${pageName}`}</p>
      <div aria-hidden="true" className="h-0.5 w-40 overflow-hidden rounded-full bg-white/15">
        <div className={`h-full w-1/3 rounded-full bg-white/85 will-change-transform ${isOpen ? 'animate-page-loader' : ''}`} />
      </div>
    </div>
  )
}
