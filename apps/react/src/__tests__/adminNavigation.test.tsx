import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import adminNavigation from '../../../../tests/fixtures/admin-navigation.json'
import navigationWithoutAdmin from '../../../../tests/fixtures/configuration-navigation-without-operate.json'

// The Authorization Admin page is gated like the configuration pages: it exists only when the active navigation offers
// admin-authorization. A loaded declaration offers it only by listing it; with no declaration the built-in navigation
// offers it. The React twin of AdminNavigationTests in the Blazor lane.

const media = window.matchMedia
const NOT_CONFIGURED = { configured: false, pack: null }
const ADMIN_READS = ['/api/local-node/authorization/capability-definitions', '/api/local-node/authorization/standing-catalogue']

beforeEach(() => { window.localStorage.clear(); Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1400 }) })
afterEach(() => {
  vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.resetModules(); window.matchMedia = media
  window.history.replaceState(null, '', '/')
})

async function mount(declaration: unknown, address: string, hold?: Promise<void>) {
  window.history.replaceState(null, '', address)
  vi.stubEnv('VITE_FORMS_FIXTURE', '1')
  vi.stubEnv('VITE_AUTHORIZATION_API_ORIGIN', 'http://127.0.0.1:7322')
  window.matchMedia = query => ({ ...media(query), matches: !query.includes('max-width') })
  const request = vi.fn(async (input: RequestInfo | URL) => {
    const path = String(input)
    if (path.endsWith('/navigation/workspaces')) {
      await hold
      return new Response(JSON.stringify(declaration), { status: 200 })
    }
    return new Response(JSON.stringify([]), { status: 200 })
  })
  vi.stubGlobal('fetch', request)
  const { App } = await import('../App')
  const result = render(<App />)
  const sentAdminRead = () => request.mock.calls.some(([input]) => ADMIN_READS.some(path => String(input).endsWith(path)))
  return { result, request, sentAdminRead }
}

const menuItems = () => {
  fireEvent.click(screen.getByRole('button', { name: /Morgan Ortiz/ }))
  const items = [...screen.getByRole('dialog', { name: 'Account' }).querySelectorAll('.hl-user-menu__item > span > span')].map(item => item.textContent)
  fireEvent.click(screen.getByRole('button', { name: /Morgan Ortiz/ }))
  return items
}
const settingsGroups = (container: HTMLElement) => {
  fireEvent.keyDown(window, { key: ',', ctrlKey: true })
  return [...container.querySelectorAll('[data-pane="navigation"] [role=group]')].map(group => group.getAttribute('aria-label'))
}

it('a direct visit to the admin address sends no admin request when the declaration does not list it', async () => {
  let release = () => {}
  const hold = new Promise<void>(resolve => { release = resolve })
  const { result, sentAdminRead } = await mount(navigationWithoutAdmin, '/admin-authorization', hold)

  // The declaration is still loading: the page has not mounted, so it has sent nothing.
  await waitFor(() => expect(result.container.querySelector('[data-pane="main"] .happ-page')).toHaveAttribute('aria-busy', 'true'))
  expect(sentAdminRead()).toBe(false)
  release()
  await waitFor(() => expect(result.container.textContent).toContain('Not found'))
  expect(sentAdminRead()).toBe(false)
})

it('a direct visit to the admin address mounts the page when the declaration lists it', async () => {
  const { result, request } = await mount(adminNavigation, '/admin-authorization')

  await waitFor(() => expect(request.mock.calls.some(([input]) => String(input).endsWith('/api/local-node/authorization/capability-definitions'))).toBe(true))
  expect(result.container.textContent).not.toContain('Not found')
})

it('with no declaration the built-in navigation still offers the admin page', async () => {
  const { result, request } = await mount(NOT_CONFIGURED, '/admin-authorization')

  await waitFor(() => expect(request.mock.calls.some(([input]) => String(input).endsWith('/api/local-node/authorization/capability-definitions'))).toBe(true))
  expect(result.container.textContent).not.toContain('Not found')
  expect(menuItems()).toContain('Admin settings')
  expect(settingsGroups(result.container)).toContain('Organization')
})

it('the admin settings link is absent when the declaration does not list the admin page', async () => {
  const { result } = await mount(navigationWithoutAdmin, '/')
  await waitFor(() => expect(result.container.textContent).toContain('Holders'))

  expect(menuItems()).not.toContain('Admin settings')
  expect(settingsGroups(result.container)).toEqual(['You', 'Workspace', 'Help'])
  expect(result.container.innerHTML).not.toContain('/admin-authorization')
})

it('the admin settings link is present when the declaration lists the admin page', async () => {
  const { result } = await mount(adminNavigation, '/')
  await waitFor(() => expect(result.container.textContent).toContain('Holders'))

  expect(menuItems()).toContain('Admin settings')
  expect(settingsGroups(result.container)).toEqual(['You', 'Workspace', 'Help', 'Organization'])
  expect(screen.getByRole('link', { name: 'Admin settings' })).toHaveAttribute('href', '/admin-authorization')
})
