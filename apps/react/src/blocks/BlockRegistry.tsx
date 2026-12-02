import { Card, CardContent, CardTitle, EmptyState, Page, SegmentedControl } from '@harborline-software/ui-react'
import { createContext, Fragment, useContext, useState, type ReactNode } from 'react'
import kinds from '../../../../shared/blocks/kinds.json'
import tasks from '../../../../shared/blocks/campus-tasks.json'
import task from '../../../../shared/blocks/campus-task.json'
import notFound from '../../../../shared/blocks/not-found.json'
import navigation from '../../../../shared/blocks/navigation.json'
import { NavRail } from './NavRail'
import { BannerTitle, follow } from './BannerTitle'
import { NavBar } from './NavBar'
import emptyPane from '../../../../shared/blocks/empty-pane.json'
import endPanel from '../../../../shared/blocks/end-panel.json'
import endSidebar from '../../../../shared/blocks/end-sidebar.json'
import banner from '../../../../shared/blocks/banner.json'
import settingsNavigation from '../../../../shared/blocks/settings-navigation.json'
import settingsProfile from '../../../../shared/blocks/settings-profile.json'
import settingsSectionPage from '../../../../shared/blocks/settings-section.json'
import { FormSection, ProfileCard, SettingsNav } from './Settings'
import type { Tree } from '../navigation/route'
import '../../../../shared/blocks/list-head.css'

export interface BlockView { readonly id: string; readonly label: string; readonly icon?: string; readonly blocks: readonly BlockDefinition[] }
export interface BlockDefinition { readonly id: string; readonly kind: string; readonly title?: string; readonly bind?: readonly string[]; readonly options?: Readonly<Record<string, unknown>>; readonly display?: { readonly views?: readonly BlockView[]; readonly filtered?: { readonly title: string }; readonly tree?: string } }
export interface TaskRecord { readonly id: string; readonly title: string; readonly status: string; readonly loc: readonly string[]; readonly sys: readonly string[] }
/** A tree a page's records hang on: its name, and the name of each of its levels from the top. */
export interface RecordTree { readonly label: string; readonly levels: readonly string[] }
export interface BlockPage {
  readonly id: string; readonly blocks: readonly BlockDefinition[]; readonly records: readonly TaskRecord[]
  readonly one?: string; readonly many?: string; readonly trees?: Readonly<Partial<Record<Tree, RecordTree>>>
}
export const blockKinds: readonly string[] = kinds
export const campusTasksPage: BlockPage = tasks as BlockPage
/** A Campus task's record page: its title and its details, over the Campus tasks' records. */
export const campusTaskPage: BlockPage = { ...task, records: campusTasksPage.records, trees: campusTasksPage.trees }
/** What an address that names nothing draws: a visible refusal. */
export const notFoundPage: BlockPage = notFound
/** The Navigation pane's layout: the blocks it holds, drawn by kind like any page. */
export const navigationPage: BlockPage = navigation
/** The Banner's layout: its page title and its pane switches. */
export const bannerPage: BlockPage = banner
/** The layout of a pane the app has nothing for yet (End sidebar, Bottom panel, an End panel with no declared panel): its empty zone. */
export const emptyPanePage: BlockPage = emptyPane
/** The End panel's head: its tab strip (panel.tabs). */
export const endPanelPage: BlockPage = endPanel
/** The End sidebar's layout: a phone's Back row and its empty zone. */
export const endSidebarPage: BlockPage = endSidebar
/** The Navigation pane's layout while Settings is open: the settings sections. */
export const settingsNavigationPage: BlockPage = settingsNavigation
/** Settings, Your profile: the profile card and the Pilot group. */
export const settingsProfilePage: BlockPage = settingsProfile
/** A Settings section that is not built yet: its heading and an empty state. */
export const settingsPage: BlockPage = settingsSectionPage
/** The chrome a pane's blocks answer to: whether the rail shows, whether Settings is open, and whether the window is a phone's. */
export interface ChromeState { readonly railShown: boolean; readonly settings: boolean; readonly phone?: boolean }
/**
 * A pane's layout with its blocks for this chrome, by options.showWhen: always; settings (only while Settings is open); rail-hidden
 * (only while the rail is hidden, outside Settings); phone or wide (only at or only above the prototype's 640px phone width, outside
 * Settings); none (outside Settings). The prototype hides the same parts while Settings is open and on a phone.
 */
export const forChrome = (page: BlockPage, chrome: ChromeState): BlockPage => ({ ...page, blocks: page.blocks.filter(block => {
  const when = block.options?.showWhen
  if (when === 'always') return true
  if (when === 'settings' || chrome.settings) return when === 'settings' && chrome.settings
  return when === 'rail-hidden' ? !chrome.railShown : when === 'phone' ? !!chrome.phone : when === 'wide' ? !chrome.phone : true
}) })

