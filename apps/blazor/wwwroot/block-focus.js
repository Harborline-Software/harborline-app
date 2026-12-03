export function focus(id) {
  document.getElementById(id)?.focus()
}

export function focusWithin(id) {
  document.getElementById(id)?.querySelector('button')?.focus()
}
