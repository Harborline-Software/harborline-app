import { IconButton, Tooltip } from '@harborline-software/ui-react'
import { createContext, useContext } from 'react'
import '../../../../shared/blocks/nav-bar.css'

// The Banner's pane switches: a nav.bar block bound to banner.panes, as in the DES-0008 prototype (banner.panes): the End sidebar,
// then the Layout group with the Bottom panel and the End panel, each an icon button with its pressed state and a tooltip.
// apps/blazor/Blocks/NavBar.razor draws the same; change both or neither.
export type BannerPane = 'end-sidebar' | 'bottom-panel' | 'end-panel'
export interface BannerPanes { readonly open: Readonly<Record<BannerPane, boolean>>; onToggle(pane: BannerPane): void }
export const BannerPanesContext = createContext<BannerPanes | null>(null)

// The prototype's ICONS.details, .pbottom and .pside.
const PANES: readonly (readonly [BannerPane, string, string, string])[] = [
  ['end-sidebar', 'End sidebar', 'the end sidebar', 'M5 4h14v16H5zM8 8h8M8 12h8M8 16h5'],
  ['bottom-panel', 'Bottom panel', 'the bottom panel', 'M4 4h16v16H4zM4 14h16'],
  ['end-panel', 'End panel', 'the end panel', 'M4 4h16v16H4zM14 4v16'],
]

export function NavBar({ bind }: { readonly bind?: readonly string[] }) {
  const panes = useContext(BannerPanesContext)
  if (bind?.join('.') !== 'query.banner.panes' || !panes) return <p role="note">Unsupported nav.bar binding</p>
  const button = ([pane, label, name, d]: (typeof PANES)[number]) => <Tooltip key={pane} content={`${panes.open[pane] ? 'Hide' : 'Show'} ${name}`} side="bottom">
    <IconButton aria-label={label} aria-pressed={panes.open[pane]} variant="ghost" size="sm" onClick={() => panes.onToggle(pane)}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>
    </IconButton>
  </Tooltip>
  return <div className="happ-panes">
    {button(PANES[0])}
    <span className="happ-panes__lay" role="group" aria-label="Layout">{PANES.slice(1).map(button)}</span>
  </div>
}
