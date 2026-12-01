import { Card, CardContent, CardTitle, Page } from '@harborline-software/ui-react'
import type { ReactNode } from 'react'
import kinds from '../../../../shared/blocks/kinds.json'
import patients from '../../../../shared/blocks/patients.json'

export interface BlockDefinition { readonly id: string; readonly kind: string; readonly title?: string; readonly bind?: readonly string[]; readonly options?: Readonly<Record<string, unknown>> }
export interface PatientRecord { readonly id: string; readonly name: string; readonly status: string }
export interface BlockPage { readonly id: string; readonly blocks: readonly BlockDefinition[]; readonly records: readonly PatientRecord[] }
export const blockKinds: readonly string[] = kinds
export const patientsPage: BlockPage = patients

type Renderer = (block: BlockDefinition, records: readonly PatientRecord[]) => ReactNode
const renderers: Readonly<Record<string, Renderer>> = {
  'page.header': block => <Page title={block.title ?? ''} />,
  'layout.list': (block, records) => <Card><CardTitle as="h2">{block.title}</CardTitle><CardContent>{records.map(record => <p key={record.id}>{record.name} · {record.status}</p>)}</CardContent></Card>,
}

export function BlockRegistry({ page }: { readonly page: BlockPage }) {
  return <>{page.blocks.map(block => {
    const renderer = blockKinds.includes(block.kind) ? renderers[block.kind] : undefined
    return <div key={block.id} data-block-id={block.id} data-block-kind={block.kind} {...(!renderer ? { 'data-block-gap': 'true', role: 'note' } : {})}>
      {renderer ? renderer(block, page.records) : <>view_definition.kind_unknown: No renderer for block kind {block.kind}</>}
    </div>
  })}</>
}
