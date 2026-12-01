import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { BlockRegistry, navigationPage } from './BlockRegistry'
import { NavRailContext, type NavRailModel } from './NavRail'
import snapshot from '../../../../tests/fixtures/nav-rail.html?raw'

// The Navigation pane is one nav.rail block. The snapshot is shared with the Blazor lane (NavRailTests), so both hosts emit it.
const account = {
  name: 'Morgan Ortiz', role: 'Facilities manager', initials: 'MO', version: '0.1.0-preview.1',
  organizations: [{ id: 'meridian', name: 'Meridian Campus Group', mark: 'MC' }, { id: 'lakeside', name: 'Lakeside Property Trust', mark: 'LP', workspaces: ['portfolio'] }],
}
const model = (overrides: Partial<NavRailModel> = {}): NavRailModel => ({
  account, organizationId: 'meridian', activeItemId: 'tasks', shown: true,
  destinations: [{ id: 'assets', label: 'Assets' }, { id: 'tasks', label: 'Tasks' }],
  onNavigate: () => {}, onOrganizationChange: () => {}, onShownChange: () => {}, ...overrides,
})
const renderRail = (value: NavRailModel) => render(<NavRailContext.Provider value={value}><BlockRegistry page={navigationPage} /></NavRailContext.Provider>)
const openMenu = () => fireEvent.click(screen.getByRole('button', { name: /Morgan Ortiz/ }))
// The account menu's children, top to bottom: the header, items by their first text, separators, and the Organization group.
const menuOutline = (menu: Element) => [...menu.children].map(child =>
  child.getAttribute('role') === 'separator' ? '—'
    : child.getAttribute('role') === 'group' ? `${child.getAttribute('aria-label')}: ${[...child.querySelectorAll('[role=menuitemradio]')].map(option => `${option.firstElementChild!.textContent}${option.getAttribute('aria-current') === 'true' ? ' (current)' : ''}`).join(', ')}`
    : child.getAttribute('role') === 'menuitem' ? child.firstElementChild!.textContent
    : `who: ${child.textContent}`)

it('emits the shared nav.rail snapshot with the account menu open', () => {
  const { container } = renderRail(model())
  openMenu()
  const expected = document.createElement('template')
  expected.innerHTML = snapshot.trim()
  const actual = container.firstElementChild!
  expect(actual.isEqualNode(expected.content.firstElementChild), actual.outerHTML).toBe(true)
})

it('shows only the organization section when the user has two or more organizations', () => {
  const view = renderRail(model({ account: { ...account, organizations: [account.organizations[0]] } }))
  openMenu()
  expect(menuOutline(screen.getByRole('menu', { name: 'Account' }))).toEqual([
    'who: MOMorgan OrtizFacilities manager · Meridian Campus Group', 'Online', '—',
    'Your profile', 'Settings', 'Admin settings', 'Help and keyboard shortcuts', 'About', '—', 'Sign out',
  ])
  expect(view.container.querySelector('[role=group]')).toBeNull()
})

it('hides the rail from the rail switch and closes the menu with Escape', () => {
  const onShownChange = vi.fn()
  renderRail(model({ onShownChange }))
  fireEvent.click(screen.getByRole('button', { name: 'Navigation', pressed: true }))
  expect(onShownChange).toHaveBeenCalledWith(false)
  openMenu()
  fireEvent.keyDown(screen.getByRole('menu', { name: 'Account' }), { key: 'Escape' })
  expect(screen.queryByRole('menu')).toBeNull()
  expect(screen.getByRole('button', { name: /Morgan Ortiz/ })).toHaveAttribute('aria-expanded', 'false')
})

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.resetModules(); window.history.replaceState({}, '', '/') })
async function renderApp() {
  vi.stubEnv('VITE_AUTHORIZATION_FIXTURE', '1')
  const { App } = await import('../App')
  const view = render(<App />)
  const rail = view.container.querySelector<HTMLElement>('[data-pane="navigation"]')!
  return { view, rail, links: () => [...rail.querySelectorAll('a')].map(link => link.textContent) }
}

