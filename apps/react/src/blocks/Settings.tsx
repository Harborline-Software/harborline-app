import { TooltipAnchor } from './TooltipAnchor'
import { Card, IconButton, Tooltip } from '@harborline-software/ui-react'
import { createContext, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { SETTINGS } from './blockData'
import { Avatar, type NavRailAccount, type NavRailOrganization } from './NavRail'
import { follow } from './BannerTitle'
import type { BlockDefinition } from './BlockRegistry'
import '../../../../shared/blocks/settings.css'

// Settings, after the DES-0008 prototype (app.js setNav, banner.settings, personHero, people.profile, form.section). The sections, their
// groups, icons and hues are the API's settings catalogue (blockData.ts); apps/blazor/Blocks/Settings.razor draws the same markup.
export interface SettingsSection { readonly id: string; readonly label: string; readonly icon: string; readonly hue: string; readonly href?: string }
/** The settings catalogue as the API serves it; footer is a line under the sections, when the API gives one. */
export interface SettingsCatalogue {
  readonly label: string; readonly footer?: string; readonly groups: readonly { readonly label: string; readonly sections: readonly string[] }[]
  readonly sections: readonly SettingsSection[]; readonly icons: Readonly<Record<string, string>>
}
export { SETTINGS }
export const settingsSection = (id: string | undefined) => SETTINGS.sections.find(section => section.id === id)
export const settingsHref = (section: SettingsSection) => section.href ?? `/settings/${section.id}`
export const settingsIcon = (name: string, size = 16) =>
  <svg className="happ-ic" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true"><path d={SETTINGS.icons[name] ?? SETTINGS.icons.list} /></svg>

/** The open section, the person, the clock, and where a link or the close goes. The host supplies it while Settings is open. */
export interface SettingsModel {
  readonly section: string
  readonly account: NavRailAccount
  readonly organization: NavRailOrganization
  /** Whether the active navigation offers admin-authorization; the Admin settings section shows only then. */
  readonly admin?: boolean
  go(href: string): void
  close(): void
}
export const SettingsContext = createContext<SettingsModel | null>(null)

// nav.shortcuts bound to settings.sections: the prototype's setNav. Search settings with its "/" key, the groups of sections with the open one marked, and the
// footer. The search narrows the list by name (the prototype's search page is not built).
export function SettingsNav() {
  const model = useContext(SettingsContext)
  const [query, setQuery] = useState('')
  const search = useRef<HTMLInputElement>(null)
  // "/" goes to Search settings (the prototype's shortcut list: "Search settings, while in Settings"); a field with focus keeps its "/".
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || !search.current) return
      if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]')) return
      event.preventDefault()
      search.current.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  if (!model) return <p role="note">settings.nav has no settings source</p>
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const groups = SETTINGS.groups.map(group => ({ ...group, sections: group.sections.map(settingsSection)
    .filter((section): section is SettingsSection => !!section && (section.id !== 'admin' || !!model.admin) && words.every(word => section.label.toLowerCase().includes(word))) }))
    .filter(group => group.sections.length > 0)
  return <nav className="happ-setnav" aria-label="Settings sections">
    <div className="happ-setq">{settingsIcon('search')}<input ref={search} type="search" aria-label="Search settings" placeholder="Search settings" autoComplete="off" aria-keyshortcuts="/" value={query} onChange={event => setQuery(event.target.value)} /><kbd className="happ-rail__kbd" aria-hidden="true">/</kbd></div>
    {groups.map(group => <div key={group.label} className="happ-setng" role="group" aria-label={group.label}>
      <p className="happ-setng__h" aria-hidden="true">{group.label}</p>
      {group.sections.map(section => <a key={section.id} className="happ-setni" href={settingsHref(section)} aria-current={section.id === model.section ? 'page' : undefined} onClick={follow(model.go, settingsHref(section))}>
        {settingsIcon(section.icon)}<span>{section.label}</span>
      </a>)}
    </div>)}
    {SETTINGS.footer ? <p className="happ-setnav__f">{settingsIcon('check', 14)}{SETTINGS.footer}</p> : null}
  </nav>
}

