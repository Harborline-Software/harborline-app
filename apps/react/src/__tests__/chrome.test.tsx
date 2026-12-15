import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import fixture from '../../../../tests/fixtures/access-navigation.json'

// The Banner's controls, the End panel's tab strip and the rail switch, after the DES-0008 prototype (app.js banner.lead,
// banner.needs, banner.panes, banner.you, panelTabs, rail-toggle; v7.css .v7-tip). Expected text is the prototype's data-tip and
// aria-label wording. Mirrors ChromeTests in the Blazor lane.
const KEY = 'happ.shell.layout'
const banner = (container: HTMLElement) => container.querySelector<HTMLElement>('[data-pane="banner"]')!
const tip = async (name: string) => {
  const wrapper = screen.getAllByRole('button', { name })[0].closest('.hl-tooltip__trigger')!
  vi.useFakeTimers()
  try {
    fireEvent.mouseEnter(wrapper)
    await act(async () => { await vi.advanceTimersByTimeAsync(700) })
    const content = within(wrapper as HTMLElement).getByRole('tooltip').textContent
    fireEvent.mouseLeave(wrapper)
    return content
  } finally {
    vi.useRealTimers()
  }
}
// The Banner's controls in document order: each button by its accessible name, and the tenant's name in the trail.
const controls = (container: HTMLElement) => [...banner(container).querySelectorAll('button, .happ-crumbs__tenant')]
  .map(node => node.getAttribute('aria-label') ?? node.textContent)

async function renderApp(declaration?: unknown) {
  if (declaration) {
    vi.stubEnv('VITE_FORMS_FIXTURE', '1')
    vi.stubEnv('VITE_AUTHORIZATION_API_ORIGIN', 'http://localhost:7308')
    vi.stubGlobal('fetch', vi.fn(async (url: string | URL | Request) => String(url).endsWith('/navigation/workspaces') ? Response.json(declaration) : Response.json([])))
  } else vi.stubEnv('VITE_AUTHORIZATION_FIXTURE', '1')
  const { App } = await import('../App')
  const view = render(<App />)
  await waitFor(() => expect(view.container.querySelector('[data-pane="banner"] nav[aria-label="You are here"]')).not.toBeNull())
  return view
}

beforeEach(() => { window.localStorage.clear(); Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1400 }) })
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.resetModules(); window.history.replaceState({}, '', '/'); window.localStorage.clear() })

it('words each tooltip as the prototype does, with its shortcut', async () => {
  await renderApp()
  expect([await tip('End sidebar'), await tip('Bottom panel'), await tip('End panel')]).toEqual(['Toggle end sidebar (Ctrl+Shift+B)', 'Show the bottom panel (Ctrl+J)', 'Show the end panel (Ctrl+Alt+B)'])
  expect(['End sidebar', 'Bottom panel', 'End panel'].map(name => screen.getByRole('button', { name }).getAttribute('aria-keyshortcuts'))).toEqual(['Control+Shift+B', 'Control+J', 'Control+Alt+B'])
  fireEvent.click(screen.getByRole('button', { name: 'Bottom panel' }))
  fireEvent.click(screen.getByRole('button', { name: 'End panel' }))
  expect([await tip('Bottom panel'), await tip('End panel')]).toEqual(['Hide the bottom panel (Ctrl+J)', 'Hide the end panel (Ctrl+Alt+B)'])
  expect(await tip('Navigation')).toBe('Hide the rail')
})

it('restores real timers when opening a tooltip fails', async () => {
  await renderApp()
  fireEvent.click(screen.getByRole('button', { name: 'Navigation' }))
  await expect(tip('Morgan Ortiz, account and rail')).rejects.toThrow()
  expect(vi.isFakeTimers()).toBe(false)
})

it('keeps the pane switches in the prototype order with their pressed state', async () => {
  const { container } = await renderApp()
  fireEvent.click(screen.getByRole('button', { name: 'End panel' }))
  expect([...banner(container).querySelectorAll('[data-block-kind="nav.bar"] .happ-panes button')].map(button => [button.getAttribute('aria-label'), button.getAttribute('aria-pressed')]))
    .toEqual([['End sidebar', 'false'], ['Bottom panel', 'false'], ['End panel', 'true']])
})

it('toggles the panes from their shortcuts', async () => {
  const { container } = await renderApp()
  fireEvent.keyDown(window, { key: 'j', ctrlKey: true })
  expect(container.querySelector('[data-pane="bottom-panel"]')).not.toBeNull()
  fireEvent.keyDown(window, { key: 'B', ctrlKey: true, shiftKey: true })
  expect(container.querySelector('[data-pane="end-sidebar"]')).not.toBeNull()
  fireEvent.keyDown(window, { key: 'b', ctrlKey: true, altKey: true })
  expect(container.querySelector('[data-pane="end-panel"]')).not.toBeNull()
  fireEvent.keyDown(window, { key: 'j', ctrlKey: true })
  expect(container.querySelector('[data-pane="bottom-panel"]')).toBeNull()
})

