import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { parseRoute, routePath } from '../navigation/route'

// Identity-based paths, the Banner's banner.title trail and the list page's list.head and place crumb, after the DES-0008
// prototype (crumbs(), list.head, list.crumb; design.md §11). Expected values are literals from tests/fixtures/blocks/pages/todo.list.json (what the API mock node serves).
// Mirrors RouteTests in the Blazor lane.
const trail = (container: HTMLElement) => [...container.querySelectorAll('[data-pane="banner"] nav[aria-label="You are here"] :is(.hl-breadcrumb__link,.hl-breadcrumb__text)')]
  .map(step => [step.textContent, step.getAttribute('href'), step.getAttribute('aria-current')])
const crumb = (container: HTMLElement) => [...container.querySelectorAll('main .happ-crumb a')].map(link => [link.textContent, link.getAttribute('href')])
const heading = (container: HTMLElement) => container.querySelector('main h1')?.textContent

async function open(path: string) {
  vi.stubEnv('VITE_AUTHORIZATION_FIXTURE', '1')
  window.history.replaceState({}, '', path)
  const { App } = await import('../App')
  const view = render(<App />)
  await waitFor(() => expect(view.container.querySelector('[data-pane="banner"] nav[aria-label="You are here"]')).not.toBeNull())
  return view
}

beforeEach(() => window.localStorage.clear())
afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); window.history.replaceState({}, '', '/'); window.localStorage.clear() })

it.each([
  ['/', { page: 'home' }],
  ['/tasks', { page: 'list', dest: 'tasks' }],
  ['/tasks/task-3', { page: 'record', dest: 'tasks', record: 'task-3' }],
  ['/tasks/place/loc/North%20Campus/North%20Hall', { page: 'place', dest: 'tasks', tree: 'loc', path: ['North Campus', 'North Hall'] }],
  ['/access.holders', { page: 'list', dest: 'access.holders' }],
] as const)('reads %s as a page and writes it back', (path, route) => {
  expect(parseRoute(path)).toEqual(route)
  expect(routePath(route)).toBe(path)
})

it.each(['/tasks/place', '/tasks/place/loc', '/tasks/a/b', '/tasks/place/floor/North%20Hall'])('reads %s as no page', path => {
  expect(parseRoute(path)).toEqual({ page: 'not-found' })
})

it('gives the rail its real paths', async () => {
  const { container } = await open('/')
  expect([...container.querySelectorAll('[data-pane="navigation"] a')].map(link => [link.textContent, link.getAttribute('href')])).toEqual([
    ['Home', '/'], ['Assets', '/assets'], ['Run report', '/run-report'], ['Tasks', '/tasks'],
  ])
  expect(container.querySelector('[data-pane="navigation"] a[data-enhance-nav]')).toBeNull()
})

it('draws Home, a list, a record and a place from a pasted address', async () => {
  const home = await open('/')
  expect(trail(home.container)).toEqual([['Home', null, 'page']])
  home.unmount()

  const list = await open('/tasks')
  await waitFor(() => expect(heading(list.container)).toBe('Tasks'))
  expect(trail(list.container)).toEqual([['Tasks', null, 'page']])
  expect(list.container.querySelector('main .happ-head__n')?.textContent).toBe('5')
  // The view switch sits in the head, as the prototype's list.head draws viewSwitch: List, the one declared view.
  expect([...list.container.querySelectorAll('main .happ-head [role="radio"]')].map(option => [option.textContent, option.getAttribute('aria-checked')])).toEqual([['List', 'true']])
  expect(crumb(list.container)).toEqual([])
  list.unmount()

  const record = await open('/tasks/task-3')
  await waitFor(() => expect(heading(record.container)).toBe('Replace filter'))
  expect(trail(record.container)).toEqual([['Tasks', '/tasks', null], ['Replace filter', null, 'page']])
  expect([...record.container.querySelectorAll('main [data-block-kind="record.details"] dt, main [data-block-kind="record.details"] dd')].map(cell => cell.textContent))
    .toEqual(['Status', 'In progress', 'Location', 'North Campus › North Hall', 'System', 'HVAC'])
  record.unmount()

  const place = await open('/tasks/place/loc/North%20Campus/North%20Hall')
  await waitFor(() => expect(heading(place.container)).toBe('North Hall'))
  expect(trail(place.container)).toEqual([['Tasks', '/tasks', null], ['North Hall', null, 'page']])
  expect(place.container.querySelector('main nav.happ-crumb')).toHaveAttribute('aria-label', 'Location')
  expect(crumb(place.container)).toEqual([['Tasks', '/tasks'], ['North Campus', '/tasks/place/loc/North%20Campus']])
  expect(place.container.querySelector('main .happ-crumb')!.textContent).not.toContain('North Hall')
  expect(place.container.querySelector('main .happ-head__sub')?.textContent).toBe('Building · 2 tasks · North Campus')
  expect(place.container.querySelector('main .happ-head__n')).toBeNull()
  expect([...place.container.querySelectorAll('[data-block-id="rows"] a')].map(link => [link.textContent, link.getAttribute('href')]))
    .toEqual([['Inspect air handler', '/tasks/task-1'], ['Replace filter', '/tasks/task-3']])
})

