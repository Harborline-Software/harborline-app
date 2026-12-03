const listeners = new Map()

export function connect(id, dotnet) {
  disconnect(id)
  const nav = document.getElementById(id)
  if (!nav) return
  const click = event => {
    const link = event.target?.closest?.('a')
    if (!link || !nav.contains(link) || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    dotnet.invokeMethodAsync('Follow', link.getAttribute('href'))
  }
  nav.addEventListener('click', click)
  listeners.set(id, { nav, click })
}

export function disconnect(id) {
  const listener = listeners.get(id)
  if (!listener) return
  listener.nav.removeEventListener('click', listener.click)
  listeners.delete(id)
}
