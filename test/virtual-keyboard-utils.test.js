const test = require('node:test');
const assert = require('node:assert/strict');
const {
    getSelection,
    getBackspaceRange,
    replaceRange
} = require('../src/preload/modules/virtual-keyboard-utils');

test('reads a normal selection and preserves the selected range', () => {
    const target = { value: 'hello world', selectionStart: 6, selectionEnd: 11 };
    assert.deepEqual(getSelection(target), { start: 6, end: 11 });
});

test('falls back to the end when an input type does not support selection', () => {
    const target = { value: '42' };
    Object.defineProperty(target, 'selectionStart', {
        get() { throw new Error('selection is not supported'); }
    });
    assert.deepEqual(getSelection(target), { start: 2, end: 2 });
});

test('backspace removes the previous complete Unicode character', () => {
    assert.deepEqual(getBackspaceRange('A😀B', 3, 3), { start: 1, end: 3 });
});

test('backspace removes a selected range instead of the previous character', () => {
    assert.deepEqual(getBackspaceRange('abcdef', 2, 5), { start: 2, end: 5 });
});

test('replaces selected text and returns the new caret position', () => {
    assert.deepEqual(replaceRange('hello world', 6, 11, 'NexoTube'), {
        value: 'hello NexoTube',
        caret: 14
    });
});