it('draws a top place summary and a System crumb for the sys tree', async () => {
  const campus = await open('/tasks/place/loc/North%20Campus')
  await waitFor(() => expect(heading(campus.container)).toBe('North Campus'))
  expect(campus.container.querySelector('main .happ-head__sub')?.textContent).toBe('Campus · 4 tasks')
  expect(crumb(campus.container)).toEqual([['Tasks', '/tasks']])
  expect([...campus.container.querySelectorAll('[data-block-id="places"] a')].map(link => [link.textContent, link.getAttribute('href')]))
    .toEqual([['North Hall | 2', '/tasks/place/loc/North%20Campus/North%20Hall'], ['Library | 2', '/tasks/place/loc/North%20Campus/Library']])
  campus.unmount()

  const system = await open('/tasks/place/sys/HVAC')
  await waitFor(() => expect(heading(system.container)).toBe('HVAC'))
  expect(system.container.querySelector('main nav.happ-crumb')).toHaveAttribute('aria-label', 'System')
  expect(system.container.querySelector('main .happ-head__sub')?.textContent).toBe('System · 2 tasks')
})

it('links the list rows to place and record routes, pushes each navigation and goes Back', async () => {
  const { container } = await open('/tasks')
  await waitFor(() => expect(heading(container)).toBe('Tasks'))
  expect([...container.querySelectorAll('[data-block-id="places"] a')].map(link => [link.textContent, link.getAttribute('href')]))
    .toEqual([['North Campus | 4', '/tasks/place/loc/North%20Campus'], ['South Campus | 1', '/tasks/place/loc/South%20Campus']])
  expect([...container.querySelectorAll('[data-block-id="systems"] a')].map(link => link.getAttribute('href')))
    .toEqual(['/tasks/place/sys/HVAC', '/tasks/place/sys/Electrical', '/tasks/place/sys/Heating'])
  const length = window.history.length
  fireEvent.click(screen.getByRole('link', { name: 'North Campus | 4' }))
  expect(window.location.pathname).toBe('/tasks/place/loc/North%20Campus')
  expect(heading(container)).toBe('North Campus')
  fireEvent.click(screen.getByRole('link', { name: 'Inspect air handler' }))
  expect(window.location.pathname).toBe('/tasks/task-1')
  expect(heading(container)).toBe('Inspect air handler')
  expect(window.history.length).toBe(length + 2)

  await act(async () => { window.history.back(); await new Promise(resolve => window.addEventListener('popstate', resolve, { once: true })) })
  expect(window.location.pathname).toBe('/tasks/place/loc/North%20Campus')
  expect(heading(container)).toBe('North Campus')
  // The place crumb's list link is a navigation too.
  fireEvent.click(container.querySelector('main .happ-crumb a')!)
  expect(window.location.pathname).toBe('/tasks')
  expect(heading(container)).toBe('Tasks')
})

it('draws a not-found refusal as a block for an unknown path', async () => {
  for (const path of ['/nowhere', '/tasks/task-99', '/tasks/place/loc/Atlantis']) {
    const view = await open(path)
    await waitFor(() => expect(view.container.querySelector('main [data-block-kind="page.header"] [role="note"]')).toHaveTextContent(`route.not_found: Nothing is at ${path}`))
    expect(heading(view.container)).toBe('Not found')
    view.unmount()
  }
})

it('leads the trail with the page icon while the rail shows labels, and with the tenant while it is compact', async () => {
  const { container } = await open('/tasks')
  const lead = () => container.querySelector('[data-pane="banner"] nav[aria-label="You are here"]')!
  expect(lead().querySelector('.happ-crumbs__icon')).toHaveAttribute('data-initials', 'T')
  expect(lead().querySelector('.happ-crumbs__mark')).toBeNull()
  fireEvent.click(container.querySelector('[data-pane="navigation"] button[aria-label="Navigation"]')!)
  expect(lead().querySelector('.happ-crumbs__icon')).toBeNull()
  expect([lead().querySelector('.happ-crumbs__mark')?.textContent, lead().querySelector('.happ-crumbs__tenant')?.textContent]).toEqual(['MC', 'Meridian Campus Group'])
  expect([...lead().querySelectorAll('.happ-crumbs__sep')].map(sep => sep.textContent)).toEqual(['/'])
})

// P3: Back and Forward restore the whole address: the page, even between two refused addresses, and the panels in the query.
const restore = (address: string) => act(async () => { window.history.pushState(null, '', address); window.dispatchEvent(new PopStateEvent('popstate')) })
const refusal = (container: HTMLElement) => container.querySelector('main [data-block-kind="page.header"] [role="note"]')?.textContent

it('names the restored address when Back moves between two refused addresses', async () => {
  const { container } = await open('/tasks/a/b')
  await waitFor(() => expect(refusal(container)).toBe('route.not_found: Nothing is at /tasks/a/b'))
  await restore('/nowhere/a/b')
  expect(refusal(container)).toBe('route.not_found: Nothing is at /nowhere/a/b')
})

it('restores the open panels from the query when Back or Forward changes only the query', async () => {
  const { container } = await open('/tasks')
  await waitFor(() => expect(heading(container)).toBe('Tasks'))
  expect(container.querySelector('[data-pane="end-panel"]')).toBeNull()
  await restore('/tasks?panels=pilot')
  expect([...container.querySelectorAll('[data-pane="end-panel"] [role="tab"]')].map(tab => tab.textContent)).toEqual(['Pilot'])
  expect(window.location.search).toBe('?panels=pilot')
  await restore('/tasks')
  expect(container.querySelector('[data-pane="end-panel"]')).toBeNull()
  expect(window.location.search).toBe('')
})
