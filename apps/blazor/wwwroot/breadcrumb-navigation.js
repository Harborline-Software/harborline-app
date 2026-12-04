const listeners = new Map()

export function connect(selector, dotnet) {
  disconnect(selector)
  const nav = document.querySelector(selector)
  if (!nav) return
  const click = event => {
    const link = event.target?.closest?.('a')
    if (!link || !nav.contains(link) || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    dotnet.invokeMethodAsync('Follow', link.getAttribute('href'))
  }
  nav.addEventListener('click', click)
  listeners.set(selector, { nav, click })
}

export function disconnect(selector) {
  const listener = listeners.get(selector)
  if (!listener) return
  listener.nav.removeEventListener('click', listener.click)
  listeners.delete(selector)
}
