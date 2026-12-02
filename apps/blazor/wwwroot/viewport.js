// Reports the window width to Shell.razor on load and on each resize, so the End panel docks or
// overlays by the same rev7 geometry apps/react/src/App.tsx resolves from window.innerWidth.
// ponytail: one listener per page, which holds while the page mounts one Shell.
let listener

export function watchWidth(shell) {
  window.removeEventListener('resize', listener)
  listener = () => shell.invokeMethodAsync('SetViewportWidth', window.innerWidth)
  window.addEventListener('resize', listener)
  return window.innerWidth
}

export function unwatchWidth() {
  window.removeEventListener('resize', listener)
}
