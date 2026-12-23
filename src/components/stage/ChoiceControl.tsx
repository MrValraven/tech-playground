import { useId } from 'react'

interface Choice<Value extends string> {
  value: Value
  label: string
}

interface ChoiceControlProps<Value extends string> {
  label: string
  value: Value
  choices: readonly Choice<Value>[]
  onChange: (value: Value) => void
}

export default function ChoiceControl<Value extends string>({
  label,
  value,
  choices,
  onChange,
}: ChoiceControlProps<Value>) {
  const groupName = useId()

  return (
    <fieldset className="m-0 border-0 p-0">
      <legend className="mb-2 p-0 text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {choices.map(choice => (
          <label
            key={choice.value}
            className="flex min-h-9 cursor-pointer items-center rounded-md border border-(--stage-ink)/25 px-3 text-sm transition-colors hover:border-(--stage-ink)/60 has-checked:border-(--stage-ink) has-checked:bg-(--stage-ink) has-checked:text-(--stage-background) has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--stage-accent)"
          >
            <input
              type="radio"
              name={groupName}
              value={choice.value}
              checked={choice.value === value}
              onChange={() => onChange(choice.value)}
              className="sr-only"
            />
            {choice.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
