import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { BlockRegistry, navigationPage } from './BlockRegistry'
import { NavRailContext, type NavRailModel } from './NavRail'
import { readFileSync } from 'node:fs'
import snapshot from '../../../../tests/fixtures/nav-rail.html?raw'
import navBarFixture from '../../../../tests/fixtures/nav-bar.html?raw'
import { NavBar } from './NavBar'

// The Navigation pane is one nav.rail block. The snapshot is shared with the Blazor lane (NavRailTests), so both hosts emit it.
const account = {
  name: 'Morgan Ortiz', role: 'Facilities manager', initials: 'MO', version: '0.1.0-preview.1',
  organizations: [{ id: 'meridian', name: 'Meridian Campus Group', mark: 'MC' }, { id: 'lakeside', name: 'Lakeside Property Trust', mark: 'LP', workspaces: ['portfolio'] }],
}
const model = (overrides: Partial<NavRailModel> = {}): NavRailModel => ({
  account, organizationId: 'meridian', activeItemId: 'tasks', shown: true, admin: true,
  destinations: [{ id: 'assets', label: 'Assets' }, { id: 'tasks', label: 'Tasks' }],
  onNavigate: () => {}, onSettings: () => {}, onOrganizationChange: () => {}, onShownChange: () => {}, ...overrides,
})
const renderRail = (value: NavRailModel) => render(<NavRailContext.Provider value={value}><BlockRegistry page={navigationPage} /></NavRailContext.Provider>)
const openMenu = () => fireEvent.click(screen.getByRole('button', { name: /Morgan Ortiz/ }))

it('renders the rail switch in a platform Tooltip', () => {
  const { container } = renderRail(model())
  expect(container.querySelector('.hl-tooltip__trigger button[aria-label="Navigation"]')).not.toBeNull()
})
// The account menu's children, top to bottom: the header, items by their first text, separators, and the Organization group.
const menuOutline = (menu: Element) => [
  `who: ${menu.querySelector('header')!.textContent}`,
  ...[...menu.querySelector('.hl-user-menu__items')!.children].map(child =>
    child.tagName === 'HR' ? '—'
      : child.querySelector('[role=radiogroup]') ? `Organization: ${[...child.querySelectorAll('label')].map(label => `${label.querySelector('span')!.textContent}${label.querySelector('input')!.checked ? ' (current)' : ''}`).join(', ')}`
      : child.querySelector('button > span > span')!.textContent!),
]

it('emits the shared closed nav.rail markup', () => {
  const { container } = renderRail(model())
  const expected = document.createElement('template')
  expected.innerHTML = snapshot.trim()
  expect(container.firstElementChild!.isEqualNode(expected.content.firstElementChild), container.firstElementChild!.outerHTML).toBe(true)
})

it('emits the shared account menu contract', () => {
  renderRail(model())
  openMenu()
  expect(menuOutline(screen.getByRole('dialog', { name: 'Account' }))).toEqual([
    'who: Morgan OrtizFacilities manager · Meridian Campus Group', 'Online', '—',
    'Organization: Meridian Campus Group (current), Lakeside Property Trust', '—',
    'Your profile', 'Settings', 'Admin settings', 'Help and keyboard shortcuts', 'About', '—', 'Sign out',
  ])
})

