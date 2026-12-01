// Reports the window width to Shell.razor on load and on each resize, so the End panel docks or
// overlays by the same rev7 geometry apps/react/src/App.tsx resolves from window.innerWidth; and routes
// the prototype's pane shortcuts (Ctrl+Shift+B, Ctrl+J, Ctrl+Alt+B) to the Shell, as App.tsx does.
// ponytail: one listener each per page, which holds while the page mounts one Shell.
let listener
let keys

export function watchWidth(shell) {
  window.removeEventListener('resize', listener)
  listener = () => shell.invokeMethodAsync('SetViewportWidth', window.innerWidth)
  window.addEventListener('resize', listener)
  return window.innerWidth
}

export function watchKeys(shell) {
  window.removeEventListener('keydown', keys)
  keys = event => {
    if (!(event.ctrlKey || event.metaKey)) return
    const key = event.key.toLowerCase()
    const pane = key === 'j' && !event.shiftKey && !event.altKey ? 'bottom-panel'
      : key === 'b' && event.shiftKey && !event.altKey ? 'end-sidebar' : key === 'b' && event.altKey && !event.shiftKey ? 'end-panel' : null
    if (!pane) return
    event.preventDefault()
    shell.invokeMethodAsync('TogglePaneByKey', pane)
  }
  window.addEventListener('keydown', keys)
}

export function unwatchWidth() {
  window.removeEventListener('resize', listener)
  window.removeEventListener('keydown', keys)
}
