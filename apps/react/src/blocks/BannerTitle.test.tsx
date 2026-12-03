import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { BlockRegistry, bannerPage } from './BlockRegistry'
import { BannerTitleContext, type BannerTitleModel } from './BannerTitle'
import snapshot from '../../../../tests/fixtures/banner-title.html?raw'

// The Banner's page title is a banner.title block, as in the prototype's crumbs(). Mirrors BannerTitleTests in the Blazor lane.
const model = (overrides: Partial<BannerTitleModel> = {}): BannerTitleModel => ({
  trail: [{ label: 'Tasks', href: '/tasks' }, { label: 'Replace filter' }], initials: 'T',
  tenant: { mark: 'MC', name: 'Meridian Campus Group' }, go: () => {}, ...overrides,
})
const draw = (value: BannerTitleModel) => render(<BannerTitleContext.Provider value={value}><BlockRegistry page={{ ...bannerPage, blocks: bannerPage.blocks.filter(block => block.kind === 'banner.title') }} /></BannerTitleContext.Provider>)

it('renders the Banner trail with platform Breadcrumb and its leading slot', () => {
  const { container } = draw(model())
  expect(container.querySelector('.hl-breadcrumb .hl-breadcrumb__leading .happ-crumbs__icon')).not.toBeNull()
  expect([...container.querySelectorAll('.hl-breadcrumb__item')].map(item => [item.querySelector('a, [aria-current]')?.tagName, item.textContent]))
    .toEqual([['A', 'Tasks'], ['SPAN', '/Replace filter']])
})

it('draws a record trail: the list as a link, a "/" and the record as the bold current page', () => {
  const go = vi.fn()
  const { container } = draw(model({ go }))
  const nav = screen.getByRole('navigation', { name: 'You are here' })
  expect(nav.querySelector('.happ-crumbs__icon')).toHaveAttribute('data-initials', 'T')
  expect([...nav.querySelectorAll('.hl-breadcrumb__item')].map(item => item.textContent)).toEqual(['Tasks', '/Replace filter'])
  expect(screen.getByRole('link', { name: 'Tasks' })).toHaveAttribute('href', '/tasks')
  expect(screen.getByText('Replace filter')).toHaveAttribute('aria-current', 'page')
  fireEvent.click(screen.getByRole('link', { name: 'Tasks' }))
  expect(go).toHaveBeenCalledWith('/tasks')
  expect(container.querySelector('[data-block-kind="banner.title"]')).not.toBeNull()
})

it('leads with the tenant mark and name, then "/", when the rail is compact', () => {
  draw(model({ trail: [{ label: 'Home' }], initials: null }))
  const nav = screen.getByRole('navigation', { name: 'You are here' })
  expect(nav.querySelector('.hl-breadcrumb__leading')?.textContent).toBe('MCMeridian Campus Group/')
  expect(nav.querySelector('[aria-current=page]')?.textContent).toBe('Home')
})

it('emits the shared banner.title markup', () => {
  const { container } = draw(model())
  const expected = document.createElement('template')
  expected.innerHTML = snapshot.trim()
  expect(container.firstElementChild!.isEqualNode(expected.content.firstElementChild)).toBe(true)
})
