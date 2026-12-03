import { screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { fixtureFetch } from '../test-fixture-api'

// main.tsx boots the shell: it reads the pages, the settings catalogue and the account from the API mock node, then draws the shell.
// While the read is pending it draws the platform loading state, and a read or install that fails draws an alert naming the request,
// never a blank page. vi.resetModules gives a fresh main and blockData per test.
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
  expect(await screen.findByRole('status')).toHaveTextContent('Loading the app’s pages')
})

it('draws an alert naming the request when the API answers with no body', async () => {
  vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) =>
    String(input).endsWith('/api/local-node/account') ? Promise.resolve(Response.json(null)) : fixtureFetch(input, init))
  await import('../main')
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'GET /api/local-node/account answered no body. Start the API node in mock mode, then reload.')
})
