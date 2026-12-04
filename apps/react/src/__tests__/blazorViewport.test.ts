import { afterEach, beforeEach, expect, it, vi } from 'vitest'
// @ts-expect-error The host's script ships without type declarations; Viewport below states the part tested.
import * as script from '../../../blazor/wwwroot/viewport.js'

// The Blazor host's apps/blazor/wwwroot/viewport.js, run here because bUnit cannot run JavaScript. Blazor's @onclick:preventDefault
// is fixed at render time, so the script decides per click what Blazor's handlers see. Expected values are literals.
interface Viewport { watchKeys(shell: { invokeMethodAsync(method: string, ...args: unknown[]): Promise<unknown> }): void; settingsOpen(open: boolean): void; unwatchWidth(): void }
const viewport = script as Viewport
const shell = { invokeMethodAsync: vi.fn(() => Promise.resolve()) }
// Blazor's handlers listen on the document; this stands in for a link's @onclick with @onclick:preventDefault.
const blazor = vi.fn((event: Event) => event.preventDefault())

beforeEach(() => {
  viewport.watchKeys(shell)
  document.addEventListener('click', blazor)
  document.body.innerHTML = '<a href="#assets"><span>Assets</span></a><button type="button">Plain</button>'
})
afterEach(() => { viewport.settingsOpen(false); viewport.unwatchWidth(); document.removeEventListener('click', blazor); blazor.mockClear(); shell.invokeMethodAsync.mockClear(); document.body.innerHTML = '' })

const click = (target: Element, init: MouseEventInit = {}) => {
  const event = new MouseEvent('click', { bubbles: true, cancelable: true, ...init })
  target.dispatchEvent(event)
  return event
}

// P6: a modified click on a link opens it the browser's way (a new tab or window), so Blazor's handler never sees it.
it('keeps a Ctrl, Cmd, Shift or Alt click on a link from the Blazor handlers', () => {
  const label = document.querySelector('a span')!
  for (const modifier of ['ctrlKey', 'metaKey', 'shiftKey', 'altKey']) expect(click(label, { [modifier]: true }).defaultPrevented).toBe(false)
  expect(blazor).not.toHaveBeenCalled()
  expect(click(label).defaultPrevented).toBe(true)
  expect(click(document.querySelector('button')!, { ctrlKey: true }).defaultPrevented).toBe(true)
  expect(blazor).toHaveBeenCalledTimes(2)
})

const key = (target: EventTarget, init: KeyboardEventInit) => {
  const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })
  target.dispatchEvent(event)
  return event
}

// P8: Ctrl+/ opens Help and keyboard shortcuts; / goes to Search settings where it is on the page, and a field with focus keeps it.
it('routes Ctrl+/ to the Shell and / to Search settings', () => {
  expect(key(document.body, { key: '/', ctrlKey: true }).defaultPrevented).toBe(true)
  expect(shell.invokeMethodAsync).toHaveBeenCalledWith('OpenShortcutsByKey')
  document.body.insertAdjacentHTML('beforeend', '<div class="happ-setq"><input type="search" aria-label="Search settings"></div>')
  const search = document.querySelector('input')!
  expect(key(document.body, { key: '/' }).defaultPrevented).toBe(true)
  expect(document.activeElement).toBe(search)
  expect(key(search, { key: '/' }).defaultPrevented).toBe(false)
})

// P8: while Settings is open the Shell routes no pane shortcut, so the keys are the browser's, as App.tsx leaves them.
it('leaves the pane shortcuts to the browser while Settings is open', () => {
  const panes: KeyboardEventInit[] = [{ key: 'j', ctrlKey: true }, { key: 'b', ctrlKey: true, shiftKey: true }, { key: 'b', ctrlKey: true, altKey: true }]
  viewport.settingsOpen(true)
  for (const init of panes) expect(key(document.body, init).defaultPrevented).toBe(false)
  expect(shell.invokeMethodAsync).not.toHaveBeenCalled()
  viewport.settingsOpen(false)
  expect(key(document.body, panes[0]).defaultPrevented).toBe(true)
  expect(shell.invokeMethodAsync).toHaveBeenCalledWith('TogglePaneByKey', 'bottom-panel')
})
