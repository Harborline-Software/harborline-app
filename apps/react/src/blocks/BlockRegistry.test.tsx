import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { BlockRegistry, blockKinds, campusTasksPage, emptyPanePage } from './BlockRegistry'

it('renders a known block and a visible refusal in order', () => {
  const { container } = render(<BlockRegistry page={{ id: 'test', records: [], blocks: [
    { id: 'known', kind: 'page.header', title: 'Known' }, { id: 'unknown', kind: 'not.registered' },
  ] }} />)
  expect(Array.from(container.children, node => node.getAttribute('data-block-kind'))).toEqual(['page.header', 'not.registered'])
  expect(screen.getByRole('heading', { name: 'Known' })).toBeTruthy()
  expect(screen.getByRole('note').textContent).toContain('view_definition.kind_unknown: No renderer for block kind not.registered')
  expect(container.children[1].getAttribute('data-block-gap')).toBe('true')
})

it('draws the Campus tasks page solely as ordered blocks with its fixture records', () => {
  const { container } = render(<BlockRegistry page={campusTasksPage} />)
  expect(Array.from(container.children, node => [node.getAttribute('data-block-id'), node.getAttribute('data-block-kind')])).toEqual([
    ['head', 'page.header'], ['views', 'layout.views'],
  ])
  const view = container.querySelector('[data-block-view="list"]')!
  expect(Array.from(view.children, node => [node.getAttribute('data-block-id'), node.getAttribute('data-block-kind')])).toEqual([['places', 'layout.list'], ['systems', 'layout.list'], ['rows', 'layout.list']])
  // By place lists the top of the location tree (campus); the buildings are a level down, on each campus's place page.
  expect([...view.querySelectorAll('[data-block-id=places] p')].map(row => row.textContent)).toEqual(['North Campus | 4', 'South Campus | 1'])
  expect(view.querySelector('[data-block-id=systems]')!.textContent).toContain('HVAC | 2')
  expect(view.querySelector('[data-block-id=systems]')!.textContent).toContain('Electrical | 2')
  expect(view.querySelector('[data-block-id=systems]')!.textContent).toContain('Heating | 1')
  for (const title of ['Inspect air handler', 'Repair lighting', 'Replace filter', 'Test emergency power', 'Check boiler']) expect(view.querySelector('[data-block-id=rows]')!.textContent).toContain(title)
  expect(container.children.length).toBe(2)
})

it('switches views and refuses an unknown nested block through the same registry', () => {
  const { container } = render(<BlockRegistry page={{ id: 'test', records: [], blocks: [{ id: 'views', kind: 'layout.views', title: 'Task views', display: { views: [
    { id: 'first', label: 'First', blocks: [{ id: 'known', kind: 'page.header', title: 'Known' }] },
    { id: 'second', label: 'Second', blocks: [{ id: 'missing', kind: 'not.registered' }] },
  ] } }] }} />)
  expect(container.querySelector('[data-block-view="first"] > [data-block-id="known"]')).toBeTruthy()
  fireEvent.click(screen.getByRole('radio', { name: 'Second' }))
  const view = container.querySelector('[data-block-view="second"]')!
  expect(Array.from(view.children, node => [node.getAttribute('data-block-id'), node.getAttribute('data-block-kind')])).toEqual([['missing', 'not.registered']])
  expect(screen.getByRole('note').textContent).toContain('view_definition.kind_unknown: No renderer for block kind not.registered')
  expect(screen.getByRole('note').getAttribute('data-block-gap')).toBe('true')
})

it('reads the prototype kind catalogue', () => {
  expect(blockKinds).toEqual(["measure.summary", "layout.table", "layout.board", "layout.map", "layout.list", "layout.views", "record.details", "harness.welcome", "text.runs", "page.header", "page.feature", "navigator.tree", "capture.field", "layout.calendar", "layout.files", "helm.widget", "people.profile", "note.list", "note.start", "note.room", "people.org", "people.conversation", "measure.chart", "layout.timeline", "layout.pivot", "record.activity", "record.path", "nav.shortcuts", "media.image", "media.embed", "layout.tabs", "harness.ask", "form.section", "filter.bar", "nav.rail", "nav.bar", "harness.report", "banner.title"])
})

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.resetModules(); window.history.replaceState({}, '', '/') })
it('opens Tasks from the rail', async () => {
  vi.stubEnv('VITE_AUTHORIZATION_FIXTURE', '1')
  const { App } = await import('../App')
  const { container } = render(<App />)
  fireEvent.click(screen.getByRole('link', { name: 'Tasks' }))
  await waitFor(() => expect(Array.from(container.querySelectorAll('main .happ-page > [data-block-kind]'), node => node.getAttribute('data-block-kind'))).toEqual(['page.header', 'layout.views']))
  expect(container.querySelector('[data-block-view="list"] > [data-block-kind="layout.list"]')).toBeTruthy()
  expect(container.querySelector('[data-block-id="places"]')?.outerHTML).toBe('<div data-block-id="places" data-block-kind="layout.list"><div class="hl-card" data-hl-variant="outlined" data-hl-padding="md" data-hl-orientation="vertical" data-hl-separators="false"><h2 class="hl-card__title">By place</h2><div class="hl-card__content" data-hl-flex="false" data-hl-padding="md"><p><a href="/tasks/place/loc/North%20Campus">North Campus | 4</a></p><p><a href="/tasks/place/loc/South%20Campus">South Campus | 1</a></p></div></div></div>')
  expect(container.querySelector('[data-pane="navigation"] a[aria-current="page"]')?.textContent).toBe('Tasks')
})

// S1: a pane with nothing in it is still a page of blocks: its empty zone is the surfaces block (the prototype's empty zone,
// nav.shortcuts bound to the pane's surfaces), whose renderer draws the platform empty state. Expected values: tests/fixtures/blocks/pages/empty-pane.json.
it('draws an empty pane as its surfaces block, the empty state inside the block element', () => {
  const { container } = render(<BlockRegistry page={emptyPanePage} />)
  expect(Array.from(container.children, node => [node.getAttribute('data-block-id'), node.getAttribute('data-block-kind')])).toEqual([['surfaces', 'nav.shortcuts']])
  expect(container.querySelector('[data-block-kind="nav.shortcuts"] .happ-empty-pane')?.textContent).toContain('Nothing here yet')
})

it('draws an empty view as an empty view element, as Blazor does', () => {
  const { container } = render(<BlockRegistry page={{ id: 'test', records: [], blocks: [{ id: 'views', kind: 'layout.views', display: { views: [{ id: 'none', label: 'None', blocks: [] }] } }] }} />)
  expect(container.querySelector('[data-block-view="none"]')?.innerHTML).toBe('')
})
