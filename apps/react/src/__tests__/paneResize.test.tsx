import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

// The rev7 frame's resize handles and the Banner's pane switches (DES-0008 prototype: banner.panes, SPLIT).
// Expected sizes are the prototype's SPLIT literals: rail 180-360 (default 236, folds below 150), panel 320-900 (default 480),
// bottom 120-520 (default 220). Mirrors ShellResizeTests in the Blazor lane.
const KEY = 'happ.shell.layout'
const handles = (container: HTMLElement) => [...container.querySelectorAll('[role="separator"][data-split]')].map(handle => handle.getAttribute('data-split'))
const panes = (container: HTMLElement) => [...container.querySelectorAll('[data-pane]')].map(pane => pane.getAttribute('data-pane'))
const handle = (container: HTMLElement, pane: string) => container.querySelector<HTMLElement>(`[role="separator"][data-split="${pane}"]`)!
const switches = (container: HTMLElement) => [...container.querySelectorAll<HTMLButtonElement>('[data-pane="banner"] [data-block-kind="nav.bar"] button')]
  .map(button => [button.getAttribute('aria-label'), button.getAttribute('aria-pressed')])

async function renderApp() {
  vi.stubEnv('VITE_AUTHORIZATION_FIXTURE', '1')
  const { App } = await import('../App')
  const view = render(<App />)
  await waitFor(() => expect(panes(view.container)).toContain('banner'))
  return view
}

beforeEach(() => {
  window.localStorage.clear()
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1400 })
})
afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); window.history.replaceState({}, '', '/'); window.localStorage.clear() })

it('draws the End sidebar, Bottom panel and End panel switches at the Banner end, all off', async () => {
  const { container } = await renderApp()
  expect(switches(container)).toEqual([['End sidebar', 'false'], ['Bottom panel', 'false'], ['End panel', 'false']])
  const banner = container.querySelector('[data-pane="banner"]')!
  expect([...banner.querySelectorAll('[data-block-kind]')].map(block => block.getAttribute('data-block-kind'))).toEqual(['banner.title', 'nav.bar'])
  expect(banner.querySelector('[role="group"][aria-label="Layout"]')).not.toBeNull()
})

it('opens and closes each pane from its switch, with an empty state where the app has nothing yet', async () => {
  const { container } = await renderApp()
  fireEvent.click(screen.getByRole('button', { name: 'End sidebar' }))
  expect(screen.getByRole('button', { name: 'End sidebar' })).toHaveAttribute('aria-pressed', 'true')
  expect(container.querySelector('[data-pane="end-sidebar"]')).toHaveTextContent('Nothing here yet')
  fireEvent.click(screen.getByRole('button', { name: 'Bottom panel' }))
  expect(container.querySelector('[data-pane="bottom-panel"]')).toHaveTextContent('Nothing here yet')
  fireEvent.click(screen.getByRole('button', { name: 'End panel' }))
  expect([...container.querySelectorAll('[data-pane="end-panel"] [role="tab"]')].map(tab => tab.textContent)).toEqual(['Pilot'])
  expect(container.querySelector('[data-pane="end-panel"] [data-panel-id="pilot"]')).toHaveTextContent('Pilot sees what you see')
  expect(switches(container)).toEqual([['End sidebar', 'true'], ['Bottom panel', 'true'], ['End panel', 'true']])
  expect(panes(container)).toEqual(['navigation', 'banner', 'main', 'end-sidebar', 'end-panel', 'bottom-panel'])

  for (const name of ['End sidebar', 'Bottom panel', 'End panel']) fireEvent.click(screen.getByRole('button', { name }))
  expect(panes(container)).toEqual(['navigation', 'banner', 'main'])
  expect(switches(container)).toEqual([['End sidebar', 'false'], ['Bottom panel', 'false'], ['End panel', 'false']])
})

// P1: at desktop width the End sidebar holds its empty zone only; the End panel's tab strip (panel.tabs, wide) is not its block.
it('opens the End sidebar at desktop width with its empty zone and no refusal note', async () => {
  const { container } = await renderApp()
  fireEvent.click(screen.getByRole('button', { name: 'End sidebar' }))
  const sidebar = container.querySelector('[data-pane="end-sidebar"]')!
  expect([...sidebar.querySelectorAll('[data-block-kind]')].map(block => block.getAttribute('data-block-kind'))).toEqual(['nav.shortcuts'])
  expect(sidebar.querySelector('[role="note"]')).toBeNull()
})

