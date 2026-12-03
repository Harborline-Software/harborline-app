import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import account from '../../../../shared/blocks/account.json'
import { Avatar } from '../blocks/NavRail'

it('applies the ring only when requested, independently of size', () => {
  const { container, rerender } = render(<Avatar person={{ initials: 'MO' }} ring />)
  expect(container.querySelector('.hl-avatar')).toHaveClass('happ-av--ring')
  rerender(<Avatar person={{ initials: 'MO' }} size={120} />)
  expect(container.querySelector('.hl-avatar')).not.toHaveClass('happ-av--ring')
})

// One avatar for the person everywhere: the rail's account row, the Banner's account button while the rail is hidden, and the
// account menu's header. After the DES-0008 prototype's .v7-me (avIn: the photo or the initials) with its .v7-medot presence dot.
// The photo and presence are the account fixture's. Mirrors AvatarTests in the Blazor lane.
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
  fireEvent.click(container.querySelector('[data-pane="navigation"] .happ-rail__me button')!)
  fireEvent.click(screen.getByRole('radio', { name: 'Lakeside Property Trust' }))
  expect(railAvatar(container).querySelector('img')).toBeNull()
  expect(railAvatar(container).textContent).toBe('MO')
  expect(railAvatar(container)).toHaveAttribute('data-presence', 'away')
  expect(railAvatar(container).querySelector('.hl-avatar__presence')).not.toBeNull()
})
