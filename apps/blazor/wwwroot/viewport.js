// Reports the window width to Shell.razor on load and on each resize, so the End panel docks or
// overlays by the same rev7 geometry apps/react/src/App.tsx resolves from window.innerWidth; and routes
// the prototype's pane shortcuts (Ctrl+Shift+B, Ctrl+J, Ctrl+Alt+B), Ctrl+, (Settings), Ctrl+/ (Help and keyboard shortcuts) and
// Escape (close Settings) to the Shell, as App.tsx does. While Settings is open (the Shell reports it through settingsOpen) the pane
// shortcuts are the browser's. "/" goes to Search settings where it is on the page, as SettingsNav does in React. A modified click on a link (Ctrl, Cmd, Shift or Alt) is the browser's, a new tab or window, as follow() in
// apps/react/src/blocks/BannerTitle.tsx leaves it: Blazor's @onclick:preventDefault is fixed at render time, so the click never
// reaches Blazor's handlers.
// ponytail: one listener each per page, which holds while the page mounts one Shell.
let listener
let keys
let inSettings = false
const links = event => {
  if ((event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) && event.target.closest?.('a[href]')) event.stopPropagation()
}

export function watchWidth(shell) {
  window.removeEventListener('resize', listener)
  listener = () => shell.invokeMethodAsync('SetViewportWidth', window.innerWidth)
  window.addEventListener('resize', listener)
  return window.innerWidth
}

export function watchKeys(shell) {
  window.removeEventListener('keydown', keys)
  keys = event => {
    if (event.key === 'Escape' && !event.defaultPrevented) { shell.invokeMethodAsync('EscapeByKey'); return }
    if (event.key === '/' && !(event.ctrlKey || event.metaKey || event.altKey)) {
      const search = document.querySelector('.happ-setq input')
      if (!search || event.target.closest?.('input, textarea, select, [contenteditable]')) return
      event.preventDefault()
      search.focus()
      return
    }
    if (!(event.ctrlKey || event.metaKey)) return
    if (event.key === ',' && !event.shiftKey && !event.altKey) { event.preventDefault(); shell.invokeMethodAsync('OpenSettingsByKey'); return }
    if (event.key === '/' && !event.shiftKey && !event.altKey) { event.preventDefault(); shell.invokeMethodAsync('OpenShortcutsByKey'); return }
    if (inSettings) return
    const key = event.key.toLowerCase()
    const pane = key === 'j' && !event.shiftKey && !event.altKey ? 'bottom-panel'
      : key === 'b' && event.shiftKey && !event.altKey ? 'end-sidebar' : key === 'b' && event.altKey && !event.shiftKey ? 'end-panel' : null
    if (!pane) return
    event.preventDefault()
    shell.invokeMethodAsync('TogglePaneByKey', pane)
  }
  window.addEventListener('keydown', keys)
  window.addEventListener('click', links, true)
}

export function settingsOpen(open) {
  inSettings = open
}

export function unwatchWidth() {
  window.removeEventListener('resize', listener)
  window.removeEventListener('keydown', keys)
  window.removeEventListener('click', links, true)
}
