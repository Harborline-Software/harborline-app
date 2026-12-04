import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { FormSection, ProfileCard, SettingsBar, SettingsNav, settingsIcon } from '../blocks/Settings'
import formFixture from '../../../../tests/fixtures/form-section.html?raw'

// Settings, after the DES-0008 prototype (app.js meMenu, setNav, setCrumbs, banner.settings, closeSettings, personHero). Settings
// opens only from the account menu, Ctrl+, and its own address; it is never a rail destination. Expected text is the prototype's.
// Mirrors SettingsTests in the Blazor lane.
const pane = (container: HTMLElement, name: string) => container.querySelector<HTMLElement>(`[data-pane="${name}"]`)
const crumbs = (container: HTMLElement) => [...pane(container, 'banner')!.querySelectorAll(':is(.hl-breadcrumb__link,.hl-breadcrumb__text)')].map(step => step.textContent)

async function renderApp(path = '/', state: unknown = {}) {
  window.history.replaceState(state, '', path)
  vi.stubEnv('VITE_AUTHORIZATION_FIXTURE', '1')
  const { App } = await import('../App')
  const view = render(<App />)
  await waitFor(() => expect(view.container.querySelector('[data-pane="banner"] nav[aria-label="You are here"]')).not.toBeNull())
  return view
}
const openMenu = () => fireEvent.click(screen.getByRole('button', { name: /Morgan Ortiz/ }))

it('renders profile and form sections in platform cards', async () => {
  const { container } = await renderApp('/settings/profile')
  expect(container.querySelector('[data-block-kind="people.profile"] .hl-card')).not.toBeNull()
})

it('renders the Settings close control in a platform Tooltip', async () => {
  const { container } = await renderApp('/settings/profile')
  expect(container.querySelector('.hl-tooltip__trigger button[aria-label="Close settings"]')).not.toBeNull()
})

it('renders form sections in platform cards', async () => {
  const { container } = await renderApp('/settings/profile')
  expect(container.querySelector('[data-block-kind="form.section"] .hl-card')).not.toBeNull()
})

it('emits the same card wrapper contract in both settings blocks', async () => {
  const { container } = await renderApp('/settings/profile')
  for (const kind of ['people.profile', 'form.section']) {
    const card = container.querySelector(`[data-block-kind="${kind}"] .hl-card`)!
    expect(['class', 'data-hl-variant', 'data-hl-padding', 'data-hl-orientation', 'data-hl-separators'].map(name => card.getAttribute(name)))
      .toEqual(['hl-card happ-setcard', 'outlined', 'md', 'vertical', 'false'])
  }
})

beforeEach(() => { window.localStorage.clear(); Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1400 }) })
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.resetModules(); vi.useRealTimers(); window.history.replaceState({}, '', '/') })

it('never lists Settings in the rail', async () => {
  const { container } = await renderApp()
  expect([...pane(container, 'navigation')!.querySelectorAll('a')].map(link => link.textContent)).toEqual(['Home', 'Assets', 'Run report', 'Tasks'])
})

