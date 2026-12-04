import { act, fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import fixture from '../../../../tests/fixtures/nav-bar-tabs.html?raw'
import { canonicalizeIds } from '../__tests__/parityIds'
import { NavBar, PanelTabsContext, type PanelTabs } from './NavBar'

// P4: the End panel's "Open a surface" menu closes on Escape from its trigger and on a click outside it, and never stays open
// once nothing is left to add. Mirrors NavBarTests in the Blazor lane.
const pilot = { id: 'pilot', label: 'Pilot', icon: 'spark' }
const inspector = { id: 'inspector', label: 'Inspector', icon: 'info' }
const tabs = (overrides: Partial<PanelTabs> = {}): PanelTabs => ({
  tabs: [pilot], current: 'pilot', addable: [inspector], onSelect: () => {}, onAdd: () => {}, onClose: () => {}, onClosePanel: () => {}, ...overrides,
})
const strip = (value: PanelTabs) => <PanelTabsContext.Provider value={value}><NavBar bind={['query', 'panel.tabs']} /></PanelTabsContext.Provider>

it('renders the End panel strip with platform Tabs', () => {
  const { container } = render(strip(tabs()))
  expect(container.querySelector('.hl-tabs [role="tablist"][aria-label="Open tabs"]')).not.toBeNull()
})

it('renders the add control inside a platform Tooltip', () => {
  const { container } = render(strip(tabs()))
  expect(container.querySelector('.hl-tooltip__trigger button[aria-label="Open a surface"]')).not.toBeNull()
})

it('connects the open tooltip to the add control', async () => {
  vi.useFakeTimers()
  try {
    const { container } = render(strip(tabs()))
    const button = screen.getByRole('button', { name: 'Open a surface' })
    fireEvent.focus(button)
    await act(async () => { await vi.advanceTimersByTimeAsync(700) })
    const tooltip = container.querySelector<HTMLElement>('[role="tooltip"]')!
    expect(tooltip.textContent).toBe('Open a surface')
    expect(button.getAttribute('aria-describedby')).toBe(tooltip.id)
  } finally { vi.useRealTimers() }
})

it('emits the shared tab and panel accessibility contract', () => {
  const { container } = render(strip({ ...tabs(), content: <span>Panel body</span> }))
  const tab = container.querySelector<HTMLElement>('[role="tab"]')!
  const panel = container.querySelector<HTMLElement>('[role="tabpanel"]')!
  expect([tab.textContent, tab.getAttribute('aria-selected'), panel.textContent]).toEqual(['Pilot', 'true', 'Panel body'])
  expect(tab.getAttribute('aria-controls')).toBe(panel.id)
  expect(panel.getAttribute('aria-labelledby')).toBe(tab.id)
})
const trigger = () => screen.getByRole('button', { name: 'Open a surface' })

it('closes the add menu with Escape while focus is on its trigger', () => {
  render(strip(tabs()))
  fireEvent.click(trigger())
  expect(screen.getByRole('menu', { name: 'Open a surface' })).toBeTruthy()
  fireEvent.keyDown(trigger(), { key: 'Escape' })
  expect(screen.queryByRole('menu')).toBeNull()
  expect(trigger()).toHaveAttribute('aria-expanded', 'false')
})

it('closes the add menu on a click outside it', () => {
  const { container } = render(strip(tabs()))
  fireEvent.click(trigger())
  fireEvent.click(container.querySelector('.happ-scrim')!)
  expect(screen.queryByRole('menu')).toBeNull()
})

it('closes the add menu once nothing is left to add, and keeps it closed when something returns', () => {
  const view = render(strip(tabs()))
  fireEvent.click(trigger())
  view.rerender(strip(tabs({ tabs: [pilot, inspector], addable: [] })))
  expect(screen.queryByRole('menu')).toBeNull()
  expect(trigger()).toHaveAttribute('aria-expanded', 'false')
  view.rerender(strip(tabs()))
  expect(screen.queryByRole('menu')).toBeNull()
})

// S3: a nav.bar binding drawn without its source names the binding and the missing source, the same note in both hosts.
it.each([
  ['banner.lead', 'banner.lead has no rail source'], ['banner.panes', 'banner.panes has no pane source'], ['banner.you', 'The account has no rail source'],
  ['panel.tabs', 'panel.tabs has no panel source'], ['panel.back', 'panel.back has no source'], ['banner.unknown', 'Unsupported nav.bar binding'],
])('draws %s without its source as a note naming it', (binding, note) => {
  render(<NavBar bind={['query', binding]} />)
  expect(screen.getByRole('note').textContent).toBe(note)
})

// Compare the platform tablist and panel against the shared markup fixture.
it('matches the shared tab ID fixture', () => {
  const { container } = render(strip({ ...tabs(), content: <span>Panel body</span> }))
  const rendered = container.firstElementChild!.cloneNode(true)
  if (!(rendered instanceof Element)) throw new Error("Expected a rendered nav.bar")
  canonicalizeIds(rendered)
  const actual = document.createElement('div')
  actual.append(rendered.querySelector('[role="tablist"]')!, rendered.querySelector('[role="tabpanel"]')!)
  const expected = document.createElement('template')
  expected.innerHTML = fixture.trim()
  expect(actual.isEqualNode(expected.content.firstElementChild)).toBe(true)
})

it('canonicalizes generated ids and references while retaining app ids and rejecting broken links', () => {
  const root = document.createElement('div')
  root.innerHTML = '<button role="tab" id="hl-tabs-x-tab-a" aria-controls="hl-tabs-x-panel" aria-describedby="app" aria-owns="hl-tabs-x-panel app"></button><div role="tabpanel" id="hl-tabs-x-panel" aria-labelledby="hl-tabs-x-tab-a"></div><label for="app"></label><a href="#hl-tabs-x-panel"></a><p id="app"></p>'
  canonicalizeIds(root)
  expect(root.innerHTML).toContain('id="id-1"')
  expect(root.innerHTML).toContain('aria-owns="id-2 app"')
  expect(root.querySelector('a')!.getAttribute('href')).toBe('#id-2')
  expect(root.querySelector('label')!.getAttribute('for')).toBe('app')
  root.querySelector('label')!.setAttribute('for', 'missing')
  expect(() => canonicalizeIds(root)).toThrow(/missing/)
})
