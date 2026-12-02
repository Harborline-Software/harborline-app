import { IconButton } from '@harborline-software/ui-react'
import { createContext, useContext, type ComponentProps, type ReactNode } from 'react'
import { Account, NavRailContext, useMenu } from './NavRail'
import { SettingsBar } from './Settings'
import '../../../../shared/blocks/nav-bar.css'

// The nav.bar block: the controls in a pane's bar, by binding, as in the DES-0008 prototype.
//   banner.lead   while the rail is hidden: the rail switch, Search and Create
//   banner.needs  while the rail is hidden: Needs you, with its count
//   banner.panes  the End sidebar, Bottom panel and End panel switches
//   banner.you    while the rail is hidden: the account avatar and its menu
//   panel.tabs    the End panel's tab strip: add, one tab per open panel, and the panel's close
//   panel.back    on a phone, a push sheet's Back row naming the page it goes back to
//   banner.settings  while Settings is open: See how others see you and Close settings
// Tooltips are the prototype's data-tip bubbles, drawn by shared/blocks/nav-bar.css: the platform Tooltip's content collapses to
// its trigger's width and restyles the button it wraps (see the T-1311 report). apps/blazor/Blocks/NavBar.razor draws the same.
export type BannerPane = 'end-sidebar' | 'bottom-panel' | 'end-panel'
/** The pane switches' source; phone drops the Bottom panel switch, as the prototype does at 640px and below. */
export interface BannerPanes { readonly open: Readonly<Record<BannerPane, boolean>>; readonly phone?: boolean; onToggle(pane: BannerPane): void }
export const BannerPanesContext = createContext<BannerPanes | null>(null)

export interface PanelTab { readonly id: string; readonly label: string; readonly icon: string }
export interface PanelTabs {
  readonly tabs: readonly PanelTab[]; readonly current: string | null; readonly addable: readonly PanelTab[]
  onSelect(id: string): void; onAdd(id: string): void; onClose(id: string): void; onClosePanel(): void
}
export const PanelTabsContext = createContext<PanelTabs | null>(null)
/** panel.back's source on a phone: the page a push sheet goes back to, and what Back does. */
export interface PanelBack { readonly label: string; onBack(): void }
export const PanelBackContext = createContext<PanelBack | null>(null)

// The prototype's ICONS (app.js).
export const ICONS = {
  sidebar: 'M4 4h16v16H4zM9 4v16', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-5-5', plus: 'M12 5v14M5 12h14',
  inbox: 'M3 13l3-8h12l3 8v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM3 13h5l1 3h6l1-3h5', details: 'M5 4h14v16H5zM8 8h8M8 12h8M8 16h5',
  pbottom: 'M4 4h16v16H4zM4 14h16', pside: 'M4 4h16v16H4zM14 4v16', x: 'M6 6l12 12M18 6L6 18',
  spark: 'M12 3c.7 4.6 3.4 7.3 8 8-4.6.7-7.3 3.4-8 8-.7-4.6-3.4-7.3-8-8 4.6-.7 7.3-3.4 8-8zM19 3v3M17.5 4.5h3',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v6M12 7.5v.01', list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
} as const
export const ic = (name: keyof typeof ICONS | string, size = 16) =>
  <svg className="happ-ic" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true"><path d={ICONS[name as keyof typeof ICONS] ?? ICONS.list} /></svg>

// The prototype's banner.panes: each switch's name, its tooltip (shown or hidden) and its shortcut.
const PANES: readonly (readonly [BannerPane, string, (on: boolean) => string, string, keyof typeof ICONS])[] = [
  ['end-sidebar', 'End sidebar', () => 'Toggle end sidebar (Ctrl+Shift+B)', 'Control+Shift+B', 'details'],
  ['bottom-panel', 'Bottom panel', on => `${on ? 'Hide' : 'Show'} the bottom panel (Ctrl+J)`, 'Control+J', 'pbottom'],
  ['end-panel', 'End panel', on => `${on ? 'Hide' : 'Show'} the end panel (Ctrl+Alt+B)`, 'Control+Alt+B', 'pside'],
]

const IB = ({ label, tip, children, ...rest }: { readonly label: string; readonly tip?: string; readonly children: ReactNode } & Omit<ComponentProps<typeof IconButton>, 'aria-label' | 'children'>) =>
  <IconButton aria-label={label} data-tip={tip} variant="ghost" size="sm" className="happ-ib" {...rest}>{children}</IconButton>

