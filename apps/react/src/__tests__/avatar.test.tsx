import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import account from '../../../../tests/fixtures/blocks/account.json'
import { fixtureApi, fixtureRequests, installFixtureBlockData } from '../test-fixture-api'

// One avatar for the person everywhere: the rail's account row, the Banner's account button while the rail is hidden, and the
// account menu's header. After the DES-0008 prototype's .v7-me (avIn: the photo or the initials) with its .v7-medot presence dot.
// The photo and presence are the account's, as the API mock node serves it (tests/fixtures/blocks/account.json). Mirrors AvatarTests in the Blazor lane.
const PHOTO = '/avatars/faces/photo-1611432579699-484f7990b127.webp'
const railAvatar = (container: HTMLElement) => container.querySelector<HTMLElement>('[data-pane="navigation"] .happ-rail__me .hl-avatar')!
const bannerAvatar = (container: HTMLElement) => container.querySelector<HTMLElement>('[data-pane="banner"] .happ-me .hl-avatar')!

async function renderApp() {
  vi.stubEnv('VITE_AUTHORIZATION_FIXTURE', '1')
  const { App } = await import('../App')
  const view = render(<App />)
  await waitFor(() => expect(view.container.querySelector('[data-pane="banner"] nav[aria-label="You are here"]')).not.toBeNull())
  return view
}

beforeEach(() => { window.localStorage.clear(); Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1400 }) })
afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); window.history.replaceState({}, '', '/'); window.localStorage.clear() })

it('takes the photo and presence from the account fixture', () => {
  expect(account.organizations.map(org => [org.id, org.photo ?? null, org.presence])).toEqual([['meridian', PHOTO, 'online'], ['lakeside', null, 'away']])
})

it('renders the rail avatar through the platform component', async () => {
  const { container } = await renderApp()
  expect(container.querySelector('[data-pane="navigation"] .happ-rail__me .hl-avatar')).not.toBeNull()
})

it('renders the hidden-rail Banner avatar through the platform component', async () => {
  const { container } = await renderApp()
  fireEvent.click(within(container.querySelector<HTMLElement>('[data-pane="navigation"]')!).getByRole('button', { name: 'Navigation' }))
  expect(container.querySelector('[data-pane="banner"] .happ-me .hl-avatar')).not.toBeNull()
})

it('renders the account menu through the platform component', async () => {
  const { container } = await renderApp()
  expect(container.querySelector('[data-pane="navigation"] .hl-user-menu .hl-avatar')).not.toBeNull()
})

it('draws the same avatar, photo and presence dot in the rail, the Banner and the account menu', async () => {
  const { container } = await renderApp()
  const rail = railAvatar(container).outerHTML
  expect(railAvatar(container).querySelector('img')).toHaveAttribute('src', PHOTO)
  expect(railAvatar(container).querySelector('img')).toHaveAttribute('alt', '')
  expect(railAvatar(container).querySelector('.hl-avatar__presence')).not.toBeNull()
  expect(railAvatar(container)).toHaveAttribute('data-presence', 'online')
  fireEvent.click(within(container.querySelector<HTMLElement>('[data-pane="navigation"]')!).getByRole('button', { name: 'Navigation' }))
  expect(bannerAvatar(container).outerHTML).toBe(rail)
  fireEvent.click(screen.getByRole('button', { name: 'Morgan Ortiz, account and rail' }))
  expect(screen.getByRole('dialog', { name: 'Account' })).toHaveTextContent('Morgan OrtizFacilities manager · Meridian Campus Group')
  expect(bannerAvatar(container).querySelector('img')).toHaveAttribute('src', PHOTO)
  expect(bannerAvatar(container)).toHaveAttribute('data-presence', 'online')
  expect(bannerAvatar(container).querySelector('.hl-avatar__presence')).not.toBeNull()
})

it('falls back to the initials when the photo fails to load', async () => {
  const { container } = await renderApp()
  fireEvent.error(railAvatar(container).querySelector('img')!)
  expect(railAvatar(container).querySelector('img')).toBeNull()
  expect(railAvatar(container).textContent).toBe('MO')
  expect(railAvatar(container).querySelector('.hl-avatar__presence')).not.toBeNull()
})

it('shows the initials and the away dot in the organization where the person has no photo', async () => {
  const { container } = await renderApp()
  fireEvent.click(container.querySelector('[data-pane="navigation"] .happ-rail__me')!)
  fireEvent.click(screen.getByRole('menuitemradio', { name: 'Lakeside Property Trust' }))
  await waitFor(() => expect(railAvatar(container)).toHaveAttribute('data-presence', 'away'))
  expect(railAvatar(container).querySelector('img')).toBeNull()
  expect(railAvatar(container).textContent).toBe('MO')
  expect(railAvatar(container)).toHaveAttribute('data-presence', 'away')
  expect(railAvatar(container).querySelector('.hl-avatar__presence')).not.toBeNull()
})

