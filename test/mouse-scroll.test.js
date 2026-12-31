const assert = require('node:assert/strict')
const test = require('node:test')
const { offsetFromPointer } = require('../src/preload/modules/settings/scroll')

test('scrollbar drag maps the thumb travel to the content scroll range', () => {
    assert.equal(offsetFromPointer(0, 50, 200, 50, 600), 200)
    assert.equal(offsetFromPointer(100, -25, 200, 50, 600), 0)
})

test('scrollbar drag handles a track with no available thumb travel', () => {
    assert.equal(offsetFromPointer(40, 100, 50, 60, 300), 30040)
})
