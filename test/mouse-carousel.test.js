const assert = require('node:assert/strict')
const test = require('node:test')
const {
    canScrollHorizontally,
    isNativeHorizontalScroller,
    calculateScrollStep,
    clampScrollPosition,
    createLeanbackKeyEvent,
    dispatchLeanbackArrow,
    dispatchShelfWheel,
    calculateControlPositions,
    ROW_SELECTOR
} = require('../src/preload/modules/mouse-carousel')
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

test('Leanback shelf events use the same plain Event shape as mouse wheel navigation', () => {
    const event = createLeanbackKeyEvent('keydown', 32783)
    assert.equal(event instanceof Event, true)
    assert.equal(event.bubbles, false)
    assert.equal(event.cancelable, false)
    assert.equal(event.keyCode, 32783)
})


test('positions shelf arrows against visible card bounds, not the page edge', () => {
    const positions = calculateControlPositions({ left: 142, right: 1180, top: 260, bottom: 520 }, 1280, 720)
    assert.equal(positions.previousLeft, 148)
    assert.equal(positions.nextLeft, 1128)
    assert.equal(positions.centerY, 390)
})

test('rejects shelf control bounds that are too small to represent a video row', () => {
    assert.equal(calculateControlPositions({ left: 10, right: 80, top: 20, bottom: 50 }, 1280, 720), null)
})


test('shelf arrow buttons re-enter VacuumTube existing wheel handler', () => {
    class FakeWheelEvent extends Event {
        constructor(type, options) {
            super(type, options);
            this.deltaX = options.deltaX;
        }
    }
    const received = [];
    const target = { dispatchEvent: event => { received.push(event); return true; } };

    dispatchShelfWheel('next', target, FakeWheelEvent);
    dispatchShelfWheel('previous', target, FakeWheelEvent);

    assert.deepEqual(received.map(event => ({
        type: event.type,
        deltaX: event.deltaX,
        bubbles: event.bubbles,
        cancelable: event.cancelable
    })), [
        { type: 'wheel', deltaX: 1, bubbles: true, cancelable: true },
        { type: 'wheel', deltaX: -1, bubbles: true, cancelable: true }
    ]);
});

test('dispatches both keydown and keyup to Leanback for next and previous', () => {
    const originalDocument = global.document
    const received = []
    global.document = { dispatchEvent: event => { received.push([event.type, event.keyCode]); return true } }
    try {
        dispatchLeanbackArrow('next')
        dispatchLeanbackArrow('previous')
        assert.deepEqual(received, [
            ['keydown', 32783], ['keyup', 32783],
            ['keydown', 32782], ['keyup', 32782]
        ])
    } finally {
        if (originalDocument === undefined) delete global.document
        else global.document = originalDocument
    }
})
