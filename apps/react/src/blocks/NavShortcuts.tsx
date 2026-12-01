import { Breadcrumb } from '@harborline-software/ui-react'
import { createContext, useContext } from 'react'
import { initials, type NavRailDestination } from './NavRail'
import '../../../../shared/blocks/nav-shortcuts.css'

// The Banner's page title: a nav.shortcuts block bound to banner.title, as in the DES-0008 prototype (crumbs()). The trail
// starts at the page: its icon, then the list and the record on a record page. No product name, no workspace.
// apps/blazor/Blocks/NavShortcuts.razor draws the same; change both or neither.
export type BannerTrailStep = Partial<Pick<NavRailDestination, 'id'>> & Pick<NavRailDestination, 'label'>
export const BannerTitleContext = createContext<readonly BannerTrailStep[]>([])

export function NavShortcuts({ bind }: { readonly bind?: readonly string[] }) {
  const trail = useContext(BannerTitleContext)
  if (bind?.join('.') !== 'query.banner.title') return <p role="note">Unsupported nav.shortcuts binding</p>
  if (trail.length === 0) return null
  return <div className="happ-crumbs">
    <span className="happ-crumbs__icon" aria-hidden="true" data-initials={initials(trail[0].label)} />
    <Breadcrumb className="happ-breadcrumb" items={trail.map(step => ({ id: step.id, label: step.label, href: step.id ? `?item=${step.id}` : undefined }))} />
  </div>
}
