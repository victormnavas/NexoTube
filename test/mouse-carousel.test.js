const assert = require('node:assert/strict')
const test = require('node:test')
const { canScrollHorizontally, isNativeHorizontalScroller, calculateScrollStep, clampScrollPosition, createLeanbackKeyEvent, ROW_SELECTOR } = require('../src/preload/modules/mouse-carousel')
const { upgradeThumbnailUrl } = require('../src/preload/modules/thumbnail-quality')

test('detects horizontal overflow in video shelves', () => {
    assert.equal(canScrollHorizontally({ clientWidth: 500, scrollWidth: 900 }), true)
    assert.equal(canScrollHorizontally({ clientWidth: 500, scrollWidth: 502 }), false)
    assert.equal(canScrollHorizontally({ clientWidth: 0, scrollWidth: 900 }), false)
    assert.equal(canScrollHorizontally(null), false)
})
test('only genuine overflow containers use native horizontal scrolling', () => {
    const overflowing = { clientWidth: 400, scrollWidth: 900 }
    assert.equal(isNativeHorizontalScroller(overflowing, 'auto'), true)
    assert.equal(isNativeHorizontalScroller(overflowing, 'scroll'), true)
    assert.equal(isNativeHorizontalScroller(overflowing, 'hidden'), true)
    assert.equal(isNativeHorizontalScroller(overflowing, 'visible'), false)
    assert.equal(isNativeHorizontalScroller(overflowing, 'clip'), false)
    assert.equal(isNativeHorizontalScroller({ clientWidth: 400, scrollWidth: 402 }, 'auto'), false)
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
test('preserves YouTube-selected thumbnail variants instead of forcing maxres placeholders', () => {
    assert.equal(upgradeThumbnailUrl('https://i.ytimg.com/vi/abc123/hqdefault.jpg'), 'https://i.ytimg.com/vi/abc123/hqdefault.jpg')
    assert.equal(upgradeThumbnailUrl('https://img.youtube.com/vi_webp/abc123/mqdefault.webp?x=1'), 'https://img.youtube.com/vi_webp/abc123/mqdefault.webp?x=1')
    assert.equal(upgradeThumbnailUrl('https://i.ytimg.com/vi/abc123/maxresdefault.jpg'), 'https://i.ytimg.com/vi/abc123/maxresdefault.jpg')
})
test('recognizes the different Leanback shelf renderer types', () => {
    for (const selector of ['ytlr-horizontal-list-renderer', 'ytlr-horizontal-card-list-renderer', 'ytlr-rich-shelf-renderer', 'ytlr-movie-shelf-renderer', 'ytlr-shelf-renderer', 'ytlr-item-section-renderer']) {
        assert.ok(ROW_SELECTOR.includes(selector), 'missing shelf selector: ' + selector)
    }
})

test('edge buttons emit VacuumTube Leanback key codes, not browser arrow codes', () => {
    const nextDown = createLeanbackKeyEvent('keydown', 32783)
    const previousUp = createLeanbackKeyEvent('keyup', 32782)
    assert.equal(nextDown.type, 'keydown')
    assert.equal(nextDown.keyCode, 32783)
    assert.equal(previousUp.type, 'keyup')
    assert.equal(previousUp.keyCode, 32782)
})
