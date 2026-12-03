import { expect, it, vi } from 'vitest'
import { createMockDataClient } from './blockData'
import { fixtureApi, fixtureFetch } from '../test-fixture-api'

// The app reads its pages, the settings catalogue and the account from the API mock node (harborline-api #538's routes), and switches
// organization there. Expected values are literals from the routes and tests/fixtures/blocks. Mirrors MockDataClientTests in the Blazor lane.
it('reads every page the app draws, the settings catalogue and the account from the API', async () => {
  const fetcher = vi.fn(fixtureFetch)
  const data = await createMockDataClient('http://node.test', fetcher).read()
  expect(fetcher.mock.calls.map(([url]) => String(url)).sort()).toEqual([
    'http://node.test/api/local-node/account',
    'http://node.test/api/local-node/pages/banner',
    'http://node.test/api/local-node/pages/empty-pane',
    'http://node.test/api/local-node/pages/end-panel',
    'http://node.test/api/local-node/pages/end-sidebar',
    'http://node.test/api/local-node/pages/navigation',
    'http://node.test/api/local-node/pages/not-found',
    'http://node.test/api/local-node/pages/settings',
    'http://node.test/api/local-node/pages/settings-navigation',
    'http://node.test/api/local-node/pages/settings.profile',
    'http://node.test/api/local-node/pages/settings.section',
    'http://node.test/api/local-node/pages/todo.list',
    'http://node.test/api/local-node/pages/todo.record',
  ])
  expect(data.pages['todo.list'].many).toBe('Tasks')
  expect(data.pages['todo.list'].records).toHaveLength(5)
  expect(data.pages['end-sidebar'].blocks.map(block => block.id)).toEqual(['back', 'surfaces'])
  expect(data.settings.label).toBe('Settings')
  expect(data.settings.footer).toBeUndefined()
  expect(data.account.name).toBe('Morgan Ortiz')
  expect(data.account.currentOrganizationId).toBe('meridian')
})

it('switches organization through the API and answers with the account it set', async () => {
  const fetcher = vi.fn(fixtureFetch)
  const account = await createMockDataClient('', fetcher).switchOrganization('lakeside')
  const [url, init] = fetcher.mock.calls[0]
  expect(String(url)).toBe('/api/local-node/account/current-organization')
  expect(init?.method).toBe('PUT')
  expect(init?.body).toBe('{"organizationId":"lakeside"}')
  expect(account.currentOrganizationId).toBe('lakeside')
})

it('refuses a page the API does not serve, naming it', async () => {
  const missing = (input: RequestInfo | URL, init?: RequestInit) =>
    String(input).endsWith('/pages/end-sidebar') ? Promise.resolve(Response.json({ code: 'mock-data.page.not_found' }, { status: 404 })) : fixtureFetch(input, init)
  await expect(createMockDataClient('', missing).read()).rejects.toThrow('GET /api/local-node/pages/end-sidebar answered 404')
})

it('names the request when the API cannot be reached', async () => {
  await expect(createMockDataClient('', fixtureApi({ unreachable: true })).switchOrganization('lakeside'))
    .rejects.toThrow('PUT /api/local-node/account/current-organization failed: Failed to fetch')
})

it('names the request when its response is not JSON', async () => {
  const client = createMockDataClient('', async () => new Response(null, { status: 204 }))
  await expect(client.switchOrganization('lakeside')).rejects.toThrow('PUT /api/local-node/account/current-organization answered a body that is not JSON')
})

it('names the request when the API does not answer in time', async () => {
  await expect(createMockDataClient('', fixtureApi({ hangs: true }), 50).switchOrganization('lakeside'))
    .rejects.toThrow('PUT /api/local-node/account/current-organization failed: The operation was aborted due to timeout')
})