it.each(['Settings', 'Your profile'])('opens Your profile from the account menu item %s', async name => {
  await renderApp('/tasks')
  openMenu()
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${name}`) }))
  expect(window.location.pathname).toBe('/settings/profile')
})

it('opens Settings with Ctrl+,', async () => {
  await renderApp('/tasks')
  fireEvent.keyDown(window, { key: ',', ctrlKey: true })
  expect(window.location.pathname).toBe('/settings/profile')
})

it('swaps the rail for the settings sections, in the prototype groups and order', async () => {
  const { container } = await renderApp('/settings/profile')
  const nav = pane(container, 'navigation')!
  expect(container.querySelector('.hl-app-shell')).toHaveAttribute('data-rail-mode', 'settings')
  expect(nav.querySelector('.happ-rail')).toBeNull()
  expect(within(nav).getByRole('searchbox', { name: 'Search settings' })).toHaveAttribute('aria-keyshortcuts', '/')
  expect([...nav.querySelectorAll('[role=group]')].map(group => [group.getAttribute('aria-label'), [...group.querySelectorAll('a')].map(link => link.textContent)])).toEqual([
    ['You', ['Your profile', 'Security', 'Notifications', 'Pilot', 'Appearance', 'Language and region']],
    ['Workspace', ['Rail and layout', 'Context menu', 'Time Machine and compare', 'Nodes and connection']],
    ['Help', ['Help', 'About']],
    ['Organization', ['Admin settings']],
  ])
  expect(within(nav).getByRole('link', { name: 'Your profile' })).toHaveAttribute('aria-current', 'page')
  expect(within(nav).getByRole('link', { name: 'Admin settings' })).toHaveAttribute('href', '/admin-authorization')
  fireEvent.click(within(nav).getByRole('link', { name: 'Security' }))
  expect(window.location.pathname).toBe('/settings/security')
  expect(screen.getByRole('heading', { level: 1, name: 'Security' })).toBeInTheDocument()
  expect(container.querySelector('[data-pane="main"] .hl-empty-state')).not.toBeNull()
})

it('titles the Banner Settings / Your profile and hides the destinations, pane switches and End panel', async () => {
  const { container } = await renderApp('/settings/profile')
  expect(crumbs(container)).toEqual(['Settings', 'Your profile'])
  expect(within(pane(container, 'banner')!).getByRole('link', { name: 'Settings' })).toHaveAttribute('href', '/settings/profile')
  expect(pane(container, 'banner')!.querySelector('.happ-crumbs__tile')).not.toBeNull()
  expect([...pane(container, 'banner')!.querySelectorAll('button')].map(button => button.getAttribute('aria-label') ?? button.textContent)).toEqual(['See how others see you', 'Close settings'])
  expect(pane(container, 'end-panel')).toBeNull()
  fireEvent.keyDown(window, { key: 'b', ctrlKey: true, altKey: true })
  expect(pane(container, 'end-panel')).toBeNull()
})

it('closes back to the page it opened from, with the close button or Escape', async () => {
  const { container } = await renderApp('/tasks')
  fireEvent.keyDown(window, { key: ',', ctrlKey: true })
  fireEvent.click(within(pane(container, 'banner')!).getByRole('button', { name: 'Close settings' }))
  expect(window.location.pathname).toBe('/tasks')
  fireEvent.keyDown(window, { key: ',', ctrlKey: true })
  fireEvent.keyDown(window, { key: 'Escape' })
  expect(window.location.pathname).toBe('/tasks')
  expect(crumbs(container)).toEqual(['Tasks'])
})

it('closes back to the page it opened from after Back returns to Settings', async () => {
  const { container } = await renderApp('/tasks')
  fireEvent.keyDown(window, { key: ',', ctrlKey: true })
  const settingsState = window.history.state
  fireEvent.click(within(pane(container, 'banner')!).getByRole('button', { name: 'Close settings' }))
  expect(window.location.pathname).toBe('/tasks')
  // Back: the browser restores the Settings entry with the state it was pushed with.
  window.history.pushState(settingsState, '', '/settings/profile')
  await act(async () => { window.dispatchEvent(new PopStateEvent('popstate', { state: settingsState })) })
  fireEvent.keyDown(window, { key: 'Escape' })
  expect(window.location.pathname).toBe('/tasks')
})

it('closes back to the page it opened from after a reload on Settings', async () => {
  // The reloaded entry keeps the state it was pushed with; the shell reads it back on load.
  await renderApp('/settings/profile', { settingsFrom: '/tasks' })
  fireEvent.keyDown(window, { key: 'Escape' })
  expect(window.location.pathname).toBe('/tasks')
})

it('makes no saving claim: the API serves no footer while nothing in Settings saves through it', async () => {
  const { container } = await renderApp('/settings/profile')
  expect(container.querySelector('nav[aria-label="Settings sections"]')).not.toBeNull()
  expect(container.querySelector('.happ-setnav__f')).toBeNull()
  expect(container.querySelector('[data-pane="navigation"]')).not.toHaveTextContent('Changes save')
})

it('draws Your profile from the account fixture: name, role, organization, hours, Out of office and Pilot', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-11-24T16:50:00Z')) // a Tuesday, 11:50 AM in New York
  const { container } = await renderApp('/settings/profile')
  const card = container.querySelector<HTMLElement>('[data-block-kind="people.profile"]')!
  expect(within(card).getByRole('heading', { level: 1 })).toHaveTextContent('Morgan Ortiz')
  expect(card).toHaveTextContent('Your profile')
  expect(card).toHaveTextContent('Facilities manager · Meridian Campus Group')
  expect(card).toHaveTextContent('Working now')
  expect(card).toHaveTextContent('Name, role and organization come from Meridian Campus Group.')
  expect([...card.querySelectorAll('dt')].map(term => term.textContent)).toEqual(['Local time', 'Hours', 'Site', 'Here for'])
  expect([...card.querySelectorAll('dd b')].map(value => value.textContent)).toEqual(['11:50 AM', '7 AM–3:30 PM', 'Shenandoah Residential Campus', '7 yrs'])
  expect(card).toHaveTextContent('Mon–Fri')
  expect(card.querySelector('.happ-hero__now')).toHaveTextContent('11:50 AM')
  expect(['Change photo', 'Remove', 'Customize'].map(name => within(card).getByRole('button', { name }).textContent)).toEqual(['Change photo', 'Remove', 'Customize'])
  expect(within(card).getByRole('switch', { name: 'Out of office' })).not.toBeChecked()
  fireEvent.click(within(card).getByRole('switch', { name: 'Out of office' }))
  expect(within(card).getByRole('switch', { name: 'Out of office' })).toBeChecked()
  const pilot = within(container.querySelector<HTMLElement>('[data-block-kind="form.section"]')!)
  expect(pilot.getByRole('heading', { name: 'Pilot' })).toBeInTheDocument()
  fireEvent.change(pilot.getByRole('textbox', { name: 'What Pilot calls you' }), { target: { value: 'Mo' } })
  expect(pilot.getByText('“Morning, Mo.”')).toBeInTheDocument()
})

it('draws the large avatar with the presence ring and dot', async () => {
  const { container } = await renderApp('/settings/profile')
  const avatar = container.querySelector('[data-block-kind="people.profile"] .happ-av')!
  expect(avatar).toHaveClass('happ-av--ring')
  expect(avatar).toHaveAttribute('data-size', 'xl')
  expect(avatar.querySelector('.hl-avatar__presence')).not.toBeNull()
})

// P8: the account menu advertises Ctrl+/ for Help and keyboard shortcuts and Search settings advertises /; both keys do what they say
// (the prototype's shortcut list: Ctrl / "This list", / "Search settings, while in Settings").
it('opens Help and keyboard shortcuts with Ctrl+/', async () => {
  const { container } = await renderApp('/tasks')
  expect(fireEvent.keyDown(window, { key: '/', ctrlKey: true })).toBe(false)
  await waitFor(() => expect(window.location.pathname).toBe('/settings/shortcuts'))
  expect(crumbs(container)).toEqual(['Settings', 'Help'])
})

it('moves focus to Search settings with /, and leaves / to a field that has focus', async () => {
  await renderApp('/settings/profile')
  const search = await screen.findByRole('searchbox', { name: 'Search settings' })
  expect(fireEvent.keyDown(document.body, { key: '/' })).toBe(false)
  expect(search).toHaveFocus()
  expect(fireEvent.keyDown(search, { key: '/' })).toBe(true)
})

// S3: each Settings part drawn without Settings open names itself, the same note in both hosts; form.section still draws its group.
it.each([
  ['nav', <SettingsNav />, 'settings.nav has no settings source'], ['bar', <SettingsBar />, 'banner.settings has no settings source'],
  ['profile', <ProfileCard />, 'people.profile has no person source'],
])('draws the %s part without Settings open as a note naming it', (_part, part, note) => {
  render(part)
  expect(screen.getByRole('note').textContent).toBe(note)
})

it('draws form.section without Settings open as its titled group', () => {
  render(<FormSection block={{ id: 'pilot', kind: 'form.section', title: 'Pilot' }} />)
  expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Pilot')
})

it('falls back to the list icon for an icon settings.json does not name', () => {
  const { container } = render(settingsIcon('no-such-icon'))
  expect(container.querySelector('path')?.getAttribute('d')).toBe('M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01')
})

it('emits the shared form.section markup', () => {
  const block = { id: 'pilot', kind: 'form.section', title: 'Pilot', options: { rows: [{ row: 'prof-call', label: 'What Pilot calls you', says: '“Morning, {pilotName}.”', control: 'profCall' }, { row: 'other', label: 'Other', says: '', control: 'other' }] } }
  const { container } = render(<FormSection block={block} />)
  const expected = document.createElement('template')
  expected.innerHTML = formFixture.trim()
  const actual = document.createElement('template')
  actual.innerHTML = container.innerHTML
  expect(actual.content.firstElementChild!.isEqualNode(expected.content.firstElementChild)).toBe(true)
})
