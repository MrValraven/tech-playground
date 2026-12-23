interface ToggleControlProps {
  label: string
  isOn: boolean
  onChange: (isOn: boolean) => void
}

export default function ToggleControl({ label, isOn, onChange }: ToggleControlProps) {
  return (
    <label className="flex min-h-8 cursor-pointer items-center justify-between gap-3 text-sm font-medium">
      {label}
      <input
        type="checkbox"
        role="switch"
        checked={isOn}
        onChange={event => onChange(event.target.checked)}
        className="size-5 cursor-pointer accent-(--stage-accent)"
      />
    </label>
  )
}
