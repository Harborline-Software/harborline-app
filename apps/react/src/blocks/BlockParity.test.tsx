import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { BlockRegistry, PageScopeContext, bannerPage, campusTaskPage, campusTasksPage, emptyPanePage, endPanelPage, notFoundPage, settingsNavigationPage, settingsPage, settingsProfilePage, type BlockPage, type PageScope } from './BlockRegistry'
import { account } from './blockData'
import { BannerPanesContext, PanelBackContext, PanelTabsContext } from './NavBar'
import { NavRailContext } from './NavRail'
import { SettingsContext } from './Settings'
import listRoot from '../../../../tests/fixtures/blocks/parity/list-root.html?raw'
import listPlace from '../../../../tests/fixtures/blocks/parity/list-place.html?raw'
import record from '../../../../tests/fixtures/blocks/parity/record.html?raw'
import notFound from '../../../../tests/fixtures/blocks/parity/not-found.html?raw'
import settingsSection from '../../../../tests/fixtures/blocks/parity/settings-section.html?raw'
import emptyPane from '../../../../tests/fixtures/blocks/parity/empty-pane.html?raw'
import viewsSwitch from '../../../../tests/fixtures/blocks/parity/views-switch.html?raw'
import listSysPlace from '../../../../tests/fixtures/blocks/parity/list-sys-place.html?raw'
import listLocBranch from '../../../../tests/fixtures/blocks/parity/list-loc-branch.html?raw'
import settingsSections from '../../../../tests/fixtures/blocks/parity/settings-sections.html?raw'
import profile from '../../../../tests/fixtures/blocks/parity/profile.html?raw'
import bannerLead from '../../../../tests/fixtures/blocks/parity/banner-lead.html?raw'
import bannerNeeds from '../../../../tests/fixtures/blocks/parity/banner-needs.html?raw'
import bannerPanes from '../../../../tests/fixtures/blocks/parity/banner-panes.html?raw'
import bannerSettings from '../../../../tests/fixtures/blocks/parity/banner-settings.html?raw'
import panelBack from '../../../../tests/fixtures/blocks/parity/panel-back.html?raw'
import panelTabsSlots from '../../../../tests/fixtures/blocks/parity/panel-tabs-slots.html?raw'

// Each page's blocks must emit the shared literal snapshot under tests/fixtures/blocks/parity, which BlockParityTests holds the Blazor
// lane to as well. The snapshots were composed, not captured: hl-* markup from the platform components at the pin, copy from the prototype
// (app.js), data from the fixtures. The data-block wrappers and happ-* structure were read from the app's own block code, so for those parts
// the snapshot holds the two hosts to each other. tests/fixtures/blocks/parity/README.md records how each file was produced.
// The platform's React SegmentedControl alone writes dir and data-hl-direction from the locale (Blazor writes dir only when the caller passes
// Direction): their values are asserted, then set aside (as parityIds does for ids). The difference is reported as an open parity gap.
const scope = (over: Partial<PageScope> = {}): PageScope => ({ base: '/tasks', title: 'Tasks', go: () => {}, ...over })
const viewsPage: BlockPage = { id: 'test', records: [], blocks: [{ id: 'views', kind: 'layout.views', title: 'Task views', display: { views: [
  { id: 'first', label: 'First', blocks: [{ id: 'known', kind: 'page.header', title: 'Known' }] },
  { id: 'second', label: 'Second', blocks: [{ id: 'missing', kind: 'not.registered' }] },
] } }] }
const only = (page: BlockPage, id: string): BlockPage => ({ ...page, blocks: page.blocks.filter(block => block.id === id) })
const none = () => {}
// Settings open on a section, for nav.shortcuts (settings.sections), people.profile and banner.settings.
const settings = (section: string) => (node: ReactElement) =>
  <SettingsContext.Provider value={{ section, account, organization: account.organizations[0], admin: false, go: none, close: none }}>{node}</SettingsContext.Provider>
const rail = (node: ReactElement) => <NavRailContext.Provider value={{ account, organizationId: account.organizations[0].id, destinations: [], activeItemId: '', shown: false,
  onNavigate: none, onSettings: none, onOrganizationChange: none, onShownChange: none }}>{node}</NavRailContext.Provider>
