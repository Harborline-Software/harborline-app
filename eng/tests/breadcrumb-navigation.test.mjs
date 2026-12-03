import { test } from 'node:test'
import assert from 'node:assert/strict'
import { connect, disconnect } from '../../apps/blazor/wwwroot/breadcrumb-navigation.js'

test('breadcrumb navigation handles only ordinary link clicks and disconnects', () => {
  let handler
  const link = { getAttribute: () => '/tasks' }
  const nav = { contains: node => node === link, addEventListener: (_, fn) => { handler = fn }, removeEventListener: (_, fn) => { if (handler === fn) handler = null } }
  globalThis.document = { getElementById: () => nav }
  const calls = []
  connect('crumb', { invokeMethodAsync: (...args) => calls.push(args) })
  let prevented = false
  const event = { target: { closest: () => link }, button: 0, preventDefault: () => { prevented = true } }
  handler({ ...event, ctrlKey: true })
  assert.deepEqual(calls, [])
  handler(event)
  assert.equal(prevented, true)
  assert.deepEqual(calls, [['Follow', '/tasks']])
  disconnect('crumb')
  assert.equal(handler, null)
  delete globalThis.document
})
