import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'

test('every registered block has one documented valid rung', () => {
  const kinds = JSON.parse(readFileSync('shared/blocks/kinds.json'))
  const map = JSON.parse(readFileSync('block-map.json'))
  assert.deepEqual(map.map(entry => entry.id).sort(), [...kinds].sort())
  for (const entry of map) {
    assert.ok(['use', 'extend', 'combine', 'new component', 'standalone'].includes(entry.rung), entry.id)
    assert.ok(entry.hosts.length && entry.components && entry.reason, entry.id)
  }
})
