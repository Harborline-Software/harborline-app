import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

// Screen sizes, after the DES-0008 prototype (app.js isPhone, railHtml at <= 640px, banner.panes, panel.back, backRow; v7.css phone
// rules). A phone (<= 640px wide) gets the bottom tab bar in place of the rail, the phone Banner set, and panels as push sheets with a
// Back row. The widths are the prototype's phone (390) and a desktop (1280). Mirrors ScreenSizeTests in the Blazor lane.
const pane = (container: HTMLElement, name: string) => container.querySelector<HTMLElement>(`[data-pane="${name}"]`)
const bannerControls = (container: HTMLElement) => [...pane(container, 'banner')!.querySelectorAll('button')].map(button => button.getAttribute('aria-label') ?? button.textContent)
const setWidth = (width: number) => Object.defineProperty(window, 'innerWidth', { configurable: true, value: width })

async function renderApp(width: number, path = '/') {
  setWidth(width)
  window.history.replaceState({}, '', path)
  vi.stubEnv('VITE_AUTHORIZATION_FIXTURE', '1')
  const { App } = await import('../App')
  const view = render(<App />)
  await waitFor(() => expect(view.container.querySelector('[data-pane="banner"] nav[aria-label="You are here"]')).not.toBeNull())
  return view
}

beforeEach(() => window.localStorage.clear())
afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); window.history.replaceState({}, '', '/'); window.localStorage.clear() })

it('draws the bottom tab bar and the phone Banner at 390px', async () => {
  const { container } = await renderApp(390, '/tasks')
  const rail = pane(container, 'navigation')!.querySelector('nav.happ-rail')!
  expect(rail).toHaveAttribute('data-form', 'phone')
  expect([...rail.children].map(part => part.className)).toEqual(['happ-rail__search', 'happ-rail__items', 'happ-rail__you'])
  expect(within(rail as HTMLElement).getByRole('button', { name: 'Search' })).toBeInTheDocument()
  expect(within(rail as HTMLElement).getByRole('button', { name: 'Create' })).toBeInTheDocument()
  expect([...rail.querySelectorAll('.happ-rail__items a')].map(tab => tab.textContent)).toEqual(['Home', 'Assets', 'Run report', 'Tasks'])
  expect(rail.querySelector('a[aria-current="page"]')).toHaveTextContent('Tasks')
  expect(rail.lastElementChild!.querySelector('button[aria-haspopup="dialog"] .hl-avatar')).not.toBeNull()
  // The prototype's phone Banner: the tenant's mark, the page title, and the End sidebar and End panel switches only.
  expect(pane(container, 'banner')!.querySelector('.happ-crumbs__mark')).toHaveTextContent('MC')
  expect(pane(container, 'banner')!.querySelector('[aria-current="page"]')).toHaveTextContent('Tasks')
  expect(bannerControls(container)).toEqual(['End sidebar', 'End panel'])
})

it('opens the account menu from the tab bar avatar', async () => {
  const { container } = await renderApp(390)
  fireEvent.click(within(pane(container, 'navigation')!).getByRole('button', { name: /Morgan Ortiz/ }))
  expect(screen.getByRole('dialog', { name: 'Account' })).toBeInTheDocument()
})

it('opens a panel as a push sheet with a Back row naming the page', async () => {
  const { container } = await renderApp(390, '/tasks')
  fireEvent.click(within(pane(container, 'banner')!).getByRole('button', { name: 'End panel' }))
  const panel = pane(container, 'end-panel')!
  expect(panel.querySelector('[role=tablist]')).toBeNull()
  fireEvent.click(within(panel).getByRole('button', { name: 'Back to Tasks' }))
  expect(pane(container, 'end-panel')).toBeNull()
})

it('draws the desktop rail at 1280px', async () => {
  const { container } = await renderApp(1280)
  const rail = pane(container, 'navigation')!.querySelector('nav.happ-rail')!
  expect(rail).not.toHaveAttribute('data-form')
  expect([...rail.children].map(part => part.className)).toEqual(['happ-rail__top', 'happ-rail__search', 'happ-rail__items', 'happ-rail__you'])
  expect(bannerControls(container)).toEqual(['End sidebar', 'Bottom panel', 'End panel'])
})

it('switches between the tab bar and the rail as the window crosses 640px', async () => {
  const { container } = await renderApp(1280)
  const form = () => pane(container, 'navigation')!.querySelector('nav.happ-rail')!.getAttribute('data-form')
  act(() => { setWidth(640); window.dispatchEvent(new Event('resize')) })
  expect(form()).toBe('phone')
  act(() => { setWidth(641); window.dispatchEvent(new Event('resize')) })
  expect(form()).toBeNull()
})
