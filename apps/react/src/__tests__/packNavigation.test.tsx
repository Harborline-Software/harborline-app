import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import fixture from '../../../../tests/fixtures/access-navigation.json'
import workshop from '../../../../tests/fixtures/workshop-navigation.json'

const media = window.matchMedia
const innerWidth = window.innerWidth
const workshopItems = [
  ['asset-types', 'Asset types'], ['forms', 'Forms'], ['workflows', 'Workflows'], ['standards', 'Standards'],
  ['defaults', 'Defaults'], ['terminology', 'Terminology'], ['documents', 'Documents'], ['taxonomies', 'Taxonomies'],
  ['reports', 'Reports'], ['data-exchanges', 'Data exchanges'], ['standing-rules', 'Standing rules'],
  ['schedules', 'Schedules'], ['views', 'Views'],
] as const
const workshopKeys = ['workshop.workspace', 'workshop.definitions', ...workshopItems.map(([id]) => `workshop.${id}`)]
// The rev7 Navigation pane is one nav.rail block: Home, then every declared item as one flat list, with no workspace switcher.
const railLinks = (container: HTMLElement) => [...container.querySelectorAll('[data-pane="navigation"] a')].map(link => [link.getAttribute('href'), link.textContent])
// The Banner's pane switches (nav.bar bound to banner.panes): End sidebar, Bottom panel, End panel, each with its pressed state.
const panelToggles = (container: HTMLElement) => [...container.querySelectorAll<HTMLButtonElement>('[data-pane="banner"] button[aria-pressed]')].map(button => [button.getAttribute('aria-label'), button.getAttribute('aria-pressed')])
const accessFirst = { ...workshop, pack: { ...workshop.pack, seedWorkspaces: [...fixture.pack.seedWorkspaces, ...workshop.pack.seedWorkspaces] } }

it.each(['admin-forms', 'admin-reports', 'admin-views', 'admin-data-exchange', 'admin-scheduling'])
  ('refuses retired route %s as not found even when no navigation seed is configured', async item => {
    vi.stubEnv('VITE_AUTHORIZATION_FIXTURE', '1')
    vi.stubEnv('VITE_AUTHORIZATION_API_ORIGIN', '')
    window.history.replaceState({}, '', `/${item}`)
    const request = vi.fn()
    vi.stubGlobal('fetch', request)
    const { App } = await import('../App')
    const cut = render(<App />)
    await waitFor(() => expect(cut.container.querySelector('main [role="note"]')).toHaveTextContent(`route.not_found: Nothing is at /${item}`))
    expect(cut.container.querySelector('main h1')).toHaveTextContent('Not found')
    expect(window.location.pathname).toBe(`/${item}`)
    expect(cut.container.querySelector('[role=grid]')).toBeNull()
    expect(cut.container.querySelectorAll('[href*="admin-forms"],[href*="admin-reports"],[href*="admin-views"],[href*="admin-data-exchange"],[href*="admin-scheduling"]')).toHaveLength(0)
    expect(request).not.toHaveBeenCalled()
  })

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.resetModules()
  window.matchMedia = media
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: innerWidth })
  window.history.replaceState({}, '', '/')
})