export function NavBar({ bind }: { readonly bind?: readonly string[] }) {
  switch (bind?.join('.')) {
    case 'query.banner.lead': return <Lead />
    case 'query.banner.needs': return <IB label="Needs you" tip="Needs you" disabled>{ic('inbox')}</IB>
    case 'query.banner.panes': return <Panes />
    case 'query.banner.you': return <span className="happ-topme"><Account banner /></span>
    case 'query.panel.tabs': return <Tabs />
    case 'query.panel.back': return <Back />
    case 'query.banner.settings': return <SettingsBar />
    default: return <p role="note">Unsupported nav.bar binding</p>
  }
}

function Lead() {
  const rail = useContext(NavRailContext)
  if (!rail) return <p role="note">banner.lead has no rail source</p>
  return <span className="happ-lead">
    <IB label="Navigation" tip="Show the rail" aria-pressed={rail.shown} onClick={() => rail.onShownChange(true)}>{ic('sidebar')}</IB>
    <IB label="Search" tip={'Search, ask Pilot or message\nCtrl K'} aria-keyshortcuts="Control+K" disabled>{ic('search')}</IB>
    <IB label="Create" tip="Create" disabled>{ic('plus')}</IB>
  </span>
}

function Panes() {
  const panes = useContext(BannerPanesContext)
  if (!panes) return <p role="note">banner.panes has no pane source</p>
  const button = ([pane, label, tip, keys, icon]: (typeof PANES)[number]) =>
    <IB key={pane} label={label} tip={tip(panes.open[pane])} aria-keyshortcuts={keys} aria-pressed={panes.open[pane]} onClick={() => panes.onToggle(pane)}>{ic(icon)}</IB>
  return <span className="happ-panes">
    {button(PANES[0])}
    <span className="happ-panes__lay" role="group" aria-label="Layout">{PANES.slice(panes.phone ? 2 : 1).map(button)}</span>
  </span>
}

// The prototype's backRow: on a phone a panel is a push sheet, headed by Back and the name of the page under it.
function Back() {
  const back = useContext(PanelBackContext)
  if (!back) return <p role="note">panel.back has no source</p>
  return <div className="happ-backrow"><button type="button" className="happ-back" aria-label={`Back to ${back.label}`} onClick={back.onBack}><span aria-hidden="true">‹</span><span>{back.label}</span></button></div>
}

// The prototype's panelTabs: an add button with its "Open a surface" menu, the open panels as tabs, and the panel's close.
function Tabs() {
  const model = useContext(PanelTabsContext)
  const { open: adding, setOpen: setAdding, trigger, onKeyDown, scrim } = useMenu()
  // Nothing left to add closes the menu, whose trigger is then disabled; it stays closed when something returns.
  if (adding && model?.addable.length === 0) setAdding(false)
  if (!model) return <p role="note">panel.tabs has no panel source</p>
  return <div className="happ-strip">
    <span className="happ-strip__add" onKeyDown={onKeyDown}>
      <IB ref={trigger} label="Open a surface" tip="Open a surface" aria-haspopup="menu" aria-expanded={adding} disabled={model.addable.length === 0} onClick={() => setAdding(!adding)}>{ic('plus')}</IB>
      {scrim}
      {adding && <div className="happ-strip__menu" role="menu" aria-label="Open a surface">
        {model.addable.map(tab => <button key={tab.id} type="button" role="menuitem" onClick={() => { setAdding(false); model.onAdd(tab.id) }}>{ic(tab.icon)}<span>{tab.label}</span></button>)}
      </div>}
    </span>
    <div className="happ-tabs" role="tablist" aria-label="Open tabs">
      {model.tabs.map(tab => <div key={tab.id} className={`happ-tab${tab.id === model.current ? ' is-on' : ''}`}>
        <button type="button" className="happ-tab__btn" role="tab" aria-selected={tab.id === model.current} onClick={() => model.onSelect(tab.id)}>{ic(tab.icon, 14)}<span className="happ-tab__label">{tab.label}</span></button>
        <button type="button" className="happ-tab__x" aria-label={`Close ${tab.label}`} onClick={() => model.onClose(tab.id)}>{ic('x', 12)}</button>
      </div>)}
    </div>
    <IB label="Close the end panel" className="happ-ib happ-strip__close" onClick={model.onClosePanel}>{ic('x', 14)}</IB>
  </div>
}
