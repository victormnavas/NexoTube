const assert = require('node:assert/strict')
const test = require('node:test')

const {
    canScrollHorizontally,
    calculateScrollStep,
    clampScrollPosition
} = require('../src/preload/modules/mouse-carousel')

test('detects horizontal overflow in video shelves', () => {
    assert.equal(canScrollHorizontally({ clientWidth: 500, scrollWidth: 900 }), true)
    assert.equal(canScrollHorizontally({ clientWidth: 500, scrollWidth: 502 }), false)
    assert.equal(canScrollHorizontally({ clientWidth: 0, scrollWidth: 900 }), false)
    assert.equal(canScrollHorizontally(null), false)
})

test('edge navigation advances by most of the visible shelf width', () => {
    assert.equal(calculateScrollStep(1000), 800)
    assert.equal(calculateScrollStep(400), 320)
    assert.equal(calculateScrollStep(0), 180)
})

test('drag positions stay within the available horizontal scroll range', () => {
    assert.equal(clampScrollPosition(250, 1000, 500), 250)
    assert.equal(clampScrollPosition(-20, 1000, 500), 0)
    assert.equal(clampScrollPosition(900, 1000, 500), 500)
})