it.each(['health', 'browse'])('restores an explicit %s surface for a declared Workshop item', async surface => {
  vi.stubEnv('VITE_FORMS_FIXTURE', '1')
  vi.stubEnv('VITE_AUTHORIZATION_FIXTURE', '1')
  vi.stubEnv('VITE_AUTHORIZATION_API_ORIGIN', 'http://localhost:7308')
  window.history.replaceState({}, '', `/forms?surface=${surface}&selected=inspection%401.0.0&panels=inspector`)
  const viewId = `platform.${surface}.forms`
  const plan = { definitionHash: 'hash', definitionId: viewId, definitionVersion: '1.0.0',
    packKey: 'harborline.platform', packVersion: '1.0.0', definitionKind: 'ViewDefinition',
    bindings: { viewKind: 'layout.table', parameters: { fields: [{ id: 'formId', label: 'Key' }] } } }
  const fetchMock = vi.fn(async (url: string | URL | Request) => {
    const path = String(url)
    if (path.endsWith('/navigation/workspaces')) return Response.json(workshop)
    if (path.includes('/ViewDefinition/')) return Response.json({ renderPlan: plan })
    if (path.includes('/catalogue/definitions?')) return Response.json({ entries: [{ id: 'inspection', version: '1.0.0', status: 'Published' }], kindsUnavailable: [] })
    return Response.json([])
  })
  vi.stubGlobal('fetch', fetchMock)
  const { App } = await import('../App')
  const cut = render(<App />)
  await waitFor(() => expect(cut.container.querySelector('[aria-label="Definition inspector"]')).toHaveTextContent('inspection'))
  expect(fetchMock.mock.calls.filter(([url]) => String(url).includes('/ViewDefinition/')).map(([url]) => url))
    .toEqual([`/api/local-node/catalogue/definitions/ViewDefinition/${viewId}`])
  expect(new URLSearchParams(window.location.search).get('surface')).toBe(surface)
})

it('restores the packaged Views authoring editor on the declared Workshop surface', async () => {
  vi.stubEnv('VITE_FORMS_FIXTURE', '1')
  vi.stubEnv('VITE_AUTHORIZATION_FIXTURE', '1')
  vi.stubEnv('VITE_AUTHORIZATION_API_ORIGIN', 'http://localhost:7308')
  window.history.replaceState({}, '', '/views?surface=platform.editor.views')
  const request = vi.fn(async (url: string | URL | Request) => String(url).endsWith('/navigation/workspaces')
    ? Response.json(workshop)
    : Response.json([]))
  vi.stubGlobal('fetch', request)

  const { App } = await import('../App')
  const view = render(<App />)

  await waitFor(() => expect(view.container.querySelector('[aria-label="View authoring"]')).not.toBeNull())
  expect(screen.getByRole('textbox', { name: 'View name' })).toBeInTheDocument()
  expect(screen.getByRole('combobox', { name: 'Who it belongs to' })).toBeInTheDocument()
  expect(request.mock.calls.some(([url]) => String(url).includes('/ViewDefinition/'))).toBe(false)
  expect(new URLSearchParams(window.location.search).get('surface')).toBe('platform.editor.views')
})

it('renders the declared Access workspace and panels, removes them with the declaration, and retries a refused read', async () => {
  vi.stubEnv('VITE_FORMS_FIXTURE', '1')
  vi.stubEnv('VITE_AUTHORIZATION_FIXTURE', '1')
  vi.stubEnv('VITE_AUTHORIZATION_API_ORIGIN', 'http://localhost:7308')
  window.matchMedia = query => ({ ...media(query), matches: !query.includes('max-width') })
  const response = { value: structuredClone(fixture), status: 200 }
  const request = vi.fn(async (url: string | URL | Request) => String(url).endsWith('/navigation/workspaces')
    ? new Response(JSON.stringify(response.value), { status: response.status })
    : new Response('[]'))
  vi.stubGlobal('fetch', request)
  const { App } = await import('../App')
  const first = render(<App />)
  await waitFor(() => expect(first.container.textContent).toContain('Holders'))
  expect(request.mock.calls.some(([url]) => String(url).endsWith('/api/local-node/navigation/workspaces'))).toBe(true)
  const toggle = screen.getByRole('button', { name: 'End panel', pressed: false })
  await act(async () => toggle.click())
  expect(toggle).toHaveAttribute('aria-pressed', 'true')
  expect(first.container.querySelector('[data-pane="end-panel"] [data-panel-id="access-details"]')).not.toBeNull()
  first.unmount()

  response.value.pack.seedWorkspaces = []
  response.value.pack.panelSet = []
  const removed = await act(async () => render(<App />))
  expect(removed.container.textContent).not.toContain('Holders')
  // With no declared panel, the End panel opens on its empty zone.
  await act(async () => screen.getByRole('button', { name: 'End panel', pressed: false }).click())
  expect(removed.container.querySelector('[data-pane="end-panel"]')).toHaveTextContent('Nothing here yet')
  expect(removed.container.querySelector('[data-panel-id]')).toBeNull()
  removed.unmount()

  response.status = 403
  const refused = render(<App />)
  expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load application navigation')
  response.status = 200
  response.value = structuredClone(fixture)
  await act(async () => screen.getByRole('button', { name: 'Retry navigation' }).click())
  await waitFor(() => expect(refused.container.textContent).toContain('Holders'))
  expect(screen.queryByRole('alert')).toBeNull()
})

