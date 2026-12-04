import { BlockRegistry, PageScopeContext, bannerPage, campusTaskPage, campusTasksPage, emptyPanePage, endPanelPage, endSidebarPage, forChrome, navigationPage, notFoundPage, settingsNavigationPage, settingsPage, settingsProfilePage, type PageScope } from './blocks/BlockRegistry'
import { SETTINGS, SettingsContext, settingsSection, type SettingsModel } from './blocks/Settings'
import { BannerPanesContext, PanelBackContext, PanelTabsContext, type BannerPane, type PanelTabs } from './blocks/NavBar'
import { BannerTitleContext, type BannerTitleModel, type BannerTrailStep } from './blocks/BannerTitle'
import { NavRailContext, destinationHref, initials, type NavRailModel } from './blocks/NavRail'
import { parseRoute, routePath, type Route } from './navigation/route'
import { account as installedAccount, currentOf, installAccount, switchOrganization } from './blocks/blockData'
import { AccessHoldersPage } from './admin/authorization/AccessHoldersPage'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { readPackNavigation } from './navigation/packNavigation'
import { RoleVocabulary, type HeldRoleSet } from '@harborline-software/contracts/authorization'
import { AppShellRev7, REV7_PANE_RESIZE, mapPackNavigationDeclaration, resolveRev7ShellGeometry, validateNav, type PackNavigationDeclaration, type PackPanelDeclaration, type ShellNavigationState, type Rev7ResizablePane, type ViewRuntimeRow } from '@harborline-software/ui-react'
import { AuthorizationAdminPage } from './admin/authorization/AuthorizationAdminPage'
import { AuthorizationAdminClientProvider } from './admin/authorization/AuthorizationAdminClientContext'
import { createAuthorizationAdminClient, type AuthorizationAdminClient } from './admin/authorization/client'
import { ConfigurationActivationPage } from './admin/configuration/ConfigurationActivationPage'
import { createHttpConfigurationActivationClient } from './admin/configuration/client/httpClient'
import { ConfigurationProposalPage } from './admin/configuration/ConfigurationProposalPage'
import { createHttpConfigurationProposalClient } from './admin/configuration/client/proposalClient'
import { SeededListPage } from './workshop/SeededListPage'
import { ViewAuthoringPage } from './workshop/ViewAuthoringPage'

// Composed from the platform's hlp.ui.app-shell rev7 frame (AppShellRev7) rather than hand-written
// chrome, and kept deliberately identical to apps/blazor/Shell.razor: same panes in the same order
// (Navigation, Banner, Main, End panel), the same nav.rail block in the Navigation pane, same item ids, same labels,
// same identity-based paths (navigation/route.ts: navigation pushes, Back and Forward restore, the panels and
// selection stay in the query), same body response to selection, same pane switches in the Banner and the
// same panel regions in the End panel. These two files are one
// application in two lanes; when they disagree, one of them is wrong.
let authorizationAdminClient: AuthorizationAdminClient | null = null
let authorizationAdminConfigError: Error | null = null
try {
  authorizationAdminClient = createAuthorizationAdminClient()
} catch (error) {
  authorizationAdminConfigError = error instanceof Error ? error : new Error(String(error))
}

// T-657. The configuration activation routes are served by the same local node origin as the
// authorization admin ones, so this surface reuses it rather than adding a second configured origin.
// The api projects CONFIGURATION_ITEM_ID only to a caller its routes would admit, so an unconfigured
// origin never reaches this client: without a declaration there is no entry to activate.
const configurationActivationClient = createHttpConfigurationActivationClient({
  baseUrl: import.meta.env.DEV ? '' : import.meta.env.VITE_AUTHORIZATION_API_ORIGIN ?? '',
})

// T-668. The proposed-change routes are served by the same local node origin, for the same reason.
const configurationProposalClient = createHttpConfigurationProposalClient({
  baseUrl: import.meta.env.DEV ? '' : import.meta.env.VITE_AUTHORIZATION_API_ORIGIN ?? '',
})

/** The api's navigation item id for the governed configuration activation surface. */
const CONFIGURATION_ITEM_ID = 'configuration.activation'

/** The api's navigation item id for the governed proposed-change surface (T-668). */
const PROPOSAL_ITEM_ID = 'configuration.proposal'

const EMPTY_ROLE_VOCABULARY = RoleVocabulary.fromApi([])
const EMPTY_HELD_ROLES: HeldRoleSet = { roles: [] }

