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

test('the map names the platform components rendered by each app block', () => {
  const expected = {
    'layout.list': ['Card'],
    'layout.views': ['SegmentedControl'],
    'record.details': ['Card'],
    'page.header': ['Page', 'SegmentedControl', 'EmptyState'],
    'people.profile': ['Card', 'Avatar'],
    'nav.shortcuts': ['EmptyState'],
    'form.section': ['Card'],
    'nav.rail': ['Avatar', 'UserMenu', 'IconButton', 'Tooltip'],
    'nav.bar': ['IconButton', 'Tabs', 'Avatar', 'UserMenu', 'Tooltip'],
    'banner.title': ['Breadcrumb'],
  }
  const map = JSON.parse(readFileSync('block-map.json'))
  for (const entry of map) {
    assert.deepEqual(entry.components, expected[entry.id] ?? [], entry.id)
    if (!(entry.id in expected)) assert.equal(entry.rung, 'standalone', entry.id)
  }
  assert.equal(map.find(entry => entry.id === 'layout.views').rung, 'use')
  assert.equal(map.find(entry => entry.id === 'banner.title').rung, 'use')
})