// The End panel docks once the host minus the labelled rail (236px) leaves 944px for Main and the panel; narrower, it overlays Main.
it.each([[480, 'overlay', false], [720, 'overlay', false], [1024, 'overlay', false], [1024, 'overlay', true], [1280, 'docked', false]] as const)('restores the shared Workshop address and command census at %ipx (End panel %s, Access first: %s)', async (width, placement, multipleWorkspaces) => {
  vi.stubEnv('VITE_FORMS_FIXTURE', '1')
  vi.stubEnv('VITE_AUTHORIZATION_FIXTURE', '1')
  vi.stubEnv('VITE_AUTHORIZATION_API_ORIGIN', 'http://localhost:7308')
  window.matchMedia = query => ({ ...media(query), matches: [...query.matchAll(/(min|max)-width:\s*(\d+)px/g)].every(([, bound, value]) => bound === 'min' ? width >= Number(value) : width <= Number(value)) })
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width })
  window.history.replaceState({}, '', multipleWorkspaces
    ? '/forms?source=shared%20link&selected=inspection%401.0.0&panels=inspector#details'
    : '/forms?selected=inspection%401.0.0&panels=inspector,pilot')
  const declaration = multipleWorkspaces ? accessFirst : workshop
  let releaseNavigation!: () => void
  const navigationReady = new Promise<void>(resolve => { releaseNavigation = resolve })

  const plan = {
    definitionHash: 'forms-hash', definitionId: 'platform.list.forms', definitionVersion: '1.0.0',
    packKey: 'harborline.platform', packVersion: '1.0.0', definitionKind: 'ViewDefinition',
    bindings: { viewKind: 'layout.table', parameters: { fields: [{ id: 'formId', label: 'Key' }, { id: 'title', label: 'Title' }, { id: 'version', label: 'Version' }] } },
  }
  const entries = [
    { id: 'work-order', version: '1.0.0', status: 'Published', title: { defaultLocale: 'en', values: { en: 'Work order' } }, body: { cascadeLayer: 'Tenant' } },
    { id: 'inspection', version: '1.0.0', status: 'Published', title: { defaultLocale: 'en', values: { en: 'Inspection' } }, body: { cascadeLayer: 'Pack' } },
  ]
  vi.stubGlobal('fetch', vi.fn(async (url: string | URL | Request) => {
    const path = String(url)
    if (path.endsWith('/api/local-node/navigation/workspaces')) {
      await navigationReady
      return Response.json(declaration)
    }
    if (path.includes('/ViewDefinition/')) return Response.json({ renderPlan: plan })
    if (path.includes('/catalogue/definitions?kind=FormDefinition')) return Response.json({ entries, kindsUnavailable: [] })
    return Response.json([])
  }))

  const { App } = await import('../App')
  const view = render(<App />)
  expect(screen.queryByRole('link', { name: 'Forms' })).toBeNull()
  await act(async () => releaseNavigation())

  await waitFor(() => expect(view.container.querySelector('[data-panel-id="inspector"]')).toHaveTextContent('Inspection'))
  expect(screen.queryByRole('button', { name: /Workspaces$/ })).toBeNull()
  expect(view.container.querySelector('[data-pane="banner"] nav[aria-label="You are here"] [aria-current="page"]')).toHaveTextContent(/^Forms$/)
  const workspace = workshop.pack.seedWorkspaces[0]
  const group = workspace.groups[0]
  const panel = workshop.pack.panelSet[0]
  expect([workspace.id, workspace.labelKey]).toEqual(['workshop', 'workshop.workspace'])
  expect([group.id, group.labelKey, group.itemIds]).toEqual(['definitions', 'workshop.definitions', workshopItems.map(([id]) => id)])
  expect(group.items.map(item => [item.id, item.labelKey, item.label])).toEqual(workshopItems.map(([id, label]) => [id, `workshop.${id}`, label]))
  const labels: Record<string, string> = { 'workshop.workspace': 'Workshop', 'workshop.definitions': 'Definitions', 'panels.inspector': 'Inspector' }
  const rail = view.container.querySelector<HTMLElement>('[data-pane="navigation"]')!
  // A phone (640px or narrower) has the bottom tab bar, whose tenant is the Banner's; and no Bottom panel switch.
  const phone = width <= 640
  expect(phone ? view.container.querySelector('[data-pane="banner"] .happ-crumbs__tenant') : rail.querySelector('.happ-rail__tenant')).toHaveTextContent('Meridian Campus Group')
  expect(railLinks(view.container)).toEqual([
    ['/', 'Home'], ...(multipleWorkspaces ? [['/access.holders', 'Holders']] : []),
    ...workshopItems.map(([id, label]) => [`/${id}`, label]), ['/tasks', 'Tasks']])
  // Group and workspace names are not rail rows: the list is flat.
  expect(rail).not.toHaveTextContent('Definitions')
  for (const key of workshopKeys) expect(rail).not.toHaveTextContent(key)
  expect(screen.getByRole('link', { name: 'Forms' })).toHaveAttribute('aria-current', 'page')
  expect(panelToggles(view.container)).toEqual([['End sidebar', 'false'], ...(phone ? [] : [['Bottom panel', 'false']]), ['End panel', 'true']])
  expect([panel.id, panel.binding]).toEqual(['inspector', 'panels.inspector.toggle'])
  expect(workshop.pack.modeSwitch).toBeNull()
  expect(await screen.findByRole('grid', {}, { timeout: 10_000 })).toBeInTheDocument()
  await waitFor(() => expect(view.container.querySelector('[data-panel-id="inspector"]')).not.toBeNull())
  const inspector = view.container.querySelector<HTMLElement>('[data-panel-id="inspector"]')!
  // The End panel's tab strip names the panel; its body sits directly in the panel.
  expect([...inspector.children].map(child => child.tagName)).toEqual(['P', 'SECTION'])
  expect(inspector.children[0]).toHaveTextContent('Inspection · follows selection')
  expect(inspector.children[1]).toHaveAttribute('aria-label', 'Definition inspector')
  expect(inspector.querySelector('.happ-pilot')).toBeNull()
  expect(inspector).toHaveTextContent('"cascadeLayer": "Pack"')
  const address = new URLSearchParams(window.location.search)
  // This fixture has one implicit facet and one open record: the selected definition.
  expect({
    // Literal expectations: the current rail item is the Forms item, and the open panel is the fixture's inspector.
    current: rail.querySelector('a[aria-current="page"]')?.getAttribute('href'),
    // A phone's push sheet has a Back row in place of the tab strip, so the open panel is named by its region.
    heading: phone ? inspector.getAttribute('aria-label') : within(view.container.querySelector<HTMLElement>('[data-pane="end-panel"]')!).getByRole('tab', { selected: true }).textContent,
    mode: address.get('mode'), selection: address.get('selected'),
    facet: inspector.querySelector('[role="tablist"]') === null ? 'default' : null,
    openRecords: [...inspector.querySelectorAll('[aria-label="Definition inspector"] h3')].map(heading => heading.textContent === 'Inspection' ? 'inspection@1.0.0' : null),
    panels: [...view.container.querySelectorAll('[data-pane="end-panel"] [data-panel-id]')].map(root => root.getAttribute('data-panel-id')),
    placement: view.container.querySelector('[data-pane="end-panel"]')!.getAttribute('data-overlay') === 'true' ? 'overlay' : 'docked',
  }).toEqual({ current: '/forms', heading: 'Inspector', mode: null, selection: 'inspection@1.0.0', facet: 'default', openRecords: ['inspection@1.0.0'], panels: ['inspector'], placement })
  expect(address.get('panels')).toBe('inspector')
  expect(view.container.querySelector('[data-panel-id="pilot"]')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Pilot' })).toBeNull()

  fireEvent.doubleClick(screen.getByText('Work order'))
  await waitFor(() => expect(view.container.querySelector('[data-panel-id="inspector"]')).toHaveTextContent('Work order'))
  expect(window.location.pathname).toBe('/forms')
  expect(new URLSearchParams(window.location.search).get('selected')).toBe('work-order@1.0.0')
  expect(new URLSearchParams(window.location.search).get('panels')).toBe('inspector')

  fireEvent.click(screen.getByRole('button', { name: phone ? 'Back to Forms' : /Close inspector/i }))
  expect(view.container.querySelector('[data-panel-id="inspector"]')).toBeNull()
  expect(view.container.querySelector('[data-pane="end-panel"]')).toBeNull()
  expect(screen.getByRole('button', { name: 'End panel', pressed: false })).toBeInTheDocument()
  expect(new URLSearchParams(window.location.search).has('panels')).toBe(false)
  fireEvent.click(screen.getByRole('button', { name: 'End panel' }))
  expect(new URLSearchParams(window.location.search).get('panels')).toBe('inspector')
  fireEvent.click(screen.getByRole('button', { name: 'End panel', pressed: true }))
  expect(new URLSearchParams(window.location.search).has('panels')).toBe(false)
  // Rev7 routes no panel shortcuts (a platform gap filed on T-1306), so the panel reopens from the Banner's End panel switch, as in the Blazor lane.
  fireEvent.click(screen.getByRole('button', { name: 'End panel', pressed: false }))
  expect(view.container.querySelector('[data-panel-id="inspector"]')).toHaveTextContent('Work order')
  expect(new URLSearchParams(window.location.search).get('panels')).toBe('inspector')
  if (multipleWorkspaces) {
    expect(new URLSearchParams(window.location.search).get('source')).toBe('shared link')
    expect(window.location.hash).toBe('#details')
    const copiedAddress = window.location.href
    view.unmount()
    const restored = render(<App />)
    await waitFor(() => expect(restored.container.querySelector('[data-panel-id="inspector"]')).toHaveTextContent('Work order'))
    expect(screen.getByRole('link', { name: 'Forms' })).toHaveAttribute('aria-current', 'page')
    expect(window.location.href).toBe(copiedAddress)
    fireEvent.click(screen.getByRole('link', { name: 'Holders' }))
    expect(restored.container.querySelector('[data-pane="banner"] nav[aria-label="You are here"]')).toHaveTextContent(/^Holders$/)
    expect(new URLSearchParams(window.location.search).has('selected')).toBe(false)
    fireEvent.click(screen.getByRole('link', { name: 'Forms' }))
    expect(screen.getByRole('link', { name: 'Forms' })).toHaveAttribute('aria-current', 'page')
    expect(restored.container.querySelector('[data-pane="banner"] nav[aria-label="You are here"]')).toHaveTextContent(/^Forms$/)
  }
}, 120_000)

