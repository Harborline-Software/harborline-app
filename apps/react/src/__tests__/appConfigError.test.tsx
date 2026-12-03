import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

// Ticket 153 review: an unconfigured production bundle used to throw during bundle
// evaluation — before React mounted — leaving a white page with a console-only error.
// The failure must stay loud but land ON SCREEN. vi.resetModules gives a fresh blockData
// module, so nothing is installed: the screen must not need the API's pages.
describe('App configuration-error surface', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
    vi.resetModules()
    document.getElementById('root')?.remove()
  })

  it('renders a visible configuration-error screen instead of crashing before mount', async () => {
    vi.stubEnv('VITE_AUTHORIZATION_API_ORIGIN', '')
    vi.stubEnv('VITE_AUTHORIZATION_FIXTURE', '')
    vi.resetModules()

    // Importing App evaluates the module-scope client creation with the stubbed (empty) env —
    // the exact moment the old code threw pre-mount. It must import AND render.
    const { App } = await import('../App')
    render(<App />)

    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('Authorization admin is not configured')
    expect(alert).toHaveTextContent(/VITE_AUTHORIZATION_API_ORIGIN/)
  })

  it('boots an unconfigured bundle to the configuration-error screen without reading any page', async () => {
    vi.stubEnv('VITE_AUTHORIZATION_API_ORIGIN', '')
    vi.stubEnv('VITE_AUTHORIZATION_FIXTURE', '')
    vi.resetModules()
    const fetch = vi.spyOn(globalThis, 'fetch')
    document.body.append(Object.assign(document.createElement('div'), { id: 'root' }))

    await import('../main')

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Authorization admin is not configured')
    expect(alert).toHaveTextContent(/VITE_AUTHORIZATION_API_ORIGIN/)
    expect(fetch).not.toHaveBeenCalled()
  })
})