const panes = (node: ReactElement) =>
  <BannerPanesContext.Provider value={{ open: { 'end-sidebar': false, 'bottom-panel': false, 'end-panel': false }, onToggle: none }}>{node}</BannerPanesContext.Provider>
const back = (node: ReactElement) => <PanelBackContext.Provider value={{ label: 'Tasks', onBack: none }}>{node}</PanelBackContext.Provider>
const tabs = (node: ReactElement) => <PanelTabsContext.Provider value={{ tabs: [{ id: 'inspector', label: 'Inspector', icon: 'info' }], current: 'inspector',
  addable: [{ id: 'notes', label: 'Notes', icon: 'list' }], onSelect: none, onAdd: none, onClose: none, onClosePanel: none }}>{node}</PanelTabsContext.Provider>
const bare = (node: ReactElement) => node

// The people.profile clock: a Tuesday, 11:50 AM in New York (SettingsTests uses the same instant).
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-11-24T16:50:00Z')) })
afterEach(() => { vi.useRealTimers() })

it.each([
  ['list-root', listRoot, () => campusTasksPage, scope()],
  ['list-place', listPlace, () => campusTasksPage, scope({ tree: 'loc', path: ['North Campus', 'North Hall'] })],
  ['record', record, () => campusTaskPage, scope({ record: 'task-3' })],
  ['not-found', notFound, () => notFoundPage, scope({ missing: '/nowhere' })],
  ['settings-section', settingsSection, () => settingsPage, scope({ title: 'Notifications' })],
  ['empty-pane', emptyPane, () => emptyPanePage, scope()],
  ['views-switch', viewsSwitch, () => viewsPage, scope()],
  ['list-sys-place', listSysPlace, () => campusTasksPage, scope({ tree: 'sys', path: ['HVAC'] })],
  ['list-loc-branch', listLocBranch, () => campusTasksPage, scope({ tree: 'loc', path: ['North Campus'] })],
  ['settings-sections', settingsSections, () => settingsNavigationPage, scope(), settings('notifications')],
  ['profile', profile, () => settingsProfilePage, scope(), settings('profile')],
  ['banner-lead', bannerLead, () => only(bannerPage, 'lead'), scope(), rail],
  ['banner-needs', bannerNeeds, () => only(bannerPage, 'needs'), scope()],
  ['banner-panes', bannerPanes, () => only(bannerPage, 'panes'), scope(), panes],
  ['banner-settings', bannerSettings, () => only(bannerPage, 'settings'), scope(), settings('profile')],
  ['panel-back', panelBack, () => only(endPanelPage, 'back'), scope(), back],
  // Only the strip's leading and trailing slots: the tabs themselves are the platform Tabs, held by its own conformance tests.
  ['panel-tabs-slots', panelTabsSlots, () => only(endPanelPage, 'tabs'), scope(), tabs, '.hl-tabs__leading, .hl-tabs__trailing'],
] as const)('%s emits the shared parity snapshot', (_name, snapshot, page, value, wrap: (node: ReactElement) => ReactElement = bare, select?: string) => {
  // Pages are installed from the fixture API before each test, so the table names them lazily.
  const { container } = render(wrap(<PageScopeContext.Provider value={value}><BlockRegistry page={page()} /></PageScopeContext.Provider>))
  const actual = select ? document.createElement('div') : container.cloneNode(true) as HTMLElement
  if (select) for (const part of container.querySelectorAll(select)) actual.appendChild(part.cloneNode(true))
  for (const control of actual.querySelectorAll('.hl-segmented-control')) {
    expect([control.getAttribute('dir'), control.getAttribute('data-hl-direction')]).toEqual(['ltr', 'ltr'])
    control.removeAttribute('dir')
    control.removeAttribute('data-hl-direction')
  }
  actual.normalize()
  const expected = document.createElement('div')
  expected.innerHTML = snapshot.trim()
  expect(actual.isEqualNode(expected)).toBe(true)
})
