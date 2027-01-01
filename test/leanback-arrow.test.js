const assert = require('node:assert/strict');
const test = require('node:test');
const { dispatchLeanbackArrow } = require('../src/preload/modules/mouse');

test('dispatches LEFT and RIGHT keydown/keyup to Leanback document', () => {
    const received = [];
    const targetDocument = { dispatchEvent: event => received.push({ type: event.type, keyCode: event.keyCode }) };
    assert.equal(dispatchLeanbackArrow('left', targetDocument), true);
    assert.equal(dispatchLeanbackArrow('right', targetDocument), true);
    assert.deepEqual(received, [
        { type: 'keydown', keyCode: 32782 },
        { type: 'keyup', keyCode: 32782 },
        { type: 'keydown', keyCode: 32783 },
        { type: 'keyup', keyCode: 32783 }
    ]);
});

test('rejects unknown directions or missing document dispatch', () => {
    assert.equal(dispatchLeanbackArrow('up', { dispatchEvent() {} }), false);
    assert.equal(dispatchLeanbackArrow('left', null), false);
});
