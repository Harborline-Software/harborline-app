import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { BlockRegistry, bannerPage } from './BlockRegistry'
import { BannerTitleContext, type BannerTitleModel } from './BannerTitle'

// The Banner's page title is a banner.title block, as in the prototype's crumbs(). Mirrors BannerTitleTests in the Blazor lane.
const model = (overrides: Partial<BannerTitleModel> = {}): BannerTitleModel => ({
  trail: [{ label: 'Tasks', href: '/tasks' }, { label: 'Replace filter' }], initials: 'T',
  tenant: { mark: 'MC', name: 'Meridian Campus Group' }, go: () => {}, ...overrides,
})
const draw = (value: BannerTitleModel) => render(<BannerTitleContext.Provider value={value}><BlockRegistry page={{ ...bannerPage, blocks: bannerPage.blocks.filter(block => block.kind === 'banner.title') }} /></BannerTitleContext.Provider>)

it('draws a record trail: the list as a link, a "/" and the record as the bold current page', () => {
  const go = vi.fn()
  const { container } = draw(model({ go }))
  const nav = screen.getByRole('navigation', { name: 'You are here' })
  expect(nav.querySelector('.happ-crumbs__icon')).toHaveAttribute('data-initials', 'T')
  expect([...nav.children].map(child => [child.className, child.textContent])).toEqual([
    ['happ-crumbs__icon', ''], ['happ-crumbs__step', 'Tasks'], ['happ-crumbs__sep', '/'], ['happ-crumbs__step', 'Replace filter'],
  ])
  expect(screen.getByRole('link', { name: 'Tasks' })).toHaveAttribute('href', '/tasks')
  expect(screen.getByText('Replace filter')).toHaveAttribute('aria-current', 'page')
  fireEvent.click(screen.getByRole('link', { name: 'Tasks' }))
  expect(go).toHaveBeenCalledWith('/tasks')
  expect(container.querySelector('[data-block-kind="banner.title"]')).not.toBeNull()
})

it('leads with the tenant mark and name, then "/", when the rail is compact', () => {
  draw(model({ trail: [{ label: 'Home' }], initials: null }))
  expect([...screen.getByRole('navigation', { name: 'You are here' }).children].map(child => [child.className, child.textContent])).toEqual([
    ['happ-crumbs__mark', 'MC'], ['happ-crumbs__tenant', 'Meridian Campus Group'], ['happ-crumbs__sep', '/'], ['happ-crumbs__step', 'Home'],
  ])
})
