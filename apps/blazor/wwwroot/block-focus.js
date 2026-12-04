export function focusWithin(selector) {
  document.querySelector(selector)?.querySelector('button')?.focus()
}