it('draws the Navigation pane as one nav.rail block: tenant, search and create, flat destinations, account', async () => {
  const { rail, links } = await renderApp()
  expect([...rail.querySelectorAll('[data-block-kind]')].map(block => block.getAttribute('data-block-kind'))).toEqual(['nav.rail'])
  expect(rail.querySelector('.happ-rail__tenant')).toHaveTextContent('Meridian Campus Group')
  expect([...rail.querySelectorAll('nav > *')].map(part => part.className)).toEqual(['happ-rail__top', 'happ-rail__search', 'happ-rail__items', 'happ-rail__you'])
  expect(links()).toEqual(['Home', 'Assets', 'Run report', 'Settings', 'Tasks'])
  // The account fixture gives Morgan a photo in Meridian, so the avatar draws the photo, not the initials.
  expect(within(rail).getByRole('button', { name: 'Search' })).toHaveTextContent('SearchCtrl K')
  expect(within(rail).getByRole('button', { name: 'Create' })).toBeInTheDocument()
  expect(within(rail).getByRole('button', { name: /Morgan Ortiz/ })).toHaveTextContent('Morgan OrtizFacilities manager')
})

it('has no workspace switcher, workspace names or rev5 zones anywhere in the rail', async () => {
  const { rail } = await renderApp()
  expect(rail.querySelector('[data-switcher], [data-shell-zone], .hl-app-shell__wordmark, [role=menuitemradio]')).toBeNull()
  expect(within(rail).queryByRole('button', { name: /Workspaces/ })).toBeNull()
  for (const text of ['Portfolio', 'Workspaces', 'PINNED', 'Pinned', 'GROUPS', 'Groups']) expect(rail.textContent).not.toContain(text)
  // The fixture's workspaces are Portfolio and Campus; neither names anything in the rail ("Campus" appears only inside the organization's name).
  expect([...rail.querySelectorAll('*')].filter(node => node.textContent === 'Campus' || node.textContent === 'Portfolio')).toEqual([])
  expect([...rail.querySelectorAll('button[aria-haspopup]')].map(button => button.textContent)).toEqual(['Morgan OrtizFacilities manager'])
})

it('opens the account menu in the prototype order with the Organization section', async () => {
  await renderApp()
  openMenu()
  expect(menuOutline(screen.getByRole('menu', { name: 'Account' }))).toEqual([
    'who: Morgan OrtizFacilities manager · Meridian Campus Group', 'Online', '—',
    'Organization: Meridian Campus Group (current), Lakeside Property Trust', '—',
    'Your profile', 'Settings', 'Admin settings', 'Help and keyboard shortcuts', 'About', '—', 'Sign out',
  ])
})

it('switches organization from the account menu: tenant row, header line and destinations change', async () => {
  const { rail, links } = await renderApp()
  fireEvent.click(within(rail).getByRole('link', { name: 'Tasks' }))
  openMenu()
  fireEvent.click(screen.getByRole('menuitemradio', { name: 'Lakeside Property Trust' }))
  expect(screen.queryByRole('menu')).toBeNull()
  expect(rail.querySelector('.happ-rail__tenant')).toHaveTextContent('Lakeside Property Trust')
  expect(rail.querySelector('.happ-rail__mark')).toHaveTextContent('LP')
  expect(links()).toEqual(['Home', 'Assets', 'Run report', 'Settings'])
  expect(within(rail).getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page')
  openMenu()
  expect(screen.getByRole('menu', { name: 'Account' })).toHaveTextContent('Facilities manager · Lakeside Property Trust')
  expect(screen.getByRole('menuitemradio', { name: 'Lakeside Property Trust' })).toHaveAttribute('aria-current', 'true')
  await waitFor(() => expect(screen.getByRole('menuitemradio', { name: 'Meridian Campus Group' })).not.toHaveAttribute('aria-current'))
})

it('restores Home from the address', async () => {
  window.history.replaceState({}, '', '/')
  const { rail } = await renderApp()
  await waitFor(() => expect(within(rail).getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page'))
  expect(window.location.pathname).toBe('/')
})