it('shows only the organization section when the user has two or more organizations', () => {
  const view = renderRail(model({ account: { ...account, organizations: [account.organizations[0]] } }))
  openMenu()
  expect(menuOutline(screen.getByRole('menu', { name: 'Account' }))).toEqual([
    'who: Morgan OrtizFacilities manager · Meridian Campus Group', 'Online', '—',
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
  fireEvent.keyDown(screen.getByRole('dialog', { name: 'Account' }), { key: 'Escape' })
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.getByRole('button', { name: /Morgan Ortiz/ })).toHaveAttribute('aria-expanded', 'false')
})

// P4: the account menu closes on Escape from its trigger, on a click outside it, and when the address changes, as in Blazor.
it('closes the account menu with Escape while focus is on its trigger', () => {
  renderRail(model())
  openMenu()
  const trigger = screen.getByRole('button', { name: /Morgan Ortiz/ })
  fireEvent.keyDown(trigger, { key: 'Escape' })
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(trigger).toHaveAttribute('aria-expanded', 'false')
})

it('closes the account menu on a click outside it', () => {
  renderRail(model())
  openMenu()
  fireEvent.pointerDown(document.body)
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('closes the account menu when the address changes', () => {
  const view = renderRail(model())
  openMenu()
  act(() => window.history.pushState(null, '', '/assets'))
  view.rerender(<NavRailContext.Provider value={model({ activeItemId: 'assets' })}><BlockRegistry page={navigationPage} /></NavRailContext.Provider>)
  expect(screen.queryByRole('dialog')).toBeNull()
})

// P6: a modified click on a rail link is the browser's (a new tab or window); only a plain click follows the link in place.
it('leaves a Ctrl, Cmd, Shift or Alt click on a rail link to the browser', () => {
  const onNavigate = vi.fn()
  renderRail(model({ onNavigate }))
  const link = screen.getByRole('link', { name: 'Assets' })
  for (const modifier of ['ctrlKey', 'metaKey', 'shiftKey', 'altKey']) expect(fireEvent.click(link, { [modifier]: true })).toBe(true)
  expect(onNavigate).not.toHaveBeenCalled()
  expect(fireEvent.click(link)).toBe(false)
  expect(onNavigate).toHaveBeenCalledWith('assets')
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
  expect(links()).toEqual(['Home', 'Assets', 'Run report', 'Tasks'])
  // The account fixture gives Morgan a photo in Meridian, so the avatar draws the photo, not the initials.
  expect(within(rail).getByRole('button', { name: 'Search' })).toHaveTextContent('SearchCtrl K')
  expect(within(rail).getByRole('button', { name: 'Create' })).toBeInTheDocument()
  expect(within(rail).getByRole('button', { name: /Morgan Ortiz/ })).toHaveTextContent('Morgan Ortiz')
})

it('has no workspace switcher, workspace names or rev5 zones anywhere in the rail', async () => {
  const { rail } = await renderApp()
  expect(rail.querySelector('[data-switcher], [data-shell-zone], .hl-app-shell__wordmark, [role=menuitemradio]')).toBeNull()
  expect(within(rail).queryByRole('button', { name: /Workspaces/ })).toBeNull()
  for (const text of ['Portfolio', 'Workspaces', 'PINNED', 'Pinned', 'GROUPS', 'Groups']) expect(rail.textContent).not.toContain(text)
  // The fixture's workspaces are Portfolio and Campus; neither names anything in the rail ("Campus" appears only inside the organization's name).
  expect([...rail.querySelectorAll('*')].filter(node => node.textContent === 'Campus' || node.textContent === 'Portfolio')).toEqual([])
  expect([...rail.querySelectorAll('button[aria-haspopup]')].map(button => button.textContent)).toEqual(['Morgan Ortiz'])
})

it('opens the account menu in the prototype order with the Organization section', async () => {
  await renderApp()
  openMenu()
  expect(menuOutline(screen.getByRole('dialog', { name: 'Account' }))).toEqual([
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
  // The switch goes through the API; the rail follows its answer.
  await waitFor(() => expect(rail.querySelector('.happ-rail__tenant')).toHaveTextContent('Lakeside Property Trust'))
  expect(rail.querySelector('.happ-rail__mark')).toHaveTextContent('LP')
  expect(links()).toEqual(['Home', 'Assets', 'Run report'])
  expect(within(rail).getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page')
  openMenu()
  expect(screen.getByRole('dialog', { name: 'Account' })).toHaveTextContent('Facilities manager · Lakeside Property Trust')
  expect(screen.getByRole('radio', { name: 'Lakeside Property Trust' })).toBeChecked()
  await waitFor(() => expect(screen.getByRole('radio', { name: 'Meridian Campus Group' })).not.toBeChecked())
})

it('restores Home from the address', async () => {
  window.history.replaceState({}, '', '/')
  const { rail } = await renderApp()
  await waitFor(() => expect(within(rail).getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page'))
  expect(window.location.pathname).toBe('/')
})

// P2: link labels and the account trigger name remain accessible when visually hidden.
it('never removes the rail labels from the accessibility tree', () => {
  // Read from disk (Vitest runs in apps/react): it empties a stylesheet imported with ?raw.
  const railCss = readFileSync('../../shared/blocks/nav-rail.css', 'utf8')
  const rules = railCss.replace(/\/\*[\s\S]*?\*\//g, '').split('}').map(rule => rule.split('{')).filter(rule => rule.length === 2)
  const labelRules = rules.filter(([selector]) => selector.includes('.happ-rail__label'))
  expect(labelRules.filter(([, body]) => /display:\s*none/.test(body)).map(([selector]) => selector.trim())).toEqual([])
  const hidden = labelRules.filter(([, body]) => body.includes('clip-path: inset(50%)')).map(([selector]) => selector)
  expect(hidden.some(selector => selector.includes('[data-rail-labels="false"]'))).toBe(true)
  const names = rules.filter(([selector]) => selector.includes('.hl-user-menu__trigger-name') && selector.includes('[data-form="phone"]'))
  expect(names.some(([, body]) => body.includes('clip-path: inset(50%)'))).toBe(true)
})

it('keeps the platform pill shape for account triggers without competing overrides', () => {
  const platform = readFileSync('.feed/ui-react/dist/style.css', 'utf8')
  const trigger = platform.match(/\.hl-user-menu:not\([^)]*\) \.hl-user-menu__trigger\{([^}]*)\}/)?.[1]
  expect(trigger).toMatch(/border-radius:999px/)
  for (const file of ['nav-bar', 'nav-rail']) {
    const css = readFileSync(`../../shared/blocks/${file}.css`, 'utf8')
    for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (/\.hl-user-menu__trigger\s*$/.test(selector.trim()))
        expect(body, `${file}: ${selector}`).not.toMatch(/(?:border-radius|padding|min-block-size)\s*:/)
    }
  }
})

it('emits the shared nav.bar account markup', () => {
  const { container } = render(<NavRailContext.Provider value={model()}><NavBar bind={['query', 'banner.you']} /></NavRailContext.Provider>)
  const expected = document.createElement('template')
  expected.innerHTML = navBarFixture.trim()
  expect(container.firstElementChild!.isEqualNode(expected.content.firstElementChild)).toBe(true)
})
