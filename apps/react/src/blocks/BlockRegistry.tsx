import { Card, CardContent, CardTitle, Page, SegmentedControl } from '@harborline-software/ui-react'
import { useState, type ReactNode } from 'react'
import kinds from '../../../../shared/blocks/kinds.json'
import patients from '../../../../shared/blocks/patients.json'

export interface BlockView { readonly id: string; readonly label: string; readonly icon?: string; readonly blocks: readonly BlockDefinition[] }
export interface BlockDefinition { readonly id: string; readonly kind: string; readonly title?: string; readonly bind?: readonly string[]; readonly options?: Readonly<Record<string, unknown>>; readonly display?: { readonly views?: readonly BlockView[]; readonly filtered?: { readonly title: string } } }
export interface PatientRecord { readonly id: string; readonly name: string; readonly status: string }
export interface BlockPage { readonly id: string; readonly blocks: readonly BlockDefinition[]; readonly records: readonly PatientRecord[] }
export const blockKinds: readonly string[] = kinds
export const patientsPage: BlockPage = patients

type Renderer = (block: BlockDefinition, records: readonly PatientRecord[]) => ReactNode
const renderers: Readonly<Record<string, Renderer>> = {
  'page.header': block => <Page title={block.title ?? ''} />,
  'layout.list': (block, records) => <Card><CardTitle as="h2">{block.title}</CardTitle><CardContent>{records.map(record => <p key={record.id}>{record.name} · {record.status}</p>)}</CardContent></Card>,
  'layout.views': (block, records) => <Views block={block} records={records} />,
}

function Views({ block, records }: { readonly block: BlockDefinition; readonly records: readonly PatientRecord[] }) {
  const views = block.display?.views ?? []
  const [selected, setSelected] = useState(views[0]?.id)
  const current = views.find(view => view.id === selected) ?? views[0]
  if (!current) return <div role="note">No views declared for {block.id}</div>
  return <>
    {views.length > 1 && <SegmentedControl accessibleName={block.title || 'Views'} options={views.map(view => ({ value: view.id, label: view.label }))} value={current.id} onValueChange={setSelected} />}
    <div data-block-view={current.id}><Blocks blocks={current.blocks} records={records} /></div>
  </>
}

function Blocks({ blocks, records }: { readonly blocks: readonly BlockDefinition[]; readonly records: readonly PatientRecord[] }) {
  return <>{blocks.map(block => {
    const renderer = blockKinds.includes(block.kind) ? renderers[block.kind] : undefined
    return <div key={block.id} data-block-id={block.id} data-block-kind={block.kind} {...(!renderer ? { 'data-block-gap': 'true', role: 'note' } : {})}>
      {renderer ? renderer(block, records) : <>view_definition.kind_unknown: No renderer for block kind {block.kind}</>}
    </div>
  })}</>
}

export function BlockRegistry({ page }: { readonly page: BlockPage }) {
  return <Blocks blocks={page.blocks} records={page.records} />
}