it('hides the rail: the Navigation pane goes and the Banner carries the rail, kept for this browser', async () => {
  const first = await renderApp()
  fireEvent.click(within(first.container.querySelector<HTMLElement>('[data-pane="navigation"]')!).getByRole('button', { name: 'Navigation' }))
  expect(first.container.querySelector('[data-pane="navigation"]')).toBeNull()
  expect(first.container.querySelector('[role="separator"][data-split="rail"]')).toBeNull()
  expect(controls(first.container)).toEqual(['Navigation', 'Search', 'Create', 'Meridian Campus Group', 'Needs you', 'End sidebar', 'Bottom panel', 'End panel', 'Morgan Ortiz, account and rail'])
  expect(await tip('Navigation')).toBe('Show the rail')
  expect(screen.getByRole('button', { name: 'Navigation' })).toHaveAttribute('aria-pressed', 'false')
  expect(await tip('Search')).toBe('Search, ask Pilot or message\nCtrl K')
  expect(screen.getByRole('button', { name: 'Needs you' })).toBeDisabled()
  expect(JSON.parse(window.localStorage.getItem(KEY)!).railShown).toBe(false)
  first.unmount()

  const again = await renderApp()
  expect(again.container.querySelector('[data-pane="navigation"]')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Navigation' }))
  expect(again.container.querySelector('[data-pane="navigation"]')).not.toBeNull()
  expect(controls(again.container)).toEqual(['End sidebar', 'Bottom panel', 'End panel'])
})

it('brings the rail back at its stored width', async () => {
  window.localStorage.setItem(KEY, JSON.stringify({ sizes: { rail: 300 }, railLabels: true, railShown: false }))
  const { container } = await renderApp()
  fireEvent.click(screen.getByRole('button', { name: 'Navigation' }))
  expect(container.querySelector('[role="separator"][data-split="rail"]')).toHaveAttribute('aria-valuenow', '300')
})

it('opens the account menu from the Banner avatar while the rail is hidden', async () => {
  await renderApp()
  fireEvent.click(screen.getByRole('button', { name: 'Navigation' }))
  const avatar = screen.getByRole('button', { name: 'Morgan Ortiz, account and rail' })
  expect(avatar).toHaveAttribute('aria-expanded', 'false')
  fireEvent.click(avatar)
  expect(avatar).toHaveAttribute('aria-expanded', 'true')
  expect(within(screen.getByRole('dialog', { name: 'Account' })).getByRole('button', { name: 'Admin settings' })).toBeInTheDocument()
})

it('heads the End panel with a tab strip: add, one tab per open panel with its ×, and the panel close', async () => {
  const notes = { ...fixture.pack.panelSet[0], id: 'notes', labelKey: 'panels.notes', binding: 'panels.notes.toggle' }
  const { container } = await renderApp({ ...fixture, pack: { ...fixture.pack, panelSet: [...fixture.pack.panelSet, notes] } })
  await waitFor(() => expect(container.textContent).toContain('Holders'))
  fireEvent.click(screen.getByRole('button', { name: 'End panel' }))
  const panel = () => container.querySelector<HTMLElement>('[data-pane="end-panel"]')!
  const tabs = () => within(panel()).getAllByRole('tab').map(tab => [tab.textContent, tab.getAttribute('aria-selected')])
  expect([...panel().querySelectorAll('[data-block-kind="nav.bar"] .hl-tabs__strip > *')].map(node => node.getAttribute('aria-label') ?? node.className))
    .toEqual(['hl-tabs__leading', 'Open tabs', 'hl-tabs__closes', 'hl-tabs__trailing'])
  expect(tabs()).toEqual([['Access details', 'true']])
  expect(panel().querySelector('h2')).toBeNull()

  fireEvent.click(within(panel()).getByRole('button', { name: 'Open a surface' }))
  fireEvent.click(within(panel()).getByRole('menuitem', { name: 'panels.notes' }))
  expect(tabs()).toEqual([['Access details', 'false'], ['panels.notes', 'true']])
  expect(panel().querySelector('[data-panel-id]')).toHaveAttribute('data-panel-id', 'notes')
  fireEvent.click(within(panel()).getByRole('tab', { name: 'Access details' }))
  expect(panel().querySelector('[data-panel-id]')).toHaveAttribute('data-panel-id', 'access-details')

  fireEvent.click(within(panel()).getByRole('tab', { name: 'panels.notes' }))
  fireEvent.click(within(panel()).getByRole('button', { name: 'Close panels.notes' }))
  expect(tabs()).toEqual([['Access details', 'true']])

  // Closing a tab that is not selected closes that tab, not the selected one.
  fireEvent.click(within(panel()).getByRole('button', { name: 'Open a surface' }))
  fireEvent.click(within(panel()).getByRole('menuitem', { name: 'panels.notes' }))
  fireEvent.click(within(panel()).getByRole('tab', { name: 'Access details' }))
  expect(tabs()).toEqual([['Access details', 'true'], ['panels.notes', 'false']])
  fireEvent.click(within(panel()).getByRole('button', { name: 'Close panels.notes' }))
  expect(tabs()).toEqual([['Access details', 'true']])
  expect(panel().querySelector('[data-panel-id]')).toHaveAttribute('data-panel-id', 'access-details')
  fireEvent.click(within(panel()).getByRole('button', { name: 'Close the end panel' }))
  expect(container.querySelector('[data-pane="end-panel"]')).toBeNull()
})
