const assert = require('node:assert/strict');
const test = require('node:test');
const { calculateControlPositions, ROW_SELECTOR } = require('../src/preload/modules/mouse-carousel');

test('positions the LEFT and RIGHT buttons beside the visible video cards', () => {
    const positions = calculateControlPositions(
        { left: 142, right: 1180, top: 260, bottom: 520 },
        1280,
        720
    );
    assert.deepEqual(positions, { previousLeft: 148, nextLeft: 1128, centerY: 390 });
});

test('does not show shelf controls when there is no usable video row', () => {
    assert.equal(calculateControlPositions(null, 1280, 720), null);
    assert.equal(calculateControlPositions(
        { left: 10, right: 80, top: 20, bottom: 50 },
        1280,
        720
    ), null);
});

test('recognizes YouTube Leanback shelf renderers', () => {
    for (const selector of [
        'ytlr-horizontal-list-renderer',
        'ytlr-horizontal-card-list-renderer',
        'ytlr-rich-shelf-renderer',
        'ytlr-movie-shelf-renderer',
        'ytlr-shelf-renderer',
        'ytlr-item-section-renderer'
    ]) assert.ok(ROW_SELECTOR.includes(selector), 'missing shelf selector: ' + selector);
});
