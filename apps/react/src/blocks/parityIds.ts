// Test-only normalization of the platform Tabs ids; app-owned ids remain literal.
export function canonicalizeIds(root: Element): void {
  const elements = [root, ...root.querySelectorAll('*')]
  const generated = new Map<string, string>()
  for (const element of elements) {
    const id = element.getAttribute('id')
    if (id && /^hl-tabs-.+-(?:tab-.+|panel)$/.test(id) && ['tab', 'tabpanel'].includes(element.getAttribute('role') ?? '')) {
      if (!generated.has(id)) generated.set(id, `id-${generated.size + 1}`)
    }
  }
  const ids = new Set(elements.map(element => element.getAttribute('id')).filter((id): id is string => id !== null))
  for (const element of elements) {
    const id = element.getAttribute('id')
    if (id && generated.has(id)) element.setAttribute('id', generated.get(id)!)
    for (const name of ['aria-controls', 'aria-labelledby', 'aria-describedby', 'aria-owns', 'for', 'href']) {
      const value = element.getAttribute(name)
      if (!value || (name === 'href' && !value.startsWith('#'))) continue
      const refs = name === 'href' ? [value.slice(1)] : value.trim().split(/\s+/)
      for (const ref of refs) if (!ids.has(ref)) throw new Error(`Missing id reference: ${ref}`)
      element.setAttribute(name, (name === 'href' ? '#' : '') + refs.map(ref => generated.get(ref) ?? ref).join(' '))
    }
  }
}
