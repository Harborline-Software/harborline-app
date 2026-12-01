import { IconButton, Separator } from '@harborline-software/ui-react'
import { createContext, useContext, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'
import '../../../../shared/blocks/nav-rail.css'

// The nav.rail block (DES-0008 Harness v7 rail): tenant row, search and create, Home and the pack's destinations as one
// flat list, and the account button with its menu. apps/blazor/Blocks/NavRail.razor emits the same markup
// (tests/fixtures/nav-rail.html); change both or neither.
/** An organization the person belongs to, with their photo there (a path under the app root, or none) and their presence. */
export interface NavRailOrganization { readonly id: string; readonly name: string; readonly mark: string; readonly workspaces?: readonly string[]; readonly photo?: string; readonly presence?: string }
/** Whom an avatar shows: initials, an optional photo, and presence (online, away, busy or offline). */
export interface AvatarPerson { readonly initials: string; readonly photo?: string | null; readonly presence?: string }

/**
 * The person's avatar, the one part behind the rail's account row, the Banner's account button and the account menu: the prototype's
 * .v7-me with its photo (avIn) or, without one or when it fails to load, the initials, and the .v7-medot presence dot. The platform
 * has no Avatar. Avatar.razor in apps/blazor/Blocks emits the same markup.
 */
export function Avatar({ person, size = 32 }: { readonly person: AvatarPerson; readonly size?: number }) {
  const [failed, setFailed] = useState<string | null>(null)
  const photo = person.photo && person.photo !== failed ? person.photo : null
  return <span className="happ-av" data-presence={person.presence ?? 'online'} aria-hidden="true" style={size === 32 ? undefined : { '--av': `${size}px` } as CSSProperties}>
    {photo ? <img className="happ-av__img" src={photo} alt="" onError={() => setFailed(photo)} /> : person.initials}<span className="happ-av__dot" />
  </span>
}
export interface NavRailAccount { readonly name: string; readonly role: string; readonly initials: string; readonly version: string; readonly organizations: readonly NavRailOrganization[] }
export interface NavRailDestination { readonly id: string; readonly label: string }
export interface NavRailModel {
  readonly account: NavRailAccount
  readonly organizationId: string
  readonly destinations: readonly NavRailDestination[]
  readonly activeItemId: string
  /** Whether the rail is shown; hidden, the Banner carries its controls (banner.lead, banner.you). */
  readonly shown: boolean
  onNavigate(id: string): void
  onOrganizationChange(id: string): void
  onShownChange(shown: boolean): void
}
export const NavRailContext = createContext<NavRailModel | null>(null)

/** The rail's stand-in icon: the first letters of the first two words, as the prototype's railIc does. */
/** A destination's address: Home is the root, any other its navigation item id (navigation/route.ts). Shared with NavRail.razor. */
export const destinationHref = (id: string) => id === 'home' ? '/' : `/${encodeURIComponent(id)}`
export const initials = (label: string) => label.split(/\s+/).filter(Boolean).slice(0, 2).map(word => word[0]).join('').toUpperCase()

const icon = (d: string) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>
const SIDEBAR = 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM9 3v18'
const SEARCH = 'M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14zM20 20l-3.5-3.5'
const PLUS = 'M12 5v14M5 12h14'
const CHECK = 'm5 12 5 5 9-10'

export function NavRail() {
  const rail = useContext(NavRailContext)
  if (!rail) return <p role="note">nav.rail has no rail source</p>
  const organization = rail.account.organizations.find(org => org.id === rail.organizationId) ?? rail.account.organizations[0]
  const go = (id: string) => (event: MouseEvent) => { event.preventDefault(); rail.onNavigate(id) }
  // The rail switch hides the rail, as the prototype's rail-toggle does; the Banner then carries it (NavBar's banner.lead).
  return <nav className="happ-rail" aria-label="Navigation">
    <div className="happ-rail__top">
      <IconButton aria-label="Navigation" aria-pressed={rail.shown} data-tip="Hide the rail" variant="ghost" size="sm" onClick={() => rail.onShownChange(false)}>{icon(SIDEBAR)}</IconButton>
      <b className="happ-rail__mark" aria-hidden="true">{organization.mark}</b>
      <span className="happ-rail__tenant">{organization.name}</span>
    </div>
    <div className="happ-rail__search">
      <button type="button" className="happ-rail__find" aria-label="Search" aria-keyshortcuts="Control+K" disabled>{icon(SEARCH)}<span className="happ-rail__label">Search</span><kbd className="happ-rail__kbd happ-rail__label">Ctrl K</kbd></button>
      <IconButton aria-label="Create" variant="ghost" size="sm" disabled>{icon(PLUS)}</IconButton>
    </div>
    <ul className="happ-rail__items">
      {[{ id: 'home', label: 'Home' }, ...rail.destinations].map(destination => <li key={destination.id}>
        <a className="happ-rail__item" href={destinationHref(destination.id)} aria-current={destination.id === rail.activeItemId ? 'page' : undefined} onClick={go(destination.id)}>
          <span className="happ-rail__init" aria-hidden="true" data-initials={initials(destination.label)} /><span className="happ-rail__label">{destination.label}</span>
        </a>
      </li>)}
    </ul>
    <div className="happ-rail__you"><Account /></div>
  </nav>
}

/**
 * The account button and its menu: at the rail's foot, or in the Banner while the rail is hidden (the prototype's banner.you,
 * the avatar alone). One menu, so both places offer the same items.
 */
export function Account({ banner = false }: { readonly banner?: boolean }) {
  const rail = useContext(NavRailContext)
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  if (!rail) return <p role="note">The account has no rail source</p>
  const { account } = rail
  const organization = account.organizations.find(org => org.id === rail.organizationId) ?? account.organizations[0]
  const avatar = <Avatar person={{ initials: account.initials, photo: organization.photo, presence: organization.presence }} />
  const close = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); trigger.current?.focus() } }
  const item = (label: string, side: ReactNode = '', onClick?: () => void) =>
    <button type="button" role="menuitem" className="happ-rail__mi" disabled={!onClick} onClick={onClick}><span>{label}</span><span className="happ-rail__side">{side}</span></button>
  return <>
      {banner
        ? <button ref={trigger} type="button" className="happ-me" aria-haspopup="menu" aria-expanded={open} aria-label={`${account.name}, account and rail`} onClick={() => setOpen(!open)}>{avatar}</button>
        : <button ref={trigger} type="button" className="happ-rail__me" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
          {avatar}<span className="happ-rail__label"><b>{account.name}</b><span>{account.role}</span></span>
        </button>}
      {open && <div className="happ-rail__menu" role="menu" aria-label="Account" onKeyDown={close}>
        <div className="happ-rail__who">{avatar}<span><b>{account.name}</b><span>{`${account.role} · ${organization.name}`}</span></span></div>
        {item('Online', 'Sync')}
        <Separator decorative={false} />
        {account.organizations.length > 1 && <>
          <div role="group" aria-label="Organization" className="happ-rail__orgs">
            <p className="happ-rail__mh" aria-hidden="true">Organization</p>
            {account.organizations.map(org => <button key={org.id} type="button" role="menuitemradio" className="happ-rail__mi"
              aria-checked={org.id === organization.id} aria-current={org.id === organization.id ? 'true' : undefined}
              onClick={() => { setOpen(false); rail.onOrganizationChange(org.id) }}>
              <span>{org.name}</span><span className="happ-rail__side">{org.id === organization.id ? icon(CHECK) : null}</span>
            </button>)}
          </div>
          <Separator decorative={false} />
        </>}
        {item('Your profile')}
        {item('Settings', <kbd className="happ-rail__kbd">Ctrl ,</kbd>)}
        {item('Admin settings', '', () => { setOpen(false); rail.onNavigate('admin-authorization') })}
        {item('Help and keyboard shortcuts', <kbd className="happ-rail__kbd">Ctrl /</kbd>)}
        {item('About', account.version)}
        <Separator decorative={false} />
        {item('Sign out')}
      </div>}
  </>
}