it('switches organization through the API: the account menu sends the switch and draws the organization the API set', async () => {
  const { container } = await renderApp()
  fixtureRequests.length = 0
  fireEvent.click(container.querySelector('[data-pane="navigation"] .happ-rail__me')!)
  fireEvent.click(screen.getByRole('menuitemradio', { name: 'Lakeside Property Trust' }))
  await waitFor(() => expect(container.querySelector('[data-pane="navigation"] .happ-rail__tenant')).toHaveTextContent('Lakeside Property Trust'))
  expect(fixtureRequests.map(request => [request.method, request.url, request.body])).toEqual([
    ['PUT', '/api/local-node/account/current-organization', '{"organizationId":"lakeside"}'],
  ])
})

it('opens in the organization the API names as current', async () => {
  const blocks = await import('../blocks/blockData')
  const client = blocks.createMockDataClient('', (await import('../test-fixture-api')).fixtureFetch)
  const data = await client.read()
  blocks.installBlockData({ ...data, account: { ...data.account, currentOrganizationId: 'lakeside' } }, client)
  const { container } = await renderApp()
  expect(container.querySelector('[data-pane="navigation"] .happ-rail__tenant')).toHaveTextContent('Lakeside Property Trust')
})

const tenant = (container: HTMLElement) => container.querySelector('[data-pane="navigation"] .happ-rail__tenant')
function choose(container: HTMLElement, organization: string) {
  fireEvent.click(container.querySelector('[data-pane="navigation"] .happ-rail__me')!)
  fireEvent.click(screen.getByRole('menuitemradio', { name: organization }))
}

it('draws the organization the API set, not the one asked for', async () => {
  const blocks = await import('../blocks/blockData')
  const client = blocks.createMockDataClient('', fixtureApi({ sets: 'meridian' }))
  const data = await client.read()
  blocks.installBlockData({ ...data, account: { ...data.account, currentOrganizationId: 'lakeside' } }, client)
  const { container } = await renderApp()
  choose(container, 'Meridian Campus Group')
  await waitFor(() => expect(tenant(container)).toHaveTextContent('Meridian Campus Group'))
  fireEvent.click(container.querySelector('[data-pane="navigation"] a[href="/tasks"]')!)
  await waitFor(() => expect(window.location.pathname).toBe('/tasks'))
  fixtureRequests.length = 0
  choose(container, 'Lakeside Property Trust')
  // The switch lands home; the API answered with Meridian, so Meridian stays.
  await waitFor(() => expect(window.location.pathname).toBe('/'))
  expect(fixtureRequests.map(request => request.body)).toEqual(['{"organizationId":"lakeside"}'])
  expect(tenant(container)).toHaveTextContent('Meridian Campus Group')
})

it('keeps the organization and says why when the API refuses the switch', async () => {
  await installFixtureBlockData({ switchStatus: 500 })
  const { container } = await renderApp()
  choose(container, 'Lakeside Property Trust')
  const message = await screen.findByText(/^The organization was not switched/)
  expect(message.parentElement!.outerHTML).toBe(
    '<section role="alert"><p>The organization was not switched: PUT /api/local-node/account/current-organization answered 500.</p></section>')
  expect(tenant(container)).toHaveTextContent('Meridian Campus Group')
})

it('keeps the organization and says why when the switch cannot reach the API', async () => {
  await installFixtureBlockData({ unreachable: true })
  const { container } = await renderApp()
  choose(container, 'Lakeside Property Trust')
  expect(await screen.findByText(/^The organization was not switched/)).toHaveTextContent(
    'The organization was not switched: PUT /api/local-node/account/current-organization failed: Failed to fetch.')
  expect(tenant(container)).toHaveTextContent('Meridian Campus Group')
})

async function overlappingSwitches(firstAnswer: number | undefined) {
  let release!: (status: number | undefined) => void
  await installFixtureBlockData({ holdFirst: new Promise(resolve => { release = resolve }) })
  const { container } = await renderApp()
  fireEvent.click(container.querySelector('[data-pane="navigation"] a[href="/tasks"]')!)
  await waitFor(() => expect(window.location.pathname).toBe('/tasks'))
  fixtureRequests.length = 0
  choose(container, 'Lakeside Property Trust')
  choose(container, 'Meridian Campus Group')
  // The later switch lands home; then the earlier one answers.
  await waitFor(() => expect(window.location.pathname).toBe('/'))
  await act(async () => { release(firstAnswer); await new Promise(resolve => setTimeout(resolve, 50)) })
  return container
}