it.each([
  ['', 'inspection@1.0.0'],
  [' \t\r\n ', 'inspection@1.0.0'],
  ['Inspection', 'Inspection'],
  ['  Inspection  ', 'Inspection'],
])('shows a stable Inspector identity for title %j on activation and restore', async (title, expectedIdentity) => {
  vi.stubEnv('VITE_FORMS_FIXTURE', '1')
  vi.stubEnv('VITE_AUTHORIZATION_FIXTURE', '1')
  vi.stubEnv('VITE_AUTHORIZATION_API_ORIGIN', 'http://localhost:7308')
  window.matchMedia = query => ({ ...media(query), matches: !query.includes('max-width') })
  window.history.replaceState({}, '', '/forms?source=shared%20link#details')
  const plan = {
    definitionHash: 'forms-hash', definitionId: 'platform.list.forms', definitionVersion: '1.0.0',
    packKey: 'harborline.platform', packVersion: '1.0.0', definitionKind: 'ViewDefinition',
    bindings: { viewKind: 'layout.table', parameters: { fields: [{ id: 'formId', label: 'Key' }, { id: 'title', label: 'Title' }] } },
  }
  const entry = { id: 'inspection', version: '1.0.0', status: 'Active', title: { defaultLocale: 'en', values: { en: title } }, body: { cascadeLayer: 'Pack', privateNote: 'Private body is not an identity' } }
  vi.stubGlobal('fetch', vi.fn(async (url: string | URL | Request) => {
    const path = String(url)
    if (path.endsWith('/api/local-node/navigation/workspaces')) return Response.json(workshop)
    if (path.includes('/ViewDefinition/')) return Response.json({ renderPlan: plan })
    if (path.includes('/catalogue/definitions?kind=FormDefinition')) return Response.json({ entries: [entry], kindsUnavailable: [] })
    return Response.json([])
  }))
  const { App } = await import('../App')
  const view = render(<App />)
  await waitFor(() => expect(view.container.querySelector('[data-row-id="inspection@1.0.0"]')).not.toBeNull())
  fireEvent.doubleClick(view.container.querySelector('[data-row-id="inspection@1.0.0"]')!)
  const assertIdentity = (container: HTMLElement) => {
    const inspector = container.querySelector('[data-panel-id="inspector"]')!
    expect(inspector.querySelector('[aria-label="Definition inspector"] h3')?.textContent).toBe(expectedIdentity)
    expect([...inspector.querySelectorAll('p')].map(paragraph => paragraph.textContent)).toContain(`${expectedIdentity} · follows selection`)
    const address = new URLSearchParams(window.location.search)
    expect(address.get('selected')).toBe('inspection@1.0.0')
    expect(address.get('panels')).toBe('inspector')
    expect(address.get('source')).toBe('shared link')
    expect(window.location.hash).toBe('#details')
  }
  await waitFor(() => assertIdentity(view.container))
  const copiedAddress = window.location.href
  view.unmount()
  const restored = render(<App />)
  await waitFor(() => assertIdentity(restored.container))
  expect(window.location.href).toBe(copiedAddress)
})