/**
 * Where a page is: the list's address and name, and the place, record or refused address it shows. The host supplies it from
 * the route; go pushes an address. A page drawn with no scope (a block test) reads as its list's root.
 */
export interface PageScope {
  readonly base: string; readonly title: string
  readonly tree?: Tree; readonly path?: readonly string[]; readonly record?: string; readonly missing?: string
  go(href: string): void
}
export const PageScopeContext = createContext<PageScope | null>(null)
const ViewContext = createContext<readonly [string | undefined, (view: string) => void]>([undefined, () => {}])

export const placeHref = (base: string, tree: Tree, path: readonly string[]) => `${base}/place/${tree}/${path.map(encodeURIComponent).join('/')}`
const under = (record: TaskRecord, tree: Tree | undefined, path: readonly string[] | undefined) => !tree || !path || path.every((key, index) => record[tree][index] === key)

type Renderer = (block: BlockDefinition, page: BlockPage) => ReactNode
const renderers: Readonly<Record<string, Renderer>> = {
  'page.header': (block, page) => <Header block={block} page={page} />,
  'layout.list': (block, page) => <List block={block} page={page} />,
  'layout.views': (block, page) => <Views block={block} page={page} />,
  'record.details': (block, page) => <Details block={block} page={page} />,
  'nav.rail': () => <NavRail />,
  'banner.title': () => <BannerTitle />,
  'nav.bar': block => <NavBar bind={block.bind} />,
  'nav.shortcuts': block => <Shortcuts block={block} />,
  'people.profile': () => <ProfileCard />,
  'form.section': block => <FormSection block={block} />,
}

// nav.shortcuts, by its binding: settings.sections (the Settings sections) and pane.surfaces (a pane's empty zone, as the prototype's
// paneBlocks(pane, x, 'empty'): the surfaces it could open; the app has none yet, so the platform empty state).
function Shortcuts({ block }: { readonly block: BlockDefinition }) {
  switch (block.bind?.join('.')) {
    case 'query.settings.sections': return <SettingsNav />
    case 'query.pane.surfaces': return <div className="happ-empty-pane"><EmptyState variant="informational" title="Nothing here yet" /></div>
    default: return <p role="note">Unsupported nav.shortcuts binding</p>
  }
}

function useScope(page: BlockPage): PageScope {
  return useContext(PageScopeContext) ?? { base: '', title: page.many ?? '', go: () => {} }
}

function Go({ href, children }: { readonly href: string; readonly children: ReactNode }) {
  const scope = useContext(PageScopeContext)
  return <a href={href} onClick={scope ? follow(scope.go, href) : undefined}>{children}</a>
}

// page.header, by its binding: list.head (the prototype's list.head: title with count or, over a place, the summary line, the
// view switch, and the place crumb, the prototype's list.crumb, in its lead slot), record.head (the record's name) and
// route.not-found (the refusal).
function Header({ block, page }: { readonly block: BlockDefinition; readonly page: BlockPage }) {
  const scope = useScope(page)
  const binding = block.bind?.join('.')
  if (binding === 'text.record.head') return <Page title={page.records.find(record => record.id === scope.record)?.title ?? scope.record ?? ''} />
  if (binding === 'text.settings.section') return <Page title={scope.title}><EmptyState variant="informational" title="Not built yet" description={`${scope.title} isn’t built in this version.`} /></Page>
  if (binding === 'text.route.not-found') return <Page title={block.title ?? ''}><p role="note">route.not_found: Nothing is at {scope.missing}</p></Page>
  if (binding !== 'text.list.head') return <Page title={block.title ?? ''} />
  return <ListHead block={block} page={page} scope={scope} />
}

function ListHead({ block, page, scope }: { readonly block: BlockDefinition; readonly page: BlockPage; readonly scope: PageScope }) {
  const [view, setView] = useContext(ViewContext)
  const rows = page.records.filter(record => under(record, scope.tree, scope.path))
  const views = page.blocks.find(candidate => candidate.kind === 'layout.views')?.display?.views ?? []
  const place = scope.tree && scope.path?.length ? { tree: scope.tree, path: scope.path } : null
  const word = (rows.length === 1 ? page.one : page.many?.toLowerCase()) ?? ''
  const summary = place ? [page.trees?.[place.tree]?.levels[place.path.length - 1], `${rows.length} ${word}`, place.path.at(-2)].filter(Boolean).join(' · ') : null
  const viewSwitch = views.length > 0
    ? <SegmentedControl accessibleName="View" size="sm" options={views.map(option => ({ value: option.id, label: option.label }))} value={view ?? views[0].id} onValueChange={setView} />
    : null
  return <div className="happ-head">
    {place ? <nav className="happ-crumb" aria-label={place.tree === 'sys' ? 'System' : 'Location'}>
      <Go href={scope.base}>{scope.title}</Go>
      {place.path.slice(0, -1).map((key, index) => <Fragment key={key}>
        <span aria-hidden="true">›</span><Go href={placeHref(scope.base, place.tree, place.path.slice(0, index + 1))}>{key}</Go>
      </Fragment>)}
    </nav> : null}
    <Page title={place ? place.path.at(-1) : block.title ?? scope.title}
      subtitle={summary === null ? undefined : <p className="happ-head__sub">{summary}</p>}
      actions={<span className="happ-head__ctl">{place ? null : <span className="happ-head__n">{rows.length}</span>}{viewSwitch}</span>} />
  </div>
}

