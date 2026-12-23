import { useId } from 'react'

interface RangeControlProps {
  label: string
  value: number
  min: number
  max: number
  step: number
  formatValue?: (value: number) => string
  onChange: (value: number) => void
}

export default function RangeControl({
  label,
  value,
  min,
  max,
  step,
  formatValue = String,
  onChange,
}: RangeControlProps) {
  const inputId = useId()
  const readableValue = formatValue(value)

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <label htmlFor={inputId} className="font-medium">
          {label}
        </label>
        <output htmlFor={inputId} className="tabular-nums opacity-75">
          {readableValue}
        </output>
      </div>
      <input
        id={inputId}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={readableValue}
        onChange={event => onChange(event.target.valueAsNumber)}
        className="mt-1 h-6 w-full cursor-pointer accent-(--stage-accent)"
      />
    </div>
  )
}