it.each([['missing', 'Not found'], ['assets', 'Assets'], ['unavailable', 'Not found'], ['forms', 'Not found'], ['empty', 'Not found']])('clears a stale selected row when the addressed item %s cannot restore Workshop', async (item, page) => {
  vi.stubEnv('VITE_FORMS_FIXTURE', '1')
  vi.stubEnv('VITE_AUTHORIZATION_FIXTURE', '1')
  vi.stubEnv('VITE_AUTHORIZATION_API_ORIGIN', 'http://localhost:7308')
  window.history.replaceState({}, '', `/${item}?selected=inspection%401.0.0&panels=pilot`)
  const declaration = structuredClone(accessFirst)
  if (item === 'forms') declaration.pack.seedWorkspaces = declaration.pack.seedWorkspaces.filter(workspace => workspace.id !== 'workshop')
  if (item === 'empty') { declaration.pack.seedWorkspaces = []; declaration.pack.panelSet = [] }
  vi.stubGlobal('fetch', vi.fn(async (url: string | URL | Request) => String(url).endsWith('/api/local-node/navigation/workspaces') ? Response.json(declaration) : Response.json([])))
  const { App } = await import('../App')
  const view = render(<App />)
  await waitFor(() => expect(view.container.querySelector('main h1')).toHaveTextContent(page))
  await waitFor(() => expect(new URLSearchParams(window.location.search).has('selected')).toBe(false))
  expect(window.location.pathname).toBe(`/${item}`)
  expect(new URLSearchParams(window.location.search).has('panels')).toBe(false)
  expect(view.container.querySelector('[data-pane="banner"] nav[aria-label="You are here"]')).toHaveTextContent(page)
  if (item === 'empty') expect(railLinks(view.container)).toEqual([['/', 'Home']])
})

