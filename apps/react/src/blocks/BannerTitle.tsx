import { Breadcrumb } from '@harborline-software/ui-react'
import { createContext, useContext, type CSSProperties, type MouseEvent } from 'react'
import '../../../../shared/blocks/banner-title.css'

// The Banner's page title: a banner.title block, as in the DES-0008 prototype (crumbs()). While the rail shows labels the trail
// leads with the page's icon (the rail's initials stand-in); otherwise with the tenant's mark and name. Then the trail: a record or
// a place names its list as a link, then itself; the current page is bold. The platform Breadcrumb provides the separator and
// leading slot. apps/blazor/Blocks/BannerTitle.razor draws the same; change both or neither.
export interface BannerTrailStep { readonly label: string; readonly href?: string }
export interface BannerTitleModel {
  readonly trail: readonly BannerTrailStep[]
  /** The page's icon (initials) while the rail shows labels; null shows the tenant instead. */
  readonly initials: string | null
  readonly tenant: { readonly mark: string; readonly name: string }
  /** While Settings is open: the section's icon path and hue, drawn as the prototype's set-tile in place of the tenant. */
  readonly tile?: { readonly icon: string; readonly hue: string }
  go(href: string): void
}
export const BannerTitleContext = createContext<BannerTitleModel | null>(null)

/** A link the shell follows in place: a plain click pushes the address; a modified click is the browser's. */
export const follow = (go: (href: string) => void, href: string) => (event: MouseEvent) => {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  go(href)
}

export function BannerTitle() {
  const model = useContext(BannerTitleContext)
  if (!model) return <p role="note">banner.title has no page source</p>
  const named = model.initials !== null || !!model.tile
  const leading = model.tile
    ? <span className="happ-crumbs__tile" aria-hidden="true"><svg className="happ-ic" viewBox="0 0 24 24" width={16} height={16}><path d={model.tile.icon} /></svg></span>
    : named ? <span className="happ-crumbs__icon" aria-hidden="true" data-initials={model.initials} />
    : <><b className="happ-crumbs__mark" aria-hidden="true">{model.tenant.mark}</b><span className="happ-crumbs__tenant">{model.tenant.name}</span><span className="happ-crumbs__sep" aria-hidden="true">/</span></>
  return <Breadcrumb data-banner-title="true" className={model.tile ? 'happ-crumbs happ-crumbs--set' : 'happ-crumbs'} accessibleLabel="You are here"
    style={model.tile ? { '--sh': model.tile.hue } as CSSProperties : undefined} leading={leading} separator="/"
    items={model.trail.map(step => ({ label: step.label, href: step.href }))}
    onClick={event => { const anchor = (event.target as Element).closest('a'); if (anchor) follow(model.go, anchor.getAttribute('href')!)(event) }} />
}
