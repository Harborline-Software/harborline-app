import type { BlockPage } from './BlockRegistry'
import type { NavRailAccount } from './NavRail'
import type { SettingsCatalogue } from './Settings'

// The pages, the settings catalogue and the account, read from the API mock node (harborline-api apps/local-node-host/MockData)
// once at boot and installed here before the first render; the app keeps no copy of its own. Mirrors BlockData and HttpMockDataClient
// in the Blazor lane.

/**
 * The account as the API serves it: the person, their organizations, and the one this session has current. The API always names one (a
 * fresh session gets the first); like the Blazor lane's nullable field, an account that names none opens in its first (currentOf).
 */
export interface Account extends NavRailAccount { readonly currentOrganizationId?: string }
/** The organization the account names as current, or its first when it names none. Mirrors CurrentOf in Shell.razor. */
export const currentOf = (account: Account) => account.currentOrganizationId ?? account.organizations[0].id
/** Every page the app draws, by id. */
export const PAGE_IDS = ['todo.list', 'todo.record', 'not-found', 'navigation', 'banner', 'empty-pane', 'end-panel', 'end-sidebar',
  'settings-navigation', 'settings.profile', 'settings.section'] as const
export type PageId = typeof PAGE_IDS[number]
export interface BlockData { readonly pages: Readonly<Record<PageId, BlockPage>>; readonly settings: SettingsCatalogue; readonly account: Account }
export interface MockDataClient { read(): Promise<BlockData>; switchOrganization(organizationId: string, signal?: AbortSignal): Promise<Account> }

// timeoutMs: how long a request may take before it fails, by default HttpClient's 100 seconds, as the Blazor lane's client waits. A body
// of null fails naming the request, as the Blazor lane's client does.
export function createMockDataClient(baseUrl: string, fetcher: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response> = fetch,
  timeoutMs = 100_000): MockDataClient {
  const send = async <T>(path: string, init?: RequestInit): Promise<T> => {
    const name = `${init?.method ?? 'GET'} /api/local-node/${path}`
    const timeout = AbortSignal.timeout(timeoutMs)
    const signal = init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout
    const response = await fetcher(`${baseUrl}/api/local-node/${path}`, { ...init, signal }).catch((error: unknown) => {
      throw new Error(`${name} failed: ${error instanceof Error ? error.message : String(error)}`, { cause: error })
    })
    if (!response.ok) throw new Error(`${name} answered ${response.status}`)
    const body = await response.json().catch((error: unknown) => {
      throw new Error(`${name} answered a body that is not JSON: ${error instanceof Error ? error.message : String(error)}`, { cause: error })
    }) as T | null
    if (body === null) throw new Error(`${name} answered no body`)
    return body
  }
  return {
    async read() {
      const [pages, settings, account] = await Promise.all([
        Promise.all(PAGE_IDS.map(id => send<BlockPage>(`pages/${encodeURIComponent(id)}`))),
        send<SettingsCatalogue>('pages/settings'),
        send<Account>('account'),
      ])
      return { pages: Object.fromEntries(PAGE_IDS.map((id, index) => [id, pages[index]])) as Record<PageId, BlockPage>, settings, account }
    },
    switchOrganization: (organizationId, signal) => send<Account>('account/current-organization',
      { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ organizationId }), signal }),
  }
}

// The installed data, as live bindings: every importer sees what installBlockData set.
export let campusTasksPage: BlockPage
/** A Campus task's record page: its title and its details, over the Campus tasks' records. */
export let campusTaskPage: BlockPage
/** What an address that names nothing draws: a visible refusal. */
export let notFoundPage: BlockPage
/** The Navigation pane's layout: the blocks it holds, drawn by kind like any page. */
export let navigationPage: BlockPage
/** The Banner's layout: its page title and its pane switches. */
export let bannerPage: BlockPage
/** The layout of a pane the app has nothing for yet (End sidebar, Bottom panel, an End panel with no declared panel): its empty zone. */
export let emptyPanePage: BlockPage
/** The End panel's head: its tab strip (panel.tabs). */
export let endPanelPage: BlockPage
/** The End sidebar's layout: a phone's Back row and its empty zone. */
export let endSidebarPage: BlockPage
/** The Navigation pane's layout while Settings is open: the settings sections. */
export let settingsNavigationPage: BlockPage
/** Settings, Your profile: the profile card and the Pilot group. */
export let settingsProfilePage: BlockPage
/** A Settings section that is not built yet: its heading and an empty state. */
export let settingsPage: BlockPage
/** The settings sections, their groups, icons and hues. */
export let SETTINGS: SettingsCatalogue
/** The signed-in person, their organizations and the current one. */
export let account: Account
let client: MockDataClient | undefined

/** Installs what the API served; the host calls it once before the first render. */
export function installBlockData(data: BlockData, from: MockDataClient) {
  const { pages } = data
  campusTasksPage = pages['todo.list']
  campusTaskPage = { ...pages['todo.record'], records: campusTasksPage.records, trees: campusTasksPage.trees }
  notFoundPage = pages['not-found']
  navigationPage = pages.navigation
  bannerPage = pages.banner
  emptyPanePage = pages['empty-pane']
  endPanelPage = pages['end-panel']
  endSidebarPage = pages['end-sidebar']
  settingsNavigationPage = pages['settings-navigation']
  settingsProfilePage = pages['settings.profile']
  settingsPage = pages['settings.section']
  SETTINGS = data.settings
  account = data.account
  client = from
}

/** Makes an organization current through the API; answers with the account it set. signal aborts the request. */
export function switchOrganization(organizationId: string, signal?: AbortSignal): Promise<Account> {
  if (!client) return Promise.reject(new Error('No block data is installed.'))
  return client.switchOrganization(organizationId, signal)
}

/** Installs the account a switch answered with, as the Blazor lane's OrganizationSwitcher does. */
export function installAccount(next: Account) { account = next }
