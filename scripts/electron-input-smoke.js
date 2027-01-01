const assert = require('node:assert/strict');
const { app, BrowserWindow } = require('electron');
const { sendShelfArrow } = require('../src/shelf-arrow');

async function main() {
    await app.whenReady();
    const win = new BrowserWindow({
        width: 480,
        height: 240,
        show: true,
        webPreferences: { contextIsolation: true, nodeIntegration: false }
    });

    try {
        await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(
            '<!doctype html><html><body tabindex="0">keyboard input test</body></html>'
        ));
        await win.webContents.executeJavaScript(`
            window.__receivedKeys = [];
            window.addEventListener('keydown', event => window.__receivedKeys.push({
                key: event.key, keyCode: event.keyCode, trusted: event.isTrusted
            }));
            document.body.focus();
        `);
        win.show();
        win.focus();
        win.webContents.focus();

        assert.equal(sendShelfArrow(win.webContents, 'left'), true);
        assert.equal(sendShelfArrow(win.webContents, 'right'), true);
        await new Promise(resolve => setTimeout(resolve, 100));

        const received = await win.webContents.executeJavaScript('window.__receivedKeys');
        assert.deepEqual(received.map(event => event.key), ['ArrowLeft', 'ArrowRight']);
        assert.ok(received.every(event => event.trusted), 'Electron must deliver trusted keyboard events');
        assert.deepEqual(received.map(event => event.keyCode), [37, 39]);
        process.stdout.write('Electron delivered trusted ArrowLeft and ArrowRight events.\\n');
    } finally {
        if (!win.isDestroyed()) win.destroy();
        app.quit();
    }
}

main().catch(error => {
    console.error(error);
    app.exit(1);
});