const NAV_ITEMS = [
  { id: 'assets', label: 'Assets' },
  { id: 'run-report', label: 'Run report' },
  // Ticket 205 will gate this item from live scoped held roles. No existing admin item has
  // a server/session role snapshot yet, so the API route fence remains authoritative.
  { id: 'admin-authorization', label: 'Settings' },
]
const NAVIGATION: PackNavigationDeclaration = {
  seedWorkspaces: [
  {
    id: 'portfolio',
    labelKey: 'Portfolio',
    groups: [
      {
        id: 'portfolio-group',
        labelKey: 'Portfolio',
        itemIds: NAV_ITEMS.map(item => item.id),
      },
    ],
  },
  ],
  panelSet: [{ id: 'pilot', labelKey: 'Pilot', binding: 'panels.pilot.toggle', shortcut: 'mod+shift+p', defaultWidth: 400, minimumHeight: 300, defaultOpen: false }],
}
const workshopLabels: Record<string, string> = {
  'panels.inspector': 'Inspector', 'panels.inspector.footerClaim': 'Follows selection',
  'workshop.workspace': 'Workshop', 'workshop.definitions': 'Definitions', 'workshop.asset-types': 'Record types',
  'workshop.forms': 'Forms', 'workshop.workflows': 'Workflows', 'workshop.standards': 'Standards',
  'workshop.defaults': 'Defaults', 'workshop.terminology': 'Terminology', 'workshop.documents': 'Documents',
  'workshop.taxonomies': 'Taxonomies', 'workshop.reports': 'Reports', 'workshop.data-exchanges': 'Data exchanges',
  'workshop.standing-rules': 'Standing rules', 'workshop.schedules': 'Schedules', 'workshop.views': 'Views',
}
const accessLabels: Record<string, string> = { 'access.workspace': 'Access', 'access.holders': 'Holders', 'access.details': 'Access details', 'access.details.footer': 'Access details' }
const configurationLabels: Record<string, string> = { 'configuration.workspace': 'Configuration', 'configuration.activation': 'Activation', 'configuration.proposal': 'Proposed change' }
const resolveLabel = (key: string) => ({ ...accessLabels, ...configurationLabels, ...workshopLabels })[key] ?? key
// T-585 item 1. This was a hand-written set of thirteen ids, and a hand-written set is how a
// fourteenth member stops reaching the shared shell without anyone noticing: an item the pack
// declared and this list did not fell through to the generic body below and rendered a placeholder,
// silently, with no name and no error. The Workshop membership is the pack's to declare, so it is
// read from the declaration; the seeded set stays as the no-declaration fallback only.
const WORKSHOP_WORKSPACE_ID = 'workshop'
const SEEDED_WORKSHOP_ITEM_IDS = ['asset-types', 'forms', 'workflows', 'standards', 'defaults', 'terminology', 'documents', 'taxonomies', 'reports', 'data-exchanges', 'standing-rules', 'schedules', 'views']
function workshopItemIds(navigation: PackNavigationDeclaration | null): ReadonlySet<string> {
  const declared = (navigation?.seedWorkspaces ?? [])
    .filter(workspace => workspace.id === WORKSHOP_WORKSPACE_ID)
    .flatMap(workspace => workspace.groups ?? [])
    .flatMap(group => group.itemIds)
  return new Set(navigation === null ? SEEDED_WORKSHOP_ITEM_IDS : declared)
}

function withCampusTasks(navigation: PackNavigationDeclaration): PackNavigationDeclaration {
  if (declaredItemIds(navigation).includes('tasks') || navigation.seedWorkspaces.length === 0) return navigation
  const campus = navigation.seedWorkspaces.find(workspace => workspace.id === 'campus')
  const group = { id: 'campus-tasks', labelKey: 'Campus', itemIds: ['tasks'] }
  return { ...navigation, seedWorkspaces: campus
    ? navigation.seedWorkspaces.map(workspace => workspace.id === 'campus' ? { ...workspace, groups: [...(workspace.groups ?? []), group] } : workspace)
    : [...navigation.seedWorkspaces, { id: 'campus', labelKey: 'Campus', groups: [group] }] }
}

const NAVIGATION_STATE: ShellNavigationState = {
  items: Object.fromEntries([...NAV_ITEMS, { id: 'tasks', label: 'Tasks' }].map(item => [item.id, item])),
}

const BODY: Record<string, { title: string; description: string }> = {
  'access.holders': { title: 'Holders', description: 'Inspect active access grants.' },
  [CONFIGURATION_ITEM_ID]: {
    title: 'Configuration activation',
    description: 'Inspect the effective configuration generation and the reported activation outcome.',
  },
  [PROPOSAL_ITEM_ID]: {
    title: 'Proposed change',
    description: 'Evolve the effective generation away from operational users, then save and release it.',
  },
  tasks: { title: 'Tasks', description: '' },
  home: { title: 'Home', description: '' },
  assets: {
    title: 'Assets',
    description: 'Browse and manage the physical assets your organization tracks.',
  },
  'run-report': {
    title: 'Run report',
    description: 'Generate a report across the assets your organization tracks.',
  },
  'admin-authorization': {
    title: 'Settings › System',
    description: 'Administer capability-role bindings and inspect the standing catalogue.',
  },
}

