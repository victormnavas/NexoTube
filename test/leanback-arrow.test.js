const assert = require('node:assert/strict');
const test = require('node:test');
const { dispatchLeanbackArrow } = require('../src/preload/modules/mouse');

test('dispatches real KeyboardEvent-shaped LEFT and RIGHT events to the focused element', () => {
    const received = [];
    class FakeKeyboardEvent {
        constructor(type, init) {
            this.type = type;
            Object.assign(this, init);
        }
    }
    const focusedElement = {
        dispatchEvent(event) {
            received.push(event);
            return true;
        }
    };
    const targetDocument = {
        defaultView: { KeyboardEvent: FakeKeyboardEvent },
        activeElement: focusedElement,
        dispatchEvent() {}
    };

    assert.equal(dispatchLeanbackArrow('left', targetDocument), true);
    assert.equal(dispatchLeanbackArrow('right', targetDocument), true);
    assert.deepEqual(received.map(event => ({
        type: event.type, key: event.key, code: event.code,
        keyCode: event.keyCode, which: event.which, bubbles: event.bubbles
    })), [
        { type: 'keydown', key: 'ArrowLeft', code: 'ArrowLeft', keyCode: 37, which: 37, bubbles: true },
        { type: 'keyup', key: 'ArrowLeft', code: 'ArrowLeft', keyCode: 37, which: 37, bubbles: true },
        { type: 'keydown', key: 'ArrowRight', code: 'ArrowRight', keyCode: 39, which: 39, bubbles: true },
        { type: 'keyup', key: 'ArrowRight', code: 'ArrowRight', keyCode: 39, which: 39, bubbles: true }
    ]);
});

test('rejects invalid direction or missing KeyboardEvent support', () => {
    assert.equal(dispatchLeanbackArrow('up', { dispatchEvent() {} }), false);
    assert.equal(dispatchLeanbackArrow('left', { dispatchEvent() {}, activeElement: { dispatchEvent() {} } }), false);
});
