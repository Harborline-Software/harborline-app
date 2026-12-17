# Block parity snapshots

Each `.html` file here is the markup both hosts must emit for one block page state. `apps/react/src/blocks/BlockParity.test.tsx` and `tests/Harborline.App.Blazor.Tests/BlockParityTests.cs` render the same page in their own host and compare it with the same file.

## How the files were produced

None of these files was captured from a running host. They were composed by hand or by a local script, before either parity test had run against them, from these sources:

- `hl-*` markup: the platform components at pin `43a8125de921aca01c9b2876394819207f8b7e69` (`Page`, `Card`, `EmptyState`, `SegmentedControl`, `IconButton`, `Tooltip`, `Tabs`, `Avatar`, in ui-react and ui-blazor).
- Copy and icon paths: the DES-0008 Harness v7 prototype (`designs/DES-0008-chrome/supporting/harness-v7/app.js` in harborline-control) and the settings catalogue `tests/fixtures/blocks/pages/settings.json`.
- Records, places, people and the account: the fixture API data under `tests/fixtures/blocks` (`account.json` and `pages/*.json`).

Some parts have no source outside this repository's app code, and were read from `apps/react/src/blocks` and `apps/blazor/Blocks`: the `data-block-id` and `data-block-kind` wrappers, every `happ-*` class and the element structure around it, the tooltip and `TooltipAnchor` span nesting, the ` | ` row text, `Nothing below this place.`, the `route.not_found` refusal text and the `isn’t built in this version` text. For those parts the snapshot holds the two hosts to each other, not to an independent design.

## Per file

| File | State | Produced by | Edits after first composition |
| --- | --- | --- | --- |
| `list-root.html` | Tasks list at the tree roots | Hand-composed in one shell command with the next six | `dir="ltr"` removed from the segmented control after the first Blazor run (see below); CRLF to LF |
| `list-place.html` | Tasks list at a leaf `loc` place (North Campus › North Hall) | Same command | Same |
| `record.html` | One task record (task-3) | Same command | CRLF to LF |
| `not-found.html` | Route refusal for `/nowhere` | Same command | CRLF to LF |
| `settings-section.html` | A settings section page (Notifications) | Same command | CRLF to LF |
| `empty-pane.html` | An empty pane | Same command | CRLF to LF |
| `views-switch.html` | A `layout.views` block with two views | Same command | `dir="ltr"` removed, as for `list-root`; CRLF to LF |
| `list-sys-place.html` | Tasks list at a `sys` place (HVAC) | Hand-composed | None |
| `list-loc-branch.html` | Tasks list at a non-leaf `loc` place (North Campus) | Hand-composed | None |
| `settings-sections.html` | `nav.shortcuts` bound to `query.settings.sections`, Notifications current | Local script (`compose2.py`, kept with the local receipts) | None |
| `profile.html` | `people.profile` at 2026-11-24 16:50 UTC (11:50 AM in New York) | Same script | None |
| `banner-lead.html` | `nav.bar` `banner.lead`, rail hidden | Same script | None |
| `banner-needs.html` | `nav.bar` `banner.needs` | Same script | None |
| `banner-panes.html` | `nav.bar` `banner.panes`, every pane closed | Same script | None |
| `banner-settings.html` | `nav.bar` `banner.settings` on Your profile | Same script | None |
| `panel-back.html` | `nav.bar` `panel.back` back to Tasks | Same script | None |
| `panel-tabs-slots.html` | `panel.tabs` leading and trailing slots only | Same script | None |

The `dir="ltr"` removal followed the first Blazor run, which showed that Blazor's SegmentedControl writes no `dir` unless the caller passes `Direction`. Both tests assert each host's own `dir`, `data-hl-direction` and `data-hl-option` values and then set them aside; that difference is an open parity gap, not a match. The ten files added later matched both hosts on their first run.

Files are LF, one line each, with no whitespace between elements.
