// Test-only stand-in for the API mock node's block data routes (harborline-api apps/local-node-host/MockData), serving
// tests/fixtures/blocks: pages/<id>.json, the settings catalogue as pages/settings.json, and account.json. The account answers with the
// first organization current, as the node does for a fresh session; a switch answers with the one it set (sets: another one, whatever
// was asked), or with switchStatus, or never arrives (unreachable). holdFirst holds the first switch's answer until it settles: undefined
// answers as usual, a status answers with that failure. hangs: a switch never answers (until its signal aborts). timeout: the installed
// client's timeout. answers: a switch answers 200 with this body as it is (null: no body). Every request is recorded with its abort signal. Mirrors FixtureApi in the Blazor lane's tests.
// Stryker disable next-line all: Vite resolves import.meta.glob's pattern at build time, so a mutated argument does not parse.
const files = import.meta.glob<{ readonly default: unknown }>('../../../tests/fixtures/blocks/**/*.json', { eager: true })
const fixture = (name: string) => files[`../../../tests/fixtures/blocks/${name}.json`]?.default

export interface FixtureRequest { readonly method: string; readonly url: string; readonly body?: string; readonly signal?: AbortSignal }
export const fixtureRequests: FixtureRequest[] = []

export interface FixtureOptions {
  readonly sets?: string; readonly switchStatus?: number; readonly unreachable?: boolean; readonly holdFirst?: Promise<number | undefined>
  readonly hangs?: boolean; readonly timeout?: number; readonly answers?: unknown
}

export const fixtureFetch = fixtureApi()

/** A fetch over the fixtures that answers a switch as the options say. */
export function fixtureApi(options: FixtureOptions = {}) {
  let switches = 0
  return async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
    fixtureResponse(options, input, init, () => ++switches === 1)
}

async function fixtureResponse(options: FixtureOptions, input: RequestInfo | URL, init: RequestInit | undefined, first: () => boolean): Promise<Response> {
  const url = String(input)
  const method = init?.method ?? 'GET'
  const body = typeof init?.body === 'string' ? init.body : undefined
  fixtureRequests.push({ method, url, body, signal: init?.signal ?? undefined })
  const path = url.replace(/^.*\/api\/local-node\//, '')
  const account = fixture('account') as { readonly organizations: readonly { readonly id: string }[] }
  if (method === 'GET' && path === 'account') return Response.json({ ...account, currentOrganizationId: account.organizations[0].id })
  if (method === 'PUT' && path === 'account/current-organization') {
    if (options.unreachable) throw new TypeError('Failed to fetch')
    if (options.hangs) {
      const signal = init?.signal
      await new Promise((_, reject) => signal?.addEventListener('abort', () => reject(signal.reason as Error)))
    }
    if (options.holdFirst && first()) {
      const held = await options.holdFirst
      if (held) return Response.json({ code: 'mock-data.unavailable' }, { status: held })
    }
    if ('answers' in options) return Response.json(options.answers)
    if (options.switchStatus) return Response.json({ code: 'mock-data.unavailable' }, { status: options.switchStatus })
    const id = options.sets ?? (JSON.parse(body ?? '{}') as { organizationId?: string }).organizationId
    return account.organizations.some(org => org.id === id)
      ? Response.json({ ...account, currentOrganizationId: id })
      : Response.json({ code: 'mock-data.organization.not_found' }, { status: 404 })
  }
  const page = method === 'GET' && path.startsWith('pages/') ? fixture(`pages/${decodeURIComponent(path.slice('pages/'.length))}`) : undefined
  return page ? Response.json(page) : Response.json({ code: 'mock-data.page.not_found' }, { status: 404 })
}

/** Installs the fixtures through the production client into the blockData module now loaded (a fresh one after vi.resetModules). */
export async function installFixtureBlockData(options: FixtureOptions = {}) {
  const { createMockDataClient, installBlockData } = await import('./blocks/blockData')
  const client = createMockDataClient('', fixtureApi(options), options.timeout)
  installBlockData(await client.read(), client)
}
