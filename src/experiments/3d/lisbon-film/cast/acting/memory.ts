type Store = Float32Array | Float64Array | Uint8Array
type Fields = Record<string, unknown>

const isStore = (value: unknown): value is Store => value instanceof Float32Array || value instanceof Float64Array || value instanceof Uint8Array

export function rememberState(roots: readonly object[], unchanging: ReadonlySet<string>) {
  const seen = new Set<object>()
  const owners: Fields[] = []
  const names: string[] = []
  const values: unknown[] = []
  const stores: Store[] = []
  const contents: Store[] = []

  const visit = (owner: object) => {
    if (seen.has(owner)) return
    seen.add(owner)
    if (isStore(owner)) {
      stores.push(owner)
      contents.push(owner.slice())
      return
    }
    const fields = owner as Fields
    for (const name of Object.keys(fields)) {
      if (unchanging.has(name)) continue
      const value = fields[name]
      if (typeof value === 'object' && value !== null) visit(value)
      const isReplaceable = Object.getOwnPropertyDescriptor(fields, name)?.writable
      if (!isReplaceable) continue
      owners.push(fields)
      names.push(name)
      values.push(value)
    }
  }
  roots.forEach(visit)

  return () => {
    for (let index = 0; index < owners.length; index++) owners[index][names[index]] = values[index]
    for (let index = 0; index < stores.length; index++) stores[index].set(contents[index])
  }
}
