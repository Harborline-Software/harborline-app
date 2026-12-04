import { TooltipAnchor } from './TooltipAnchor'
import { Avatar as PlatformAvatar, IconButton, Tooltip, UserMenu, type UserMenuItem, type AvatarPresence } from '@harborline-software/ui-react'
import { createContext, useContext, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { follow } from './BannerTitle'
import '../../../../shared/blocks/nav-rail.css'

// The nav.rail block (DES-0008 Harness v7 rail): tenant row, search and create, Home and the pack's destinations as one
// flat list, and the account button with its menu. apps/blazor/Blocks/NavRail.razor emits the same markup
// (tests/fixtures/nav-rail.html); change both or neither.
/** An organization the person belongs to, with their photo there (a path under the app root, or none) and their presence. */
export interface NavRailOrganization { readonly id: string; readonly name: string; readonly mark: string; readonly workspaces?: readonly string[]; readonly photo?: string; readonly presence?: string }
/** Whom an avatar shows: initials, an optional photo, and presence (online, away, busy or offline). */
export interface AvatarPerson { readonly initials: string; readonly photo?: string | null; readonly presence?: string }

/** The shared account avatar in the rail, Banner, menu, and profile. */
export function Avatar({ person, size = 32, ring = false }: { readonly person: AvatarPerson; readonly size?: number; readonly ring?: boolean }) {
  const presence: AvatarPresence = person.presence === 'away' || person.presence === 'busy' || person.presence === 'offline' ? person.presence : 'online'
  return <PlatformAvatar name={person.initials} src={person.photo ?? undefined} presence={presence} size={size === 120 ? 'xl' : 'md'} decorative className={ring ? 'happ-av happ-av--ring' : 'happ-av'} />
}
/** The person's working profile (Settings, Your profile): team, site, start date, time zone, hours (HH:MM), working days (0 is Sunday), and what Pilot calls them. */
export interface NavRailProfile { readonly team: string; readonly site: string; readonly started: string; readonly timeZone: string; readonly from: string; readonly to: string; readonly days: readonly number[]; readonly call: string; readonly hue: string }
export interface NavRailAccount { readonly name: string; readonly role: string; readonly initials: string; readonly version: string; readonly organizations: readonly NavRailOrganization[]; readonly profile?: NavRailProfile }
export interface NavRailDestination { readonly id: string; readonly label: string }
export interface NavRailModel {
  readonly account: NavRailAccount
  readonly organizationId: string
  readonly destinations: readonly NavRailDestination[]
  readonly activeItemId: string
  /** Whether the rail is shown; hidden, the Banner carries its controls (banner.lead, banner.you). */
  readonly shown: boolean
  /** A phone's window (640px or narrower): the rail is the prototype's bottom tab bar. */
  readonly phone?: boolean
  /** Whether the active navigation offers admin-authorization; the account menu offers Admin settings only then. */
  readonly admin?: boolean
  onNavigate(id: string): void
  /** Opens a Settings section (the account menu's Your profile, Settings, Help and About). */
  onSettings(section: string): void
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
  const go = (id: string) => follow(() => rail.onNavigate(id), destinationHref(id))
  // The rail switch hides the rail, as the prototype's rail-toggle does; the Banner then carries it (NavBar's banner.lead).
  // On a phone the rail is the prototype's bottom tab bar: Search and Create, the destinations as tabs, and the account at the end.
  return <nav className="happ-rail" aria-label="Navigation" data-form={rail.phone ? 'phone' : undefined}>
    {!rail.phone && <div className="happ-rail__top">
      <Tooltip content="Hide the rail" side="right"><TooltipAnchor><IconButton aria-label="Navigation" aria-pressed={rail.shown} variant="ghost" size="sm" onClick={() => rail.onShownChange(false)}>{icon(SIDEBAR)}</IconButton></TooltipAnchor></Tooltip>
      <b className="happ-rail__mark" aria-hidden="true">{organization.mark}</b>
      <span className="happ-rail__tenant">{organization.name}</span>
    </div>}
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
 * A block's menu, opened by its trigger and closed by Escape on the trigger or the menu (focus goes back to the trigger), by a click
 * outside it (its scrim, a transparent layer under the menu) and by a change of page. The account menu and the End panel's add menu
 * use it; MenuBlock.cs in apps/blazor/Blocks closes them the same way.
 */
export function useMenu() {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  // The page is the path (navigation/route.ts): a push, Back or Forward redraws the shell, and this block with it.
  const page = window.location.pathname
  useEffect(() => setOpen(false), [page])
  const onKeyDown = (event: KeyboardEvent) => {
    if (!open || event.key !== 'Escape') return
    event.preventDefault()
    setOpen(false)
    trigger.current?.focus()
  }
  const scrim = open ? <div className="happ-scrim" aria-hidden="true" onClick={() => setOpen(false)} /> : null
  return { open, setOpen, trigger, onKeyDown, scrim }
}

/**
 * The account button and its menu: at the rail's foot, or in the Banner while the rail is hidden (the prototype's banner.you,
 * the avatar alone). One menu, so both places offer the same items.
 */
export function Account({ banner = false }: { readonly banner?: boolean }) {
  const rail = useContext(NavRailContext)
  const { open, setOpen } = useMenu()
  const organizationGroup = banner ? 'happ-org-banner' : 'happ-org-rail'
  if (!rail) return <p role="note">The account has no rail source</p>
  const { account } = rail
  const organization = account.organizations.find(org => org.id === rail.organizationId) ?? account.organizations[0]
  const presence: AvatarPresence = organization.presence === 'away' || organization.presence === 'busy' || organization.presence === 'offline' ? organization.presence : 'online'
  const settings = (section: string) => () => rail.onSettings(section)
  const items: UserMenuItem[] = [
    { kind: 'action', id: 'online', label: 'Online', subtitle: 'Sync', onActivate: settings('nodes') },
    { kind: 'separator' },
    ...(account.organizations.length > 1 ? [{ kind: 'custom' as const, id: 'organizations', closeOnSelect: false, content:
      <div role="radiogroup" aria-label="Organization" className="happ-rail__orgs">
        <p className="happ-rail__mh" aria-hidden="true">Organization</p>
        {account.organizations.map(org => <label key={org.id} className="happ-rail__mi">
          <input type="radio" name={organizationGroup} checked={org.id === organization.id} onClick={() => { if (org.id === organization.id) { setOpen(false); rail.onOrganizationChange(org.id) } }} onChange={() => { setOpen(false); rail.onOrganizationChange(org.id) }} />
          <span>{org.name}</span><span className="happ-rail__side">{org.id === organization.id ? icon(CHECK) : null}</span>
        </label>)}
      </div> }, { kind: 'separator' as const }] : []),
    { kind: 'action', id: 'profile', label: 'Your profile', onActivate: settings('profile') },
    { kind: 'action', id: 'settings', label: 'Settings', subtitle: 'Ctrl ,', onActivate: settings('profile') },
    ...(rail.admin ? [{ kind: 'action' as const, id: 'admin', label: 'Admin settings', onActivate: () => rail.onNavigate('admin-authorization') }] : []),
    { kind: 'action', id: 'help', label: 'Help and keyboard shortcuts', subtitle: 'Ctrl /', onActivate: settings('shortcuts') },
    { kind: 'action', id: 'about', label: 'About', subtitle: account.version, onActivate: settings('about') },
    { kind: 'separator' },
    { kind: 'action', id: 'sign-out', label: 'Sign out', disabled: true, onActivate: () => {} },
  ]
  return <UserMenu data-account={banner ? 'banner' : 'rail'} data-role={account.role} className={banner ? 'happ-me' : 'happ-rail__me'} identity={{ name: account.name, role: `${account.role} · ${organization.name}`, avatarUri: organization.photo, presence }}
    labels={{ trigger: name => banner ? `${name}, account and rail` : `${name}, ${account.role}`, panel: 'Account' }}
    placement={banner ? 'bottom' : 'top'} alignment="inline-start" canShowRail={!rail.phone} items={items} open={open} onOpenChange={setOpen}
    onKeyDown={event => { if (event.key === 'Escape' && open) { setOpen(false); event.currentTarget.querySelector('button')?.focus() } }} />
}