it('keeps the later organization when an earlier switch answers after it', async () => {
  const container = await overlappingSwitches(undefined)
  expect(fixtureRequests.map(request => request.body))
    .toEqual(['{"organizationId":"lakeside"}', '{"organizationId":"meridian"}'])
  expect(tenant(container)).toHaveTextContent('Meridian Campus Group')
})

it('draws no alert when an earlier switch fails after a later one', async () => {
  const container = await overlappingSwitches(500)
  expect(tenant(container)).toHaveTextContent('Meridian Campus Group')
  expect(screen.queryByText(/^The organization was not switched/)).toBeNull()
})

it('keeps the organization and says why when the API never answers the switch', async () => {
  await installFixtureBlockData({ hangs: true, timeout: 50 })
  const { container } = await renderApp()
  choose(container, 'Lakeside Property Trust')
  expect(await screen.findByText(/^The organization was not switched/)).toHaveTextContent(
    'The organization was not switched: PUT /api/local-node/account/current-organization failed: The operation was aborted due to timeout.')
  expect(tenant(container)).toHaveTextContent('Meridian Campus Group')
})

it('says the switch answered no body, naming the request, when the API answers with none', async () => {
  await installFixtureBlockData({ answers: null })
  const { container } = await renderApp()
  choose(container, 'Lakeside Property Trust')
  expect(await screen.findByText(/^The organization was not switched/)).toHaveTextContent(
    'The organization was not switched: PUT /api/local-node/account/current-organization answered no body.')
  expect(tenant(container)).toHaveTextContent('Meridian Campus Group')
})

it('keeps the account the API answered with after a switch', async () => {
  await installFixtureBlockData({ answers: { ...account, name: 'Morgan Ortiz-Lee', currentOrganizationId: 'lakeside' } })
  const { container } = await renderApp()
  choose(container, 'Lakeside Property Trust')
  await waitFor(() => expect(tenant(container)).toHaveTextContent('Lakeside Property Trust'))
  expect(container.querySelector('[data-pane="navigation"] .happ-rail__me')).toHaveTextContent('Morgan Ortiz-Lee')
  expect((await import('../blocks/blockData')).account.name).toBe('Morgan Ortiz-Lee')
})

// The API always names the current organization (a fresh session gets the first); an account that names none opens in its first, as
// Blazor's CurrentOf does: the same rail as when the account names its first organization.
it('opens an account that names no current organization in its first organization', async () => {
  const railWith = async (currentOrganizationId: string | undefined) => {
    const blocks = await import('../blocks/blockData')
    const client = blocks.createMockDataClient('', (await import('../test-fixture-api')).fixtureFetch)
    const data = await client.read()
    const organizations = data.account.organizations.map(org => org.id === 'meridian' ? { ...org, workspaces: ['portfolio'] } : org)
    blocks.installBlockData({ ...data, account: { ...data.account, organizations, currentOrganizationId } }, client)
    const view = await renderApp()
    const links = [...view.container.querySelectorAll('[data-pane="navigation"] a')].map(link => link.getAttribute('href'))
    view.unmount()
    return links
  }
  const named = await railWith('meridian')
  expect(await railWith(undefined)).toEqual(named)
})

it('aborts an earlier switch request when a later switch supersedes it', async () => {
  await overlappingSwitches(undefined)
  expect(fixtureRequests.map(request => request.signal?.aborted)).toEqual([true, false])
})

it('aborts a pending switch request when the app goes away', async () => {
  await installFixtureBlockData({ hangs: true })
  const { container, unmount } = await renderApp()
  fixtureRequests.length = 0
  choose(container, 'Lakeside Property Trust')
  await waitFor(() => expect(fixtureRequests).toHaveLength(1))
  unmount()
  expect(fixtureRequests[0].signal?.aborted).toBe(true)
})

it('does not install or navigate when a switch answers after unmount', async () => {
  const blocks = await import('../blocks/blockData')
  const base = blocks.createMockDataClient('', (await import('../test-fixture-api')).fixtureFetch)
  const data = await base.read()
  let release!: (value: typeof data.account) => void
  const client = { ...base, switchOrganization: () => new Promise<typeof data.account>(resolve => { release = resolve }) }
  blocks.installBlockData(data, client)
  const { container, unmount } = await renderApp()
  fireEvent.click(container.querySelector('[data-pane="navigation"] a[href="/tasks"]')!)
  choose(container, 'Lakeside Property Trust')
  unmount()
  await act(async () => { release({ ...data.account, currentOrganizationId: 'lakeside' }) })
  expect(window.location.pathname).toBe('/tasks')
  expect(blocks.account.currentOrganizationId).toBe('meridian')
})
