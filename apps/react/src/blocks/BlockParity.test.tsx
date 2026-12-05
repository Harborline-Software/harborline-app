import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { BlockRegistry, PageScopeContext, campusTaskPage, campusTasksPage, emptyPanePage, notFoundPage, settingsPage, type BlockPage, type PageScope } from './BlockRegistry'
import listRoot from '../../../../tests/fixtures/blocks/parity/list-root.html?raw'
import listPlace from '../../../../tests/fixtures/blocks/parity/list-place.html?raw'
import record from '../../../../tests/fixtures/blocks/parity/record.html?raw'
import notFound from '../../../../tests/fixtures/blocks/parity/not-found.html?raw'
import settingsSection from '../../../../tests/fixtures/blocks/parity/settings-section.html?raw'
import emptyPane from '../../../../tests/fixtures/blocks/parity/empty-pane.html?raw'
import viewsSwitch from '../../../../tests/fixtures/blocks/parity/views-switch.html?raw'

// Each page's blocks must emit the shared literal snapshot under tests/fixtures/blocks/parity, which BlockParityTests holds the Blazor
// lane to as well. Expected markup is hand-written from the platform components at the pin and the prototype (app.js), not from this code.
// The platform's React SegmentedControl alone writes dir and data-hl-direction from the locale (Blazor writes dir only when the caller passes
// Direction): their values are asserted, then set aside (as parityIds does for ids). The difference is reported as an open parity gap.
const scope = (over: Partial<PageScope> = {}): PageScope => ({ base: '/tasks', title: 'Tasks', go: () => {}, ...over })
const viewsPage: BlockPage = { id: 'test', records: [], blocks: [{ id: 'views', kind: 'layout.views', title: 'Task views', display: { views: [
  { id: 'first', label: 'First', blocks: [{ id: 'known', kind: 'page.header', title: 'Known' }] },
  { id: 'second', label: 'Second', blocks: [{ id: 'missing', kind: 'not.registered' }] },
] } }] }

it.each([
  ['list-root', listRoot, () => campusTasksPage, scope()],
  ['list-place', listPlace, () => campusTasksPage, scope({ tree: 'loc', path: ['North Campus', 'North Hall'] })],
  ['record', record, () => campusTaskPage, scope({ record: 'task-3' })],
  ['not-found', notFound, () => notFoundPage, scope({ missing: '/nowhere' })],
  ['settings-section', settingsSection, () => settingsPage, scope({ title: 'Notifications' })],
  ['empty-pane', emptyPane, () => emptyPanePage, scope()],
  ['views-switch', viewsSwitch, () => viewsPage, scope()],
] as const)('%s emits the shared parity snapshot', (_name, snapshot, page, value) => {
  // Pages are installed from the fixture API before each test, so the table names them lazily.
  const { container } = render(<PageScopeContext.Provider value={value}><BlockRegistry page={page()} /></PageScopeContext.Provider>)
  const actual = container.cloneNode(true) as HTMLElement
  for (const control of actual.querySelectorAll('.hl-segmented-control')) {
    expect([control.getAttribute('dir'), control.getAttribute('data-hl-direction')]).toEqual(['ltr', 'ltr'])
    control.removeAttribute('dir')
    control.removeAttribute('data-hl-direction')
  }
  actual.normalize()
  const expected = document.createElement('div')
  expected.innerHTML = snapshot.trim()
  expect(actual.innerHTML).toBe(expected.innerHTML)
  expect(actual.isEqualNode(expected)).toBe(true)
})
