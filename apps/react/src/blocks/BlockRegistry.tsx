import { Card, CardContent, CardTitle, EmptyState, Page, SegmentedControl } from '@harborline-software/ui-react'
import { useState, type ReactNode } from 'react'
import kinds from '../../../../shared/blocks/kinds.json'
import tasks from '../../../../shared/blocks/campus-tasks.json'
import navigation from '../../../../shared/blocks/navigation.json'
import { NavRail } from './NavRail'
import { NavShortcuts } from './NavShortcuts'
import { NavBar } from './NavBar'
import emptyPane from '../../../../shared/blocks/empty-pane.json'
import banner from '../../../../shared/blocks/banner.json'

export interface BlockView { readonly id: string; readonly label: string; readonly icon?: string; readonly blocks: readonly BlockDefinition[] }
export interface BlockDefinition { readonly id: string; readonly kind: string; readonly title?: string; readonly bind?: readonly string[]; readonly options?: Readonly<Record<string, unknown>>; readonly display?: { readonly views?: readonly BlockView[]; readonly filtered?: { readonly title: string }; readonly tree?: string } }
export interface TaskRecord { readonly id: string; readonly title: string; readonly status: string; readonly loc: string; readonly sys: string }
export interface BlockPage { readonly id: string; readonly blocks: readonly BlockDefinition[]; readonly records: readonly TaskRecord[] }
export const blockKinds: readonly string[] = kinds
export const campusTasksPage: BlockPage = tasks
/** The Navigation pane's layout: the blocks it holds, drawn by kind like any page. */
export const navigationPage: BlockPage = navigation
/** The Banner's layout: its page title. */
export const bannerPage: BlockPage = banner
/** The layout of a pane the app has nothing for yet (End sidebar, Bottom panel, an End panel with no declared panel): its empty zone. */
export const emptyPanePage: BlockPage = emptyPane

type Renderer = (block: BlockDefinition, records: readonly TaskRecord[]) => ReactNode
const renderers: Readonly<Record<string, Renderer>> = {
  'page.header': block => <Page title={block.title ?? ''} />,
  'layout.list': (block, records) => <List block={block} records={records} />,
  'layout.views': (block, records) => <Views block={block} records={records} />,
  'nav.rail': () => <NavRail />,
  'nav.shortcuts': block => <NavShortcuts bind={block.bind} />,
  'nav.bar': block => <NavBar bind={block.bind} />,
}

function List({ block, records }: { readonly block: BlockDefinition; readonly records: readonly TaskRecord[] }) {
  const binding = block.bind?.join('.')
  const tree = block.display?.tree
  const groups = new Map<string, number>()
  if (binding === 'query.list.by-tree' && (tree === 'loc' || tree === 'sys')) {
    for (const record of records) groups.set(record[tree], (groups.get(record[tree]) ?? 0) + 1)
  }
  return <Card><CardTitle as="h2">{block.title}</CardTitle><CardContent>
    {binding === 'query.list.records' ? records.map(record => <p key={record.id}>{record.title} | {record.status}</p>)
      : binding === 'query.list.by-tree' && (tree === 'loc' || tree === 'sys') ? Array.from(groups, ([name, count]) => <p key={name}>{name} | {count}</p>)
      : <p role="note">Unsupported list binding for {block.id}</p>}
  </CardContent></Card>
}

function Views({ block, records }: { readonly block: BlockDefinition; readonly records: readonly TaskRecord[] }) {
  const views = block.display?.views ?? []
  const [selected, setSelected] = useState(views[0]?.id)
  const current = views.find(view => view.id === selected) ?? views[0]
  if (!current) return <div role="note">No views declared for {block.id}</div>
  return <>
    {views.length > 1 && <SegmentedControl accessibleName={block.title || 'Views'} options={views.map(view => ({ value: view.id, label: view.label }))} value={current.id} onValueChange={setSelected} />}
    <div data-block-view={current.id}><Blocks blocks={current.blocks} records={records} /></div>
  </>
}

function Blocks({ blocks, records }: { readonly blocks: readonly BlockDefinition[]; readonly records: readonly TaskRecord[] }) {
  return <>{blocks.map(block => {
    const renderer = blockKinds.includes(block.kind) ? renderers[block.kind] : undefined
    return <div key={block.id} data-block-id={block.id} data-block-kind={block.kind} {...(!renderer ? { 'data-block-gap': 'true', role: 'note' } : {})}>
      {renderer ? renderer(block, records) : <>view_definition.kind_unknown: No renderer for block kind {block.kind}</>}
    </div>
  })}</>
}

export function BlockRegistry({ page }: { readonly page: BlockPage }) {
  // A pane with no blocks draws its empty zone, as the prototype's paneBlocks(pane, x, 'empty') does.
  if (page.blocks.length === 0) return <div className="happ-empty-pane"><EmptyState variant="informational" title="Nothing here yet" /></div>
  return <Blocks blocks={page.blocks} records={page.records} />
}