it('draws a resize handle for the rail, the End panel and the Bottom panel once each is open', async () => {
  const { container } = await renderApp()
  expect(handles(container)).toEqual(['rail'])
  fireEvent.click(screen.getByRole('button', { name: 'End panel' }))
  fireEvent.click(screen.getByRole('button', { name: 'Bottom panel' }))
  fireEvent.click(screen.getByRole('button', { name: 'End sidebar' }))
  expect(handles(container)).toEqual(['rail', 'end-panel', 'bottom-panel'])
  expect(handle(container, 'rail')).toHaveAttribute('aria-valuenow', '236')
  expect(handle(container, 'end-panel')).toHaveAttribute('aria-valuenow', '480')
  expect(handle(container, 'bottom-panel')).toHaveAttribute('aria-valuenow', '220')
})

it('stores a resize, passes it back to the frame and saves it for this browser', async () => {
  const { container } = await renderApp()
  fireEvent.click(screen.getByRole('button', { name: 'End panel' }))
  fireEvent.click(screen.getByRole('button', { name: 'Bottom panel' }))
  fireEvent.keyDown(handle(container, 'rail'), { key: 'End' })
  fireEvent.keyDown(handle(container, 'end-panel'), { key: 'ArrowLeft' })
  fireEvent.keyDown(handle(container, 'bottom-panel'), { key: 'Home' })
  expect(handle(container, 'rail')).toHaveAttribute('aria-valuenow', '360')
  expect(handle(container, 'end-panel')).toHaveAttribute('aria-valuenow', '496')
  expect(handle(container, 'bottom-panel')).toHaveAttribute('aria-valuenow', '120')
  const shell = container.querySelector<HTMLElement>('[data-revision="7"]')!
  expect(shell.style.getPropertyValue('--hl-app-shell-rail-size-labeled')).toBe('360px')
  expect(shell.style.getPropertyValue('--hl-app-shell-panel-size')).toBe('496px')
  expect(shell.style.getPropertyValue('--hl-app-shell-bottom-size')).toBe('120px')
  expect(JSON.parse(window.localStorage.getItem(KEY)!)).toEqual({ sizes: { rail: 360, 'end-panel': 496, 'bottom-panel': 120 }, railLabels: true, railShown: true })

  fireEvent.doubleClick(handle(container, 'end-panel'))
  expect(handle(container, 'end-panel')).toHaveAttribute('aria-valuenow', '480')
})

it('folds the rail to compact from its handle and unfolds it at 180, keeping the rail shown', async () => {
  const { container } = await renderApp()
  const shell = () => container.querySelector('[data-revision="7"]')!
  fireEvent.keyDown(handle(container, 'rail'), { key: 'Home' })
  expect(shell()).toHaveAttribute('data-rail-labels', 'false')
  expect(container.querySelector('[data-pane="navigation"]')).not.toBeNull()
  expect(JSON.parse(window.localStorage.getItem(KEY)!).railLabels).toBe(false)
  await act(async () => fireEvent.keyDown(handle(container, 'rail'), { key: 'End' }))
  expect(shell()).toHaveAttribute('data-rail-labels', 'true')
  expect(handle(container, 'rail')).toHaveAttribute('aria-valuenow', '180')
  expect(JSON.parse(window.localStorage.getItem(KEY)!).railLabels).toBe(true)
})

it('restores the sizes and the rail fold from this browser on load', async () => {
  window.localStorage.setItem(KEY, JSON.stringify({ sizes: { rail: 300, 'end-panel': 640, 'bottom-panel': 400 }, railLabels: false }))
  const { container } = await renderApp()
  fireEvent.click(screen.getByRole('button', { name: 'End panel' }))
  fireEvent.click(screen.getByRole('button', { name: 'Bottom panel' }))
  const shell = container.querySelector<HTMLElement>('[data-revision="7"]')!
  expect(shell).toHaveAttribute('data-rail-labels', 'false')
  expect(shell.style.getPropertyValue('--hl-app-shell-rail-size-labeled')).toBe('300px')
  expect(handle(container, 'end-panel')).toHaveAttribute('aria-valuenow', '640')
  expect(handle(container, 'bottom-panel')).toHaveAttribute('aria-valuenow', '400')
})

it('ignores a stored layout it cannot read', async () => {
  window.localStorage.setItem(KEY, '{not json')
  const { container } = await renderApp()
  expect(handle(container, 'rail')).toHaveAttribute('aria-valuenow', '236')
  expect(container.querySelector('[data-revision="7"]')).toHaveAttribute('data-rail-labels', 'true')
})
