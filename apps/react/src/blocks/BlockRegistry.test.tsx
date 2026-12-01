import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { BlockRegistry, blockKinds, patientsPage } from './BlockRegistry'

it('renders a known block and a visible refusal in order', () => {
  const { container } = render(<BlockRegistry page={{ id: 'test', records: [], blocks: [
    { id: 'known', kind: 'page.header', title: 'Known' }, { id: 'unknown', kind: 'not.registered' },
  ] }} />)
  expect(Array.from(container.children, node => node.getAttribute('data-block-kind'))).toEqual(['page.header', 'not.registered'])
  expect(screen.getByRole('heading', { name: 'Known' })).toBeTruthy()
  expect(screen.getByRole('note').textContent).toContain('view_definition.kind_unknown: No renderer for block kind not.registered')
  expect(container.children[1].getAttribute('data-block-gap')).toBe('true')
})

it('draws the Clinic patients page solely as ordered blocks with its fixture records', () => {
  const { container } = render(<BlockRegistry page={patientsPage} />)
  expect(Array.from(container.children, node => [node.getAttribute('data-block-id'), node.getAttribute('data-block-kind')])).toEqual([
    ['head', 'page.header'], ['views', 'layout.views'],
  ])
  const view = container.querySelector('[data-block-view="list"]')!
  expect(Array.from(view.children, node => [node.getAttribute('data-block-id'), node.getAttribute('data-block-kind')])).toEqual([['rows', 'layout.list']])
  expect(container.textContent).toContain('Alex Morgan')
  expect(container.textContent).toContain('Sam Rivera')
  expect(container.children.length).toBe(2)
})

it('switches views and refuses an unknown nested block through the same registry', () => {
  const { container } = render(<BlockRegistry page={{ id: 'test', records: [], blocks: [{ id: 'views', kind: 'layout.views', title: 'Patient views', display: { views: [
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
  expect(blockKinds).toEqual(["measure.summary", "layout.table", "layout.board", "layout.map", "layout.list", "layout.views", "record.details", "harness.welcome", "text.runs", "page.header", "page.feature", "navigator.tree", "capture.field", "layout.calendar", "layout.files", "helm.widget", "people.profile", "note.list", "note.start", "note.room", "people.org", "people.conversation", "measure.chart", "layout.timeline", "layout.pivot", "record.activity", "record.path", "nav.shortcuts", "media.image", "media.embed", "layout.tabs", "harness.ask", "form.section", "filter.bar", "nav.rail", "nav.bar", "harness.report"])
})

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.resetModules(); window.history.replaceState({}, '', '/') })
it('opens Patients from the rail', async () => {
  vi.stubEnv('VITE_AUTHORIZATION_FIXTURE', '1')
  const { App } = await import('../App')
  const { container } = render(<App />)
  await waitFor(() => expect(screen.getByText('Patients')).toBeTruthy())
  fireEvent.click(screen.getByText('Patients'))
  await waitFor(() => expect(Array.from(container.querySelectorAll('main .happ-page > [data-block-kind]'), node => node.getAttribute('data-block-kind'))).toEqual(['page.header', 'layout.views']))
  expect(container.querySelector('[data-block-view="list"] > [data-block-kind="layout.list"]')).toBeTruthy()
})
