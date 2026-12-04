import '@testing-library/jest-dom/vitest'

// jsdom does not implement the top layer; expose an opened manual popover to accessibility queries.
if (!HTMLElement.prototype.showPopover) HTMLElement.prototype.showPopover = function () { this.removeAttribute('popover') }
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach } from 'vitest'
import { installFixtureBlockData } from './test-fixture-api'

// With `globals: false`, testing-library cannot register its automatic afterEach cleanup;
// register it explicitly so each test starts from an empty document.
afterEach(cleanup)

if (window.matchMedia === undefined) {
  window.matchMedia = (query: string): MediaQueryList => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  })
}

// The shell's pages, settings catalogue and account come from the API mock node; tests install them from tests/fixtures/blocks through
// the production client before each test. A test that resets modules gets a fresh blockData module, installed here too.
beforeEach(() => installFixtureBlockData())