// banner.settings: the prototype's See how others see you (Your profile only; no person page here yet) and Close settings.
export function SettingsBar() {
  const model = useContext(SettingsContext)
  if (!model) return <p role="note">banner.settings has no settings source</p>
  return <span className="happ-setbar">
    {model.section === 'profile' && <><Tooltip content="See how others see you" side="bottom"><TooltipAnchor><button type="button" className="happ-btn" aria-label="See how others see you" disabled>{settingsIcon('user', 14)}<span className="happ-setbar__al">See how others see you</span></button></TooltipAnchor></Tooltip><span className="happ-setbar__div" aria-hidden="true" /></>}
    <Tooltip content="Close settings (Esc)" side="bottom"><TooltipAnchor><IconButton aria-label="Close settings" aria-keyshortcuts="Escape" variant="ghost" size="sm" className="happ-ib" onClick={model.close}>{settingsIcon('x')}</IconButton></TooltipAnchor></Tooltip>
  </span>
}

// The person's clock and hours, as the prototype's pLocal, profT, profDays, pTenure and profDate work them out.
const hoursOf = (time: string) => Number(time.slice(0, 2)) + Number(time.slice(3)) / 60
const clock = (hours: number) => `${Math.floor(hours) % 12 || 12}:${String(Math.round((hours % 1) * 60)).padStart(2, '0')} ${hours < 12 ? 'AM' : 'PM'}`
const timeWord = (time: string) => { const hour = Number(time.slice(0, 2)), minutes = time.slice(3); return `${hour % 12 || 12}${minutes === '00' ? '' : `:${minutes}`} ${hour < 12 ? 'AM' : 'PM'}` }
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const daysWord = (days: readonly number[]) => [1, 2, 3, 4, 5].every(day => days.includes(day))
  ? ['Mon–Fri', ...[6, 0].filter(day => days.includes(day)).map(day => DAYS[day])].join(', ')
  : [...days].sort().map(day => DAYS[day]).join(', ')
const dateWord = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
function tenure(started: string, now: Date) {
  const months = Math.max(0, Math.round((now.getTime() - Date.parse(`${started}T12:00:00Z`)) / 2629800000))
  return months < 12 ? `${months} mo` : `${Math.floor(months / 12)} yr${months >= 24 ? 's' : ''}`
}
function local(timeZone: string, now: Date) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone, hour12: false, hour: '2-digit', minute: '2-digit', weekday: 'short' }).formatToParts(now).map(part => [part.type, part.value]))
  return { hours: (Number(parts.hour) % 24) + Number(parts.minute) / 60, day: DAYS.indexOf(parts.weekday) }
}
const pct = (hours: number) => `${(Math.max(0, Math.min(24, hours)) / 24 * 100).toFixed(2)}%`