it('renders the rev7 panes in order: Navigation, Banner, Main, then the End panel once a panel is opened', async () => {
  vi.stubEnv('VITE_FORMS_FIXTURE', '1')
  vi.stubEnv('VITE_AUTHORIZATION_FIXTURE', '1')
  vi.stubEnv('VITE_AUTHORIZATION_API_ORIGIN', 'http://localhost:7308')
  vi.stubGlobal('fetch', vi.fn(async (url: string | URL | Request) => String(url).endsWith('/navigation/workspaces') ? Response.json(fixture) : Response.json([])))
  const { App } = await import('../App')
  const view = render(<App />)
  const panes = () => [...view.container.querySelectorAll('[data-pane]')].map(pane => pane.getAttribute('data-pane'))
  await waitFor(() => expect(view.container.textContent).toContain('Holders'))
  const toggle = screen.getByRole('button', { name: 'End panel', pressed: false })
  expect(view.container.querySelector('[data-revision="7"]')).toHaveAttribute('data-shell-id', 'harborline-app')
  expect(panes()).toEqual(['navigation', 'banner', 'main'])
  await act(async () => toggle.click())
  expect(panes()).toEqual(['navigation', 'banner', 'main', 'end-panel'])
  expect(within(view.container.querySelector<HTMLElement>('[data-pane="end-panel"]')!).getByRole('region', { name: 'Access details' })).toBeInTheDocument()
})

