import { render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { BlockRegistry, bannerPage } from './BlockRegistry'
import { BannerTitleContext } from './NavShortcuts'

// The Banner's page title is a nav.shortcuts block bound to banner.title, as in the prototype. Mirrors NavShortcutsTests in the Blazor lane.
const trail = (container: HTMLElement) => [...container.querySelectorAll('[data-pane="banner"] nav[aria-label="Breadcrumb"] li')].map(item => item.textContent)

it('draws a record trail: the list as a muted link, then the record as the bold current item', () => {
  const { container } = render(<BannerTitleContext.Provider value={[{ id: 'assets', label: 'Assets' }, { label: 'Lighting panel 01, 3.10 Corridor' }]}>
    <BlockRegistry page={bannerPage} />
  </BannerTitleContext.Provider>)
  expect(container.querySelector('[data-block-kind="nav.shortcuts"] .happ-crumbs__icon')).toHaveAttribute('data-initials', 'A')
  expect(screen.getByRole('link', { name: 'Assets' })).toHaveAttribute('href', '?item=assets')
  const current = within(screen.getByRole('navigation', { name: 'Breadcrumb' })).getByText('Lighting panel 01, 3.10 Corridor')
  expect(current).toHaveAttribute('aria-current', 'page')
  expect(current).toHaveClass('hl-breadcrumb__text--current')
})

afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); window.history.replaceState({}, '', '/') })
it.each([['tasks', 'Tasks'], ['home', 'Home']])('starts the %s breadcrumb with the page alone: no product or workspace name', async (item, label) => {
  vi.stubEnv('VITE_AUTHORIZATION_FIXTURE', '1')
  window.history.replaceState({}, '', `/?item=${item}`)
  const { App } = await import('../App')
  const { container } = render(<App />)
  await waitFor(() => expect(trail(container)).toEqual([label]))
  const banner = container.querySelector('[data-pane="banner"]')!
  expect([...banner.querySelectorAll('[data-block-kind]')].map(block => block.getAttribute('data-block-kind'))).toEqual(['nav.shortcuts', 'nav.bar'])
  expect(banner.querySelector('.happ-crumbs__icon')).toHaveAttribute('data-initials', label[0])
  for (const text of ['Harborline', 'Campus', 'Portfolio', '/']) expect(banner.querySelector('nav')!.textContent).not.toContain(text)
})