// people.profile on Your profile: the prototype's personHero (photo with its ring, kicker, name, role · organization, status, the
// profile's own controls, the lock note, the day strip, the four tiles) and its Out of office row. Buttons with no service are disabled.
export function ProfileCard() {
  const model = useContext(SettingsContext)
  const [away, setAway] = useState(false)
  if (!model) return <p role="note">people.profile has no person source</p>
  const { account, organization } = model
  const profile = account.profile
  if (!profile) return <p role="note">people.profile has no profile</p>
  const now = new Date()
  const here = local(profile.timeZone, now)
  const from = hoursOf(profile.from), to = hoursOf(profile.to)
  const state = away ? 'away' : profile.days.includes(here.day) && here.hours >= from && here.hours < to ? 'on' : 'off'
  const status = state === 'away' ? 'Out of office' : state === 'on' ? 'Working now' : `Off hours · starts ${timeWord(profile.from)}`
  const tile = (term: string, value: string, note: string, extra?: ReactNode) => <div key={term}><dt>{term}</dt><dd><b>{value}</b>{note ? <span>{note}</span> : null}</dd>{extra}</div>
  return <>
    <header className={`happ-hero is-${state}`} style={{ '--sh': profile.hue } as CSSProperties}>
      <div className="happ-hero__bg" aria-hidden="true" />
      <div className="happ-hero__id">
        <Avatar person={{ initials: account.initials, photo: organization.photo, presence: state === 'on' ? 'online' : state === 'away' ? 'away' : 'offline' }} size={120} ring />
        <div className="happ-hero__t">
          <p className="happ-hero__k">Your profile</p>
          <h1>{account.name}</h1>
          <p className="happ-hero__r">{`${account.role} · ${organization.name}`}</p>
          <p className="happ-hero__st">{settingsIcon(state === 'on' ? 'check' : 'clock', 14)}{status}</p>
        </div>
      </div>
      <div className="happ-hero__acts">
        <button type="button" className="happ-btn" disabled>{settingsIcon('upload', 14)}Change photo</button>
        <button type="button" className="happ-btn" disabled>Remove</button>
        <button type="button" className="happ-btn" disabled>{settingsIcon('layers', 14)}Customize</button>
        <p className="happ-hero__lock">{settingsIcon('lock', 12)}{`Name, role and organization come from ${organization.name}.`}</p>
      </div>
      <div className="happ-hero__day" role="img" aria-label={`Works ${timeWord(profile.from)} to ${timeWord(profile.to)}. It is ${clock(here.hours)} for you.`}>
        <span className="happ-hero__shift" style={{ insetInlineStart: pct(from), inlineSize: pct(to - from) }} />
        <span className="happ-hero__now" style={{ insetInlineStart: pct(here.hours) }}><i>{clock(here.hours)}</i></span>
        {['12a', '6a', '12p', '6p'].map((tick, index) => <span key={tick} className="happ-hero__tk" style={{ insetInlineStart: `${index * 25}%` }}>{tick}</span>)}
      </div>
      <dl className="happ-hero__tiles">
        {tile('Local time', clock(here.hours), profile.timeZone.split('/').pop()!.replace(/_/g, ' '))}
        {tile('Hours', `${timeWord(profile.from)}–${timeWord(profile.to)}`, daysWord(profile.days), <button type="button" className="happ-btn happ-hero__ed" disabled>Edit</button>)}
        {tile('Site', profile.site, profile.team)}
        {tile('Here for', tenure(profile.started, now), `since ${dateWord(profile.started)}, ${profile.started.slice(0, 4)}`)}
      </dl>
    </header>
    <Card className="happ-setcard" role="group" aria-label="Out of office">
      <div className="happ-sr">
        <span className="happ-sr__t"><b id="sl-prof-ooo">Out of office</b><span>People who ask you see that you’re away, and who covers for you.</span></span>
        <span className="happ-sr__c"><input type="checkbox" role="switch" className="happ-sw" aria-labelledby="sl-prof-ooo" checked={away} onChange={event => setAway(event.target.checked)} /></span>
      </div>
    </Card>
  </>
}

interface FormRow { readonly row: string; readonly label: string; readonly says?: string; readonly control: string }

// form.section: the prototype's settings group, its title over a card of rows. profCall is the name Pilot calls you.
export function FormSection({ block }: { readonly block: BlockDefinition }) {
  const model = useContext(SettingsContext)
  const [call, setCall] = useState(model?.account.profile?.call ?? '')
  const rows = (block.options?.rows ?? []) as readonly FormRow[]
  return <section className="happ-sg" aria-labelledby={`sg-${block.id}`}>
    <h2 id={`sg-${block.id}`} className="happ-sg__h">{block.title}</h2>
    <Card className="happ-setcard">
      {rows.map(row => <div key={row.row} className="happ-sr">
        <span className="happ-sr__t"><b id={`sl-${row.row}`}>{row.label}</b>{row.says ? <span>{row.says.replace('{pilotName}', call)}</span> : null}</span>
        <span className="happ-sr__c">{row.control === 'profCall'
          ? <input className="happ-in" aria-labelledby={`sl-${row.row}`} maxLength={40} autoComplete="nickname" value={call} onChange={event => setCall(event.target.value)} />
          : <span role="note">No control {row.control}</span>}</span>
      </div>)}
    </Card>
  </section>
}