// T-1311 parity with apps/blazor/Shell.razor (ShellPaneTests): one declared workspace and an optional panel set.
const declare = (itemIds: readonly string[], panelSet: readonly Record<string, unknown>[] = []) => {
  vi.stubEnv('VITE_FORMS_FIXTURE', '1')
  vi.stubEnv('VITE_AUTHORIZATION_FIXTURE', '1')
  vi.stubEnv('VITE_AUTHORIZATION_API_ORIGIN', 'http://localhost:7308')
  const pack = { ...fixture.pack, panelSet, seedWorkspaces: [{ ...fixture.pack.seedWorkspaces[0], id: 'workshop', labelKey: 'workshop.workspace',
    groups: [{ ...fixture.pack.seedWorkspaces[0].groups[0], id: 'definitions', labelKey: 'workshop.definitions', itemIds }] }] }
  vi.stubGlobal('fetch', vi.fn(async (url: string | URL | Request) => String(url).endsWith('/navigation/workspaces') ? Response.json({ ...fixture, pack }) : Response.json([])))
}
const notesPanel = { id: 'notes', labelKey: null, binding: 'panels.notes.toggle', shortcut: '', defaultWidth: 400, minimumHeight: 300, defaultOpen: true }
const setWidth = (width: number) => Object.defineProperty(window, 'innerWidth', { configurable: true, value: width })

it.each([[480, true], [1179, true], [1180, false], [1280, false]] as const)('overlays the End panel below 1180px (%ipx overlays: %s) and follows a resize', async (width, overlay) => {
  declare(['forms'], [notesPanel])
  setWidth(width)
  const { App } = await import('../App')
  const view = render(<App />)
  const overlaid = () => view.container.querySelector('[data-pane="end-panel"]')!.getAttribute('data-overlay') === 'true'
  await waitFor(() => expect(view.container.querySelector('[data-pane="end-panel"]')).not.toBeNull())
  expect(overlaid()).toBe(overlay)
  setWidth(overlay ? 1180 : 1179)
  act(() => { window.dispatchEvent(new Event('resize')) })
  expect(overlaid()).toBe(!overlay)
})

it('labels a panel without a label key panels.<id> and puts its body directly in the panel', async () => {
  declare(['forms'], [notesPanel])
  const { App } = await import('../App')
  const view = render(<App />)
  await waitFor(() => expect(view.container.querySelector('[data-panel-id="notes"]')).not.toBeNull())
  const notes = view.container.querySelector<HTMLElement>('[data-panel-id="notes"]')!
  expect(view.container.querySelectorAll('[data-panel-id="notes"]')).toHaveLength(1)
  expect(notes.parentElement).toHaveAttribute('role', 'tabpanel')
  expect([...notes.children].map(child => child.tagName)).toEqual(['SECTION'])
  expect(screen.getByRole('tab', { selected: true })).toHaveTextContent('panels.notes')
  expect(notes.children[0].className).toBe('happ-pilot')
  expect(notes.children[0].innerHTML).toBe('<p>panels.notes: This application surface is not available in this version.</p>')
})

