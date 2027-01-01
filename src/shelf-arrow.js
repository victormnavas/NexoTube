const KEY_CODES = Object.freeze({ left: 'Left', right: 'Right' });

function sendShelfArrow(webContents, direction) {
    const keyCode = KEY_CODES[direction];
    if (!webContents || typeof webContents.sendInputEvent !== 'function' || !keyCode) return false;

    // These are Chromium/Electron native input events, not page-created
    // KeyboardEvents (which are untrusted and may be ignored by YouTube).
    webContents.sendInputEvent({ type: 'keyDown', keyCode });
    webContents.sendInputEvent({ type: 'keyUp', keyCode });
    return true;
}

module.exports = { sendShelfArrow, KEY_CODES };
