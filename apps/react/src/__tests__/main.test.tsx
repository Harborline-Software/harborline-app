import { screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { fixtureFetch } from '../test-fixture-api'

// main.tsx boots the shell: it reads the pages, the settings catalogue and the account from the API mock node, then draws the shell.
// While the read is pending it draws the platform loading state, and a read or install that fails draws an alert naming the request,
// never a blank page. The Blazor lane's Boot.razor draws the same two screens through the same platform components (BootTests).
// vi.resetModules gives a fresh main and blockData per test.
beforeEach(() => {
  vi.stubEnv('VITE_AUTHORIZATION_FIXTURE', '1')
  vi.resetModules()
  document.body.append(Object.assign(document.createElement('div'), { id: 'root' }))
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
  document.getElementById('root')?.remove()
})

it('draws the loading state while the API has not answered', async () => {
  vi.spyOn(globalThis, 'fetch').mockImplementation(() => new Promise<Response>(() => undefined))
  await import('../main')
  const status = await screen.findByRole('status')
  expect(status).toHaveAttribute('aria-label', 'Loading the app’s pages')
  expect(status).toHaveClass('hl-loading-state', 'hl-loading-state--page')
  expect(status).toHaveTextContent('Loading the app’s pages')
})

it('draws an alert naming the request when the API answers with no body', async () => {
  vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) =>
    String(input).endsWith('/api/local-node/account') ? Promise.resolve(Response.json(null)) : fixtureFetch(input, init))
  await import('../main')
  const alert = await screen.findByRole('alert')
  expect(alert).toHaveClass('hl-empty-state', 'hl-empty-state--informational')
  expect(alert.querySelector('.hl-empty-state__title')).toHaveTextContent('The app could not load its pages')
  expect(alert.querySelector('.hl-empty-state__description')).toHaveTextContent(
    'GET /api/local-node/account answered no body. Start the API node in mock mode, then reload.')
})