function List({ block, page }: { readonly block: BlockDefinition; readonly page: BlockPage }) {
  const scope = useScope(page)
  const binding = block.bind?.join('.')
  const tree = block.display?.tree
  const rows = page.records.filter(record => under(record, scope.tree, scope.path))
  if (binding === 'query.list.records') return <Card><CardTitle as="h2">{block.title}</CardTitle><CardContent>
    {rows.map(record => <p key={record.id}><Go href={`${scope.base}/${encodeURIComponent(record.id)}`}>{record.title}</Go> | {record.status}</p>)}
  </CardContent></Card>
  if (binding !== 'query.list.by-tree' || (tree !== 'loc' && tree !== 'sys')) return <Card><CardTitle as="h2">{block.title}</CardTitle><CardContent><p role="note">Unsupported list binding for {block.id}</p></CardContent></Card>
  // The next level of the tree below this page: under the place on the same tree, else from the tree's top.
  const at = scope.tree === tree ? scope.path ?? [] : []
  const groups = new Map<string, number>()
  for (const record of rows) { const key = record[tree][at.length]; if (key !== undefined) groups.set(key, (groups.get(key) ?? 0) + 1) }
  return <Card><CardTitle as="h2">{block.title}</CardTitle><CardContent>
    {groups.size === 0 ? <p>Nothing below this place.</p>
      : Array.from(groups, ([key, count]) => <p key={key}><Go href={placeHref(scope.base, tree, [...at, key])}>{key} | {count}</Go></p>)}
  </CardContent></Card>
}

function Details({ block, page }: { readonly block: BlockDefinition; readonly page: BlockPage }) {
  const scope = useScope(page)
  const record = page.records.find(candidate => candidate.id === scope.record)
  if (!record) return <p role="note">record.details has no record</p>
  const tree = (name: Tree) => [page.trees?.[name]?.label ?? name, record[name].join(' › ')] as const
  return <Card><CardTitle as="h2">{block.title}</CardTitle><CardContent><dl>
    {[['Status', record.status] as const, tree('loc'), tree('sys')].map(([term, value]) => <div key={term}><dt>{term}</dt><dd>{value}</dd></div>)}
  </dl></CardContent></Card>
}

function Views({ block, page }: { readonly block: BlockDefinition; readonly page: BlockPage }) {
  const [view, setView] = useContext(ViewContext)
  const views = block.display?.views ?? []
  const current = views.find(candidate => candidate.id === view) ?? views[0]
  // A page with a list.head carries the view switch in its head, as the prototype does; without one the views block keeps its own.
  const headed = page.blocks.some(candidate => candidate.kind === 'page.header' && candidate.bind?.join('.') === 'text.list.head')
  if (!current) return <div role="note">No views declared for {block.id}</div>
  return <>
    {!headed && views.length > 1 && <SegmentedControl accessibleName={block.title || 'Views'} options={views.map(option => ({ value: option.id, label: option.label }))} value={current.id} onValueChange={setView} />}
    <div data-block-view={current.id}><Blocks blocks={current.blocks} page={page} /></div>
  </>
}

function Blocks({ blocks, page }: { readonly blocks: readonly BlockDefinition[]; readonly page: BlockPage }) {
  return <>{blocks.map(block => {
    const renderer = blockKinds.includes(block.kind) ? renderers[block.kind] : undefined
    return <div key={block.id} data-block-id={block.id} data-block-kind={block.kind} {...(!renderer ? { 'data-block-gap': 'true', role: 'note' } : {})}>
      {renderer ? renderer(block, page) : <>view_definition.kind_unknown: No renderer for block kind {block.kind}</>}
    </div>
  })}</>
}

export function BlockRegistry({ page }: { readonly page: BlockPage }) {
  const view = useState<string>()
  return <ViewContext.Provider value={view}><Blocks blocks={page.blocks} page={page} /></ViewContext.Provider>
}
