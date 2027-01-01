const KEY_CODES = Object.freeze({ left: 'LEFT', right: 'RIGHT' });

function sendShelfArrow(webContents, direction) {
    const keyCode = KEY_CODES[direction];
    if (!webContents || typeof webContents.sendInputEvent !== 'function' || !keyCode) return false;

    webContents.sendInputEvent({ type: 'keyDown', keyCode });
    webContents.sendInputEvent({ type: 'keyUp', keyCode });
    return true;
}

module.exports = { sendShelfArrow };
