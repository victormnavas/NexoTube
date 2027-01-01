const assert = require('node:assert/strict');
const test = require('node:test');
const { sendShelfArrow } = require('../src/shelf-arrow');

test('left and right shelf controls send real Electron arrow key down/up input', () => {
    const received = [];
    const webContents = { sendInputEvent: event => received.push(event) };

    assert.equal(sendShelfArrow(webContents, 'left'), true);
    assert.equal(sendShelfArrow(webContents, 'right'), true);
    assert.deepEqual(received, [
        { type: 'keyDown', keyCode: 'LEFT' },
        { type: 'keyUp', keyCode: 'LEFT' },
        { type: 'keyDown', keyCode: 'RIGHT' },
        { type: 'keyUp', keyCode: 'RIGHT' }
    ]);
});

test('rejects invalid directions and unavailable webContents', () => {
    const received = [];
    const webContents = { sendInputEvent: event => received.push(event) };
    assert.equal(sendShelfArrow(webContents, 'up'), false);
    assert.equal(sendShelfArrow(null, 'left'), false);
    assert.equal(sendShelfArrow({}, 'right'), false);
    assert.deepEqual(received, []);
});