interface ChromeAddress {
  readonly route: Route
  readonly selectedRowId: string | null
  readonly openPanelIds: readonly string[]
  readonly hasPanelState: boolean
  readonly surface: 'health' | 'browse' | 'platform.editor.views' | null
  readonly proposalId: string
}

function readChromeAddress(): ChromeAddress {
  const parameters = new URLSearchParams(window.location.search)
  const surface = parameters.get('surface')
  return {
    // The page is the path, read from identity (navigation/route.ts); the panels and the selection stay in the query.
    route: parseRoute(window.location.pathname),
    // T-668. The entry addresses this install's one working proposed change, named by the entry's own
    // id; `?proposal=<id>` addresses any other. The api has no proposal-listing route, and inventing a
    // picker here would be the new surface this ticket is not.
    proposalId: parameters.get('proposal') || PROPOSAL_ITEM_ID,
    selectedRowId: parameters.get('selected'),
    openPanelIds: parameters.get('panels')?.split(',').filter(Boolean) ?? [],
    hasPanelState: parameters.has('panels'),
    surface: surface === 'health' || surface === 'browse' || surface === 'platform.editor.views' ? surface : null,
  }
}

// The rev7 shell throws on a declaration it cannot draw (a duplicate id, say); the code becomes the navigation alert.
function refuseNavigation(declaration: PackNavigationDeclaration): string | null {
  try {
    validateNav(mapPackNavigationDeclaration(withCampusTasks(declaration), { resolveLabel, state: NAVIGATION_STATE, roleVocabulary: EMPTY_ROLE_VOCABULARY, heldRoles: EMPTY_HELD_ROLES }).workspaces)
    return null
  } catch (error) {
    return error instanceof Error ? error.message : String(error)
  }
}

function declaredItemIds(navigation: PackNavigationDeclaration): readonly string[] {
  return navigation.seedWorkspaces.flatMap(workspace => (workspace.groups ?? []).flatMap(group => group.itemIds))
}

function displayTitle(row: ViewRuntimeRow): string {
  return String(row.title ?? '').trim() || row.id
}

const panelLabel = (panel: PackPanelDeclaration) => resolveLabel(panel.labelKey ?? `panels.${panel.id}`)
// The pane sizes and the rail fold, kept per browser (the prototype keeps them in its PREF). Shell.razor uses the same key and shape.
const LAYOUT_KEY = 'happ.shell.layout'
interface ShellLayout { readonly sizes: Partial<Record<Rev7ResizablePane, number>>; readonly railLabels: boolean; readonly railShown: boolean }
function readLayout(): ShellLayout {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(LAYOUT_KEY) ?? '{}')
    const value = (stored ?? {}) as { sizes?: Record<string, unknown>; railLabels?: unknown; railShown?: unknown }
    const sizes = Object.fromEntries(Object.entries(value.sizes ?? {}).filter(([pane, size]) => pane in REV7_PANE_RESIZE && typeof size === 'number' && size > 0))
    return { sizes, railLabels: value.railLabels !== false, railShown: value.railShown !== false }
  } catch {
    return { sizes: {}, railLabels: true, railShown: true }
  }
}

const readPanelOverlay = () => !resolveRev7ShellGeometry({ hostWidth: window.innerWidth, panelOpen: true }).panelDocked
// The frame's form class: a phone is 640px wide or narrower (the prototype's isPhone). Shell.razor reads the same from viewport.js.
const readPhone = () => resolveRev7ShellGeometry({ hostWidth: window.innerWidth }).isPhone

function settingsFromHistory(): string | null {
  const state: unknown = window.history.state
  return window.location.pathname.startsWith('/settings') && typeof state === 'object' && state !== null && typeof (state as { settingsFrom?: unknown }).settingsFrom === 'string' ? (state as { settingsFrom: string }).settingsFrom : null
}

/** Whether the authorization admin client is configured; unconfigured, the app draws only the configuration error (main.tsx then reads no page). */
export const authorizationAdminConfigured = authorizationAdminClient !== null

export function App() {
  if (authorizationAdminClient === null) {
    return (
      <main className="happ-page" role="alert">
        <h1>Authorization admin is not configured</h1>
        <p>{authorizationAdminConfigError?.message ?? 'The authorization admin client failed to initialize.'}</p>
      </main>
    )
  }
  return <ConfiguredApp authorizationClient={authorizationAdminClient} />
}