it('refuses a declaration with a duplicate navigation identity in the Retry navigation alert and keeps the built-in shell', async () => {
  declare(['forms', 'forms'], [notesPanel])
  const { App } = await import('../App')
  const view = render(<App />)
  await waitFor(() => expect(view.container.querySelector('section[role="alert"] p')).toHaveTextContent('Application navigation was refused: duplicate-nav-identity.'))
  expect(view.container.querySelector('section[role="alert"] button')).toHaveTextContent('Retry navigation')
  expect([...view.container.querySelectorAll('[data-pane]')].map(pane => pane.getAttribute('data-pane'))).toEqual(['navigation', 'banner', 'main'])
  // The refused declaration's default-open panel never opens, and its destinations stay off the rail.
  expect(panelToggles(view.container).at(-1)).toEqual(['End panel', 'false'])
  expect(railLinks(view.container).map(([href]) => href)).not.toContain('/forms')
  fireEvent.click(screen.getByRole('button', { name: 'End panel' }))
  expect(window.location.search).toMatch(/[?&]panels=pilot(&|$)/)
})

// P7: activating a definition opens the Inspector as the current tab, even while another open panel is the current one. The second
// panel is the built-in Pilot declaration, added to the Workshop fixture.
it('makes the Inspector the current tab when a definition is activated', async () => {
  vi.stubEnv('VITE_FORMS_FIXTURE', '1')
  vi.stubEnv('VITE_AUTHORIZATION_FIXTURE', '1')
  vi.stubEnv('VITE_AUTHORIZATION_API_ORIGIN', 'http://localhost:7308')
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1400 })
  window.history.replaceState({}, '', '/forms?panels=inspector,pilot')
  const pilot = { id: 'pilot', labelKey: 'Pilot', binding: 'panels.pilot.toggle', shortcut: 'mod+shift+p', defaultWidth: 400, minimumHeight: 300, defaultOpen: false }
  const declaration = { ...workshop, pack: { ...workshop.pack, panelSet: [...workshop.pack.panelSet, pilot] } }
  const plan = {
    definitionHash: 'forms-hash', definitionId: 'platform.list.forms', definitionVersion: '1.0.0',
    packKey: 'harborline.platform', packVersion: '1.0.0', definitionKind: 'ViewDefinition',
    bindings: { viewKind: 'layout.table', parameters: { fields: [{ id: 'formId', label: 'Key' }, { id: 'title', label: 'Title' }] } },
  }
  const entries = [{ id: 'inspection', version: '1.0.0', status: 'Published', title: { defaultLocale: 'en', values: { en: 'Inspection' } }, body: { cascadeLayer: 'Pack' } }]
  vi.stubGlobal('fetch', vi.fn(async (url: string | URL | Request) => {
    const path = String(url)
    if (path.endsWith('/api/local-node/navigation/workspaces')) return Response.json(declaration)
    if (path.includes('/ViewDefinition/')) return Response.json({ renderPlan: plan })
    if (path.includes('/catalogue/definitions?kind=FormDefinition')) return Response.json({ entries, kindsUnavailable: [] })
    return Response.json([])
  }))
  const { App } = await import('../App')
  const view = render(<App />)
  const current = () => within(view.container.querySelector<HTMLElement>('[data-pane="end-panel"]')!).getByRole('tab', { selected: true }).textContent
  await waitFor(() => expect(current()).toBe('Pilot'))
  fireEvent.doubleClick(await screen.findByText('Inspection'))
  await waitFor(() => expect(view.container.querySelector('[data-panel-id="inspector"]')).toHaveTextContent('Inspection'))
  expect(current()).toBe('Inspector')
})
