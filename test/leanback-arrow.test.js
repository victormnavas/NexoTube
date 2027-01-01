const assert = require('node:assert/strict');
const test = require('node:test');
const { sendShelfArrow, KEY_CODES } = require('../src/shelf-arrow');

test('sends a native LEFT keyDown and keyUp to Electron', () => {
    const events = [];
    const webContents = { sendInputEvent: event => events.push(event) };
    assert.equal(sendShelfArrow(webContents, 'left'), true);
    assert.deepEqual(events, [
        { type: 'keyDown', keyCode: 'Left' },
        { type: 'keyUp', keyCode: 'Left' }
    ]);
    assert.equal(KEY_CODES.left, 'Left');
});

test('sends a native RIGHT keyDown and keyUp to Electron', () => {
    const events = [];
    const webContents = { sendInputEvent: event => events.push(event) };
    assert.equal(sendShelfArrow(webContents, 'right'), true);
    assert.deepEqual(events, [
        { type: 'keyDown', keyCode: 'Right' },
        { type: 'keyUp', keyCode: 'Right' }
    ]);
    assert.equal(KEY_CODES.right, 'Right');
});

test('rejects unsupported directions and missing webContents input support', () => {
    assert.equal(sendShelfArrow(null, 'left'), false);
    assert.equal(sendShelfArrow({ sendInputEvent() {} }, 'up'), false);
    assert.equal(sendShelfArrow({}, 'right'), false);
});