function ConfiguredApp({ authorizationClient }: { readonly authorizationClient: AuthorizationAdminClient }) {
  const [initialAddress] = useState(readChromeAddress)
  const [route, setRoute] = useState(initialAddress.route)
  const [navigationSettled, setNavigationSettled] = useState(false)
  const [openPanelIds, setOpenPanelIds] = useState<readonly string[]>(initialAddress.openPanelIds)
  const [selectedRowId, setSelectedRowId] = useState<string | null>(initialAddress.selectedRowId)
  const [selectedDefinition, setSelectedDefinition] = useState<ViewRuntimeRow | null>(null)
  const [packNavigation, setPackNavigation] = useState<PackNavigationDeclaration | null>(null)
  const [navigationError, setNavigationError] = useState<string | null>(null)
  const [navigationRefusal, setNavigationRefusal] = useState<string | null>(null)
  const [navigationAttempt, setNavigationAttempt] = useState(0)
  const [roleVocabulary, setRoleVocabulary] = useState(EMPTY_ROLE_VOCABULARY)
  // The account as the API last served it; the current organization is the one it names.
  const [account, setAccount] = useState(installedAccount)
  const organizationId = currentOf(account)
  // Why the last organization switch failed; the organization stays the current one.
  const [organizationAlert, setOrganizationAlert] = useState<string | null>(null)
  // Only the latest switch's answer or failure applies; a late answer to an earlier switch is dropped. A later switch aborts the
  // earlier one's request, and so does the app going away, as Shell.razor cancels on disposal.
  const organizationSwitch = useRef(0)
  const organizationAbort = useRef<AbortController | null>(null)
  useEffect(() => () => organizationAbort.current?.abort(), [])
  const [initialLayout] = useState(readLayout)
  const [paneSizes, setPaneSizes] = useState(initialLayout.sizes)
  const [railLabels, setRailLabels] = useState(initialLayout.railLabels)
  // The rail switch hides the rail entirely (the prototype's rail-toggle); the handle's drag fold keeps the compact rail.
  const [railShown, setRailShown] = useState(initialLayout.railShown)
  const [currentPanelId, setCurrentPanelId] = useState<string | null>(null)
  const [endSidebarOpen, setEndSidebarOpen] = useState(false)
  const [bottomPanelOpen, setBottomPanelOpen] = useState(false)
  const [endPanelEmpty, setEndPanelEmpty] = useState(false)
  const [endPanelOverlay, setEndPanelOverlay] = useState(readPanelOverlay)
  const [phone, setPhone] = useState(readPhone)
  const tasksRecords = campusTasksPage.records
  // Whether the route names something: a declared or built-in destination, a Campus task, or a place some task sits in.
  // A declared item is known only once the declaration settles (with none, the built-in items): a gated page such as
  // admin-authorization exists only when it is offered. assets, run-report and tasks are always offered.
  const knownIds = new Set([...(navigationSettled ? declaredItemIds(withCampusTasks(packNavigation ?? NAVIGATION)) : []), 'assets', 'run-report', 'tasks'])
  const adminOffered = knownIds.has('admin-authorization')
  // Settings is its own address, /settings/<section>, never a rail destination; /settings opens its first section.
  const inSettings = (route.page === 'list' || route.page === 'record') && route.dest === 'settings'
  // A phone has no side list: /settings is the list of sections itself (the prototype's setPhone settingsPage).
  const settingsList = inSettings && phone && route.page === 'list'
  const section = inSettings && !settingsList ? settingsSection(route.page === 'record' ? route.record : 'profile') : undefined
  const exists = route.page === 'home' || (inSettings ? settingsList || (!!section && !section.href) : route.page === 'list' && knownIds.has(route.dest))
    || (route.page === 'record' && route.dest === 'tasks' && tasksRecords.some(record => record.id === route.record))
    || (route.page === 'place' && route.dest === 'tasks' && tasksRecords.some(record => route.path.every((key, index) => record[route.tree][index] === key)))
  // A pack-declared destination is unknown until the pack's navigation arrives, so only a settled miss is not found.
  const missing = !exists && (navigationSettled || route.page !== 'list')
  // Until the declaration arrives nothing mounts for a destination it may not offer, so a gated page never sends
  // its reads for a caller the declaration does not offer it to.
  const pending = !exists && !missing && route.page === 'list'
  const activeItemId = route.page === 'home' ? 'home' : pending ? 'pending' : route.page !== 'not-found' && !missing ? route.dest : 'not-found'
  const body = BODY[activeItemId] ?? { title: resolveLabel(`workshop.${activeItemId}`), description: 'Definitions supplied by the active platform pack.' }
  const { workspaces, panels } = useMemo(() => mapPackNavigationDeclaration(withCampusTasks(packNavigation ?? NAVIGATION), { resolveLabel, state: NAVIGATION_STATE, roleVocabulary, heldRoles: EMPTY_HELD_ROLES }), [packNavigation, roleVocabulary])
  // The rail lists the current organization's destinations as one flat list: every item of every workspace it holds.
  const railWorkspaceIds = account.organizations.find(org => org.id === organizationId)?.workspaces
  const destinations = workspaces.filter(workspace => !railWorkspaceIds || railWorkspaceIds.includes(workspace.id))
    .flatMap(workspace => workspace.groups.flatMap(group => group.items.map(item => ({ id: item.id, label: item.label }))))
    // Settings opens from the account menu, never from the rail (the prototype's meMenu); its admin page stays an address.
    .filter(destination => destination.id !== 'admin-authorization')
  const openPanels = openPanelIds.map(id => panels.find(panel => panel.id === id)).filter((panel): panel is PackPanelDeclaration => panel !== undefined)

  useEffect(() => {
    if (authorizationAdminClient === null) return
    const abort = new AbortController()
    setNavigationError(null)
    void readPackNavigation(abort.signal).then(declaration => {
      if (abort.signal.aborted) return
      // A refused declaration is set aside here, so its panels and items never reach the address.
      const refusal = declaration ? refuseNavigation(declaration) : null
      setNavigationRefusal(refusal)
      setPackNavigation(refusal ? null : declaration)
      const navigation = withCampusTasks((refusal ? null : declaration) ?? NAVIGATION)
      const panelIds = new Set(navigation.panelSet?.map(panel => panel.id) ?? [])
      setOpenPanelIds(current => initialAddress.hasPanelState
        ? current.filter(id => panelIds.has(id))
        : navigation.panelSet?.filter(panel => panel.defaultOpen).map(panel => panel.id) ?? [])
      setNavigationSettled(true)
    }).catch((error: unknown) => {
      if (abort.signal.aborted) return
      setNavigationError(error instanceof Error ? error.message : 'Unable to load application navigation.')
      setNavigationSettled(true)
    })
    return () => abort.abort()
  }, [navigationAttempt])

  useEffect(() => {
    // A pending page keeps the address's selection: the declaration that names the Workshop item has not arrived yet.
    if (activeItemId !== 'pending' && !workshopItemIds(packNavigation).has(activeItemId)) {
      setSelectedRowId(null)
      setSelectedDefinition(null)
    }
  }, [activeItemId, packNavigation])

  useEffect(() => {
    // In-page state replaces the current entry; the path is the page's, and navigation (go) pushes it.
    const parameters = new URLSearchParams(window.location.search)
    parameters.delete('item')
    if (selectedRowId) parameters.set('selected', selectedRowId); else parameters.delete('selected')
    if (openPanelIds.length) parameters.set('panels', openPanelIds.join(',')); else parameters.delete('panels')
    const query = parameters.toString()
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`)
  }, [route, openPanelIds, selectedRowId])

  useEffect(() => {
    const abort = new AbortController()
    if (authorizationAdminClient !== null) {
      void authorizationAdminClient.listRoleVocabulary(abort.signal)
        .then(definitions => setRoleVocabulary(RoleVocabulary.fromApi(definitions)))
        .catch(() => setRoleVocabulary(EMPTY_ROLE_VOCABULARY))
    }
    return () => abort.abort()
  }, [])

  const openInspector = useCallback(() => {
    if (!(packNavigation ?? NAVIGATION).panelSet?.some(panel => panel.id === 'inspector')) return
    setOpenPanelIds(current => current.includes('inspector') ? current : [...current, 'inspector'])
    setCurrentPanelId('inspector')
  }, [packNavigation])
  const inspectDefinition = useCallback((row: ViewRuntimeRow) => {
    setSelectedDefinition(row)
    setSelectedRowId(row.id)
    openInspector()
  }, [openInspector])
  useEffect(() => {
    try { window.localStorage.setItem(LAYOUT_KEY, JSON.stringify({ sizes: paneSizes, railLabels, railShown })) } catch { /* storage refused: the layout lasts for this page only */ }
  }, [paneSizes, railLabels, railShown])
  const resizePane = useCallback((pane: Rev7ResizablePane, size: number) => setPaneSizes(current => ({ ...current, [pane]: size })), [])
  // The End panel switch shows the open panels; opening it opens the pack's default panels, or its first panel, or with no
  // declared panel its empty zone.
  const endPanelOpen = openPanels.length > 0 || endPanelEmpty
  const toggleEndPanel = () => {
    if (endPanelOpen) { setOpenPanelIds([]); setEndPanelEmpty(false); return }
    const declared = (packNavigation ?? NAVIGATION).panelSet ?? []
    const defaults = declared.filter(panel => panel.defaultOpen)
    setOpenPanelIds((defaults.length > 0 ? defaults : declared.slice(0, 1)).map(panel => panel.id))
    setEndPanelEmpty(declared.length === 0)
  }
  const panes = {
    open: { 'end-sidebar': endSidebarOpen, 'bottom-panel': bottomPanelOpen, 'end-panel': endPanelOpen }, phone,
    onToggle: (pane: BannerPane) => pane === 'end-sidebar' ? setEndSidebarOpen(!endSidebarOpen) : pane === 'bottom-panel' ? setBottomPanelOpen(!bottomPanelOpen) : toggleEndPanel(),
  }

  // The prototype's shortcuts for the pane switches: Ctrl+Shift+B, Ctrl+J and Ctrl+Alt+B.
  const togglePane = useRef(panes.onToggle)
  togglePane.current = panes.onToggle
  // Ctrl+, opens Settings, Ctrl+/ its Help and keyboard shortcuts, and Escape closes it (the prototype's Mod+Comma, its shortcut list's
  // Ctrl / and set-close); the pane switches sleep while it is open.
  const settingsKeys = useRef({ open: (_section: string) => {}, close: () => {}, open_: false })
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && settingsKeys.current.open_ && !event.defaultPrevented) { settingsKeys.current.close(); return }
      if (!(event.ctrlKey || event.metaKey)) return
      const section = event.shiftKey || event.altKey ? null : event.key === ',' ? 'profile' : event.key === '/' ? 'shortcuts' : null
      if (section) { event.preventDefault(); settingsKeys.current.open(section); return }
      if (settingsKeys.current.open_) return
      const key = event.key.toLowerCase()
      const pane: BannerPane | null = key === 'j' && !event.shiftKey && !event.altKey ? 'bottom-panel'
        : key === 'b' && event.shiftKey && !event.altKey ? 'end-sidebar' : key === 'b' && event.altKey && !event.shiftKey ? 'end-panel' : null
      if (!pane) return
      event.preventDefault()
      togglePane.current(pane)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // The End panel's tab strip (panel.tabs): the open panels as tabs, the current one drawn below it.
  const currentPanel = openPanels.find(panel => panel.id === currentPanelId) ?? openPanels[openPanels.length - 1]
  const panelIcon = (id: string) => id === 'pilot' ? 'spark' : id === 'inspector' ? 'info' : 'list'
  const panelContent = <> {!currentPanel ? <BlockRegistry page={emptyPanePage} /> : [currentPanel].map(panel => (
          <section key={panel.id} data-panel-id={panel.id} aria-label={panelLabel(panel)}>
            {panel.id === 'inspector' ? <p>{selectedDefinition ? `${displayTitle(selectedDefinition)} · follows selection` : 'No selection · follows selection'}</p> : null}
            {panel.id === 'inspector'
              ? <section aria-label="Definition inspector">{selectedDefinition
                ? <><h3>{displayTitle(selectedDefinition)}</h3><pre>{JSON.stringify(selectedDefinition, null, 2)}</pre></>
                : <p>Select a Workshop definition to inspect it.</p>}</section>
              : <section className="happ-pilot"><p>{panel.id === 'pilot' ? `Pilot sees what you see — Portfolio · ${body.title}.` : `${panelLabel(panel)}: This application surface is not available in this version.`}</p></section>}
          </section>
        ))} </>
  const panelTabs: PanelTabs = {
    content: panelContent,
    tabs: openPanels.map(panel => ({ id: panel.id, label: panelLabel(panel), icon: panelIcon(panel.id) })),
    current: currentPanel?.id ?? null,
    addable: panels.filter(panel => !openPanelIds.includes(panel.id)).map(panel => ({ id: panel.id, label: panelLabel(panel), icon: panelIcon(panel.id) })),
    onSelect: setCurrentPanelId,
    onAdd: id => { setOpenPanelIds(current => [...current, id]); setCurrentPanelId(id); setEndPanelEmpty(false) },
    onClose: id => setOpenPanelIds(current => current.filter(open => open !== id)),
    onClosePanel: () => { setOpenPanelIds([]); setEndPanelEmpty(false) },
  }

  useEffect(() => {
    const update = () => { setEndPanelOverlay(readPanelOverlay()); setPhone(readPhone()) }
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])

  // Navigation pushes a history entry; Back and Forward read the page back from the path and the panels and selection from the query.
  // The Settings entry's state carries the page Settings opened from, on a reload as on Back and Forward.
  const settingsFrom = useRef<string | null>(settingsFromHistory())
  const go = useCallback((href: string) => {
    // Opening Settings remembers the page it opened from; closing goes back there (the prototype's setFrom and closeSettings).
    // The Settings entry carries that page, so Back to Settings still closes there; a direct visit closes to /.
    const here = window.location.pathname
    settingsFrom.current = !href.startsWith('/settings') ? null : here.startsWith('/settings') ? settingsFrom.current : here
    const parameters = new URLSearchParams(window.location.search)
    parameters.delete('selected')
    const query = parameters.toString()
    window.history.pushState(settingsFrom.current ? { settingsFrom: settingsFrom.current } : null, '', `${href}${query ? `?${query}` : ''}`)
    setRoute(parseRoute(href))
    setSelectedRowId(null)
    setSelectedDefinition(null)
  }, [])
  const navigate = useCallback((id: string) => go(destinationHref(id)), [go])
  const closeSettings = useCallback(() => go(settingsFrom.current ?? '/'), [go])
  useEffect(() => {
    const restore = () => {
      const parameters = new URLSearchParams(window.location.search)
      settingsFrom.current = settingsFromHistory()
      setRoute(parseRoute(window.location.pathname))
      setSelectedRowId(parameters.get('selected'))
      setOpenPanelIds(parameters.get('panels')?.split(',').filter(Boolean) ?? [])
      setSelectedDefinition(null)
    }
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [])

  // The Banner's trail and the page's scope, from the route: a record or a place names its list, then itself.
  const destinationLabel = (id: string) => destinations.find(destination => destination.id === id)?.label ?? BODY[id]?.title ?? resolveLabel(`workshop.${id}`)
  const listStep: BannerTrailStep | null = route.page === 'record' || route.page === 'place' ? { label: destinationLabel(route.dest), href: routePath({ page: 'list', dest: route.dest }) } : null
  const trail: readonly BannerTrailStep[] = activeItemId === 'not-found' ? [{ label: 'Not found' }]
    : pending && route.page === 'list' ? [{ label: destinationLabel(route.dest) }]
    : settingsList ? [{ label: SETTINGS.label }]
    : inSettings && section ? [{ label: SETTINGS.label, href: phone ? '/settings' : '/settings/profile' }, { label: section.label }]
    : route.page === 'record' && listStep ? [listStep, { label: tasksRecords.find(record => record.id === route.record)?.title ?? route.record }]
    : route.page === 'place' && listStep ? [listStep, { label: route.path[route.path.length - 1] }]
    : [{ label: activeItemId === 'home' ? 'Home' : destinationLabel(activeItemId) }]
  const organization = account.organizations.find(org => org.id === organizationId) ?? account.organizations[0]
  const bannerTitle: BannerTitleModel = { trail, initials: railShown && railLabels && !phone ? initials(trail[0].label) : null, tenant: { mark: organization.mark, name: organization.name }, go,
    ...(inSettings && section ? { tile: { icon: SETTINGS.icons[section.icon], hue: section.hue } } : {}) }
  const settingsModel: SettingsModel | null = settingsList || (inSettings && section && !section.href) ? { section: section?.id ?? '', account, organization, admin: adminOffered, go, close: closeSettings } : null
  settingsKeys.current = { open: section => go(`/settings/${section}`), close: closeSettings, open_: settingsModel !== null }
  const chrome = { railShown: railShown || phone, settings: settingsModel !== null, phone }
  // On a phone a panel is a push sheet whose Back row names the page under it.
  const pageName = trail[trail.length - 1].label
  const scope: PageScope = route.page === 'record' || route.page === 'place' || route.page === 'list'
    ? { base: routePath({ page: 'list', dest: route.dest }), title: destinationLabel(route.dest), go,
      ...(route.page === 'record' ? { record: route.record } : route.page === 'place' ? { tree: route.tree, path: route.path } : {}) }
    : { base: '', title: '', go }

  const rail: NavRailModel = {
    account, organizationId, destinations, activeItemId, shown: railShown, phone, admin: adminOffered,
    onNavigate: navigate, onShownChange: setRailShown, onSettings: id => go(`/settings/${id}`),
    // The switch goes through the API, which answers with the organization it set. A failed switch keeps the current organization and
    // says why; Shell.razor draws the same alert.
    onOrganizationChange: id => {
      const mine = ++organizationSwitch.current
      organizationAbort.current?.abort()
      const abort = organizationAbort.current = new AbortController()
      // .catch, not then's second argument: a failure while installing the answer draws the alert too.
      void switchOrganization(id, abort.signal).then(next => {
        if (mine !== organizationSwitch.current || abort.signal.aborted) return
        installAccount(next); setAccount(next); setOrganizationAlert(null); navigate('home')
      }).catch((error: unknown) => {
        if (mine === organizationSwitch.current) setOrganizationAlert(`The organization was not switched: ${error instanceof Error ? error.message : String(error)}.`)
      })
    },
  }

  return (
    <AuthorizationAdminClientProvider client={authorizationClient}>
      {(navigationError ?? navigationRefusal) && <section role="alert"><p>{navigationError ?? `Application navigation was refused: ${navigationRefusal}.`}</p><button type="button" onClick={() => setNavigationAttempt(value => value + 1)}>Retry navigation</button></section>}
      {organizationAlert && <section role="alert"><p>{organizationAlert}</p></section>}
      <AppShellRev7
        shellId="harborline-app"
        // The frame fills its container, and #root has no height of its own: hold the shell to the viewport so Main scrolls
        // inside it and the Bottom panel sits on screen. Shell.razor passes the same.
        style={{ blockSize: '100dvh' }}
        endPanelOverlay={endPanelOverlay}
        railMode={settingsModel && !phone ? 'settings' : undefined}
        railLabels={railLabels}
        railWidth={paneSizes.rail}
        panelWidth={paneSizes['end-panel']}
        bottomWidth={paneSizes['bottom-panel'] ?? REV7_PANE_RESIZE['bottom-panel'].def}
        onPaneResize={resizePane}
        onRailLabelsChange={setRailLabels}
        navigation={settingsModel ? phone ? undefined : <SettingsContext.Provider value={settingsModel}><BlockRegistry page={settingsNavigationPage} /></SettingsContext.Provider>
          : railShown || phone ? <NavRailContext.Provider value={rail}><BlockRegistry page={navigationPage} /></NavRailContext.Provider> : undefined}
        banner={<NavRailContext.Provider value={rail}>
          <BannerTitleContext.Provider value={bannerTitle}>
            <BannerPanesContext.Provider value={panes}><SettingsContext.Provider value={settingsModel}><BlockRegistry page={forChrome(bannerPage, chrome)} /></SettingsContext.Provider></BannerPanesContext.Provider>
          </BannerTitleContext.Provider>
        </NavRailContext.Provider>}
        // The prototype draws no End sidebar, Bottom panel or End panel while Settings is open.
        endSidebar={endSidebarOpen && !settingsModel
          ? <PanelBackContext.Provider value={{ label: pageName, onBack: () => setEndSidebarOpen(false) }}><BlockRegistry page={forChrome(endSidebarPage, chrome)} /></PanelBackContext.Provider>
          : undefined}
        // A phone has no Bottom panel (the prototype's bottomHtml at 640px and below).
        bottomPanel={bottomPanelOpen && !settingsModel && !phone ? <BlockRegistry page={emptyPanePage} /> : undefined}
        endPanel={!endPanelOpen || settingsModel ? undefined : <>
          <PanelTabsContext.Provider value={panelTabs}><PanelBackContext.Provider value={{ label: pageName, onBack: panelTabs.onClosePanel }}>
            <BlockRegistry page={forChrome(endPanelPage, chrome)} />
          </PanelBackContext.Provider></PanelTabsContext.Provider>
          {(phone || !currentPanel) && panelContent}
        </>}
        main={settingsModel
        ? <div className="happ-page happ-set"><SettingsContext.Provider value={settingsModel}><PageScopeContext.Provider value={{ base: '/settings', title: settingsSection(settingsModel.section)?.label ?? SETTINGS.label, go }}>
          <BlockRegistry key={settingsModel.section} page={settingsList ? settingsNavigationPage : settingsModel.section === 'profile' ? settingsProfilePage : settingsPage} />
        </PageScopeContext.Provider></SettingsContext.Provider></div>
        : activeItemId === 'pending'
        ? <div className="happ-page" aria-busy="true" />
        : activeItemId === 'not-found'
        ? <div className="happ-page"><PageScopeContext.Provider value={{ ...scope, missing: window.location.pathname }}><BlockRegistry page={notFoundPage} /></PageScopeContext.Provider></div>
        : activeItemId === 'tasks' ? <div className="happ-page"><PageScopeContext.Provider value={scope}><BlockRegistry key={routePath(route)} page={route.page === 'record' ? campusTaskPage : campusTasksPage} /></PageScopeContext.Provider></div>
        : activeItemId === 'access.holders' ? <div className="happ-page"><AccessHoldersPage /></div>
        : activeItemId === CONFIGURATION_ITEM_ID
        ? <div className="happ-page"><ConfigurationActivationPage client={configurationActivationClient} /></div>
        : activeItemId === PROPOSAL_ITEM_ID
        ? <div className="happ-page"><ConfigurationProposalPage client={configurationProposalClient} proposalId={initialAddress.proposalId} /></div>
        : workshopItemIds(packNavigation).has(activeItemId)
        ? <div className="happ-page"><h1>{body.title}</h1>{initialAddress.surface === 'platform.editor.views' && activeItemId === 'views'
          ? <ViewAuthoringPage />
          : initialAddress.surface && !packNavigation
          ? <p role="status">Loading Workshop view…</p>
          : <SeededListPage itemId={activeItemId} viewId={initialAddress.surface && initialAddress.surface !== 'platform.editor.views' ? `platform.${initialAddress.surface}.${activeItemId}` : undefined} selectedRowId={selectedRowId} onRowActivate={inspectDefinition} onSelectionRestored={setSelectedDefinition} />}</div>
        : activeItemId === 'admin-authorization'
        ? <div className="happ-page"><AuthorizationAdminPage /></div>
        : <div className="happ-page"><h1>{body.title}</h1><p>{body.description}</p></div>}
    />
    </AuthorizationAdminClientProvider>
  )
}
