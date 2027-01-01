//various mouse controls to improve desktop usability

const shortcuts = require('../util/shortcuts')

function dispatchLeanbackArrow(direction, targetDocument) {
    const key = direction === 'right' ? 'ArrowRight' : direction === 'left' ? 'ArrowLeft' : null;
    if (!key || !targetDocument?.dispatchEvent) return false;

    const KeyboardEventCtor = targetDocument.defaultView?.KeyboardEvent || globalThis.KeyboardEvent;
    if (typeof KeyboardEventCtor !== 'function') return false;

    // A keyboard event normally targets the focused element and bubbles to document.
    const target = targetDocument.activeElement || targetDocument;
    if (typeof target.dispatchEvent !== 'function') return false;

    const keyCode = direction === 'right' ? 39 : 37;
    const init = {
        key,
        code: key,
        keyCode,
        which: keyCode,
        bubbles: true,
        cancelable: true,
        composed: true
    };
    target.dispatchEvent(new KeyboardEventCtor('keydown', init));
    target.dispatchEvent(new KeyboardEventCtor('keyup', init));
    return true;
}

module.exports = () => {
    const BACK = 32769;
    const UP = 32780;
    const DOWN = 32781;

    const wheelThrottle = 100;

    let visible = true;
    let lastUse = 0;

    const showCursor = () => {
        document.documentElement.style.cursor = 'default'
        visible = true;
    }

    const hideCursor = () => {
        document.documentElement.style.cursor = 'none'
        visible = false;
    }

    const mouseUsed = () => {
        lastUse = Date.now()
        showCursor()
    }

    const simulateKeyDown = (keyCode) => {
        let event = new Event('keydown')
        event.keyCode = keyCode;
        document.dispatchEvent(event)
    }

    const simulateKeyUp = (keyCode) => {
        let event = new Event('keyup')
        event.keyCode = keyCode;
        document.dispatchEvent(event)
    }

    const pressKey = (keyCode) => {
        simulateKeyDown(keyCode)
        simulateKeyUp(keyCode)
    }

    // Shared Leanback LEFT/RIGHT action used by the two shelf buttons.
    // Keep it on document, matching the app's established Starboard input path.
    window.vtPressLeanbackArrow = (direction) => {
        if (shortcuts.isSettingsOpen()) return false;
        return dispatchLeanbackArrow(
            direction === 'right' || direction === 'next' ? 'right' :
                direction === 'left' || direction === 'previous' ? 'left' : null,
            document
        );
    };

    let wheelThrottled = false;

    //same as leanback's wheel handling, but better and less buggy for us
    window.addEventListener('wheel', (e) => {
        e.preventDefault()
        e.stopPropagation()

        if (shortcuts.isSettingsOpen() || wheelThrottled) return;

        let keyCode;
        if (e.deltaY) {
            keyCode = e.deltaY < 0 ? UP : DOWN;
        } else {
            return;
        }

        pressKey(keyCode)

        wheelThrottled = true;
        setTimeout(() => wheelThrottled = false, wheelThrottle)
    }, { passive: false, capture: true })

    //Right-click acts as Back, except inside editable fields where the native
    //context menu remains useful for text selection and copy/paste.
    const isTextEditingTarget = (target) => !!(target?.isContentEditable || target?.closest?.('input, textarea, [contenteditable="true"]'))

    window.addEventListener('mousedown', (e) => {
        if (e.button !== 2 || isTextEditingTarget(e.target)) return;
        e.preventDefault()
        simulateKeyDown(BACK)
        setTimeout(() => simulateKeyUp(BACK), 50)
    })

    window.addEventListener('contextmenu', (e) => {
        if (!isTextEditingTarget(e.target)) e.preventDefault()
    })

    //make mouse disappear after a bit of no movement
    setInterval(() => {
        if (!visible) return;
        if ((Date.now() - lastUse) >= 3000) {
            hideCursor()
        }
    }, 250)

    // Keep the pointer and Leanback's focus state in sync. Leanback exposes many
    // controls as custom elements, so include both native and TV-style focusables.
    const focusableSelector = [
        'button:not([disabled])',
        'a[href]',
        'input:not([disabled])',
        'select:not([disabled])',
        'textarea:not([disabled])',
        '[role="button"]',
        '[tabindex]:not([tabindex="-1"])',
        '.focusable',
        '.vt-focusable'
    ].join(',')

    let hovered = null;
    const clearHover = () => {
        if (hovered) hovered.classList.remove('vt-mouse-hover')
        hovered = null;
    }

    window.addEventListener('pointermove', (e) => {
        mouseUsed()

        const target = e.target?.closest?.(focusableSelector) || null;
        if (target === hovered) return;

        clearHover()
        if (!target || target.closest('#vt-settings-overlay-root.vt-settings-hidden')) return;

        hovered = target
        hovered.classList.add('vt-mouse-hover')
    }, true)

    window.addEventListener('pointerdown', (e) => {
        mouseUsed()

        if (e.button !== 0) return;
        // Shelf arrow controls must never steal YouTube's keyboard focus.
        if (e.target?.closest?.('#vt-shelf-controller')) return;
        const target = e.target?.closest?.(focusableSelector)
        if (target && typeof target.focus === 'function') {
            target.focus({ preventScroll: true })
        }
    }, true)

    window.addEventListener('pointerup', mouseUsed, true)
    window.addEventListener('pointerleave', clearHover, true)

    const style = document.createElement('style')
    style.id = 'vt-mouse-navigation-style'
    style.textContent = `
        .vt-mouse-hover {
            outline: 2px solid rgba(255, 255, 255, .82) !important;
            outline-offset: 3px !important;
        }
        #vt-settings-overlay-root .vt-focusable.vt-mouse-hover {
            outline-color: var(--yt-spec-text-primary, #fff) !important;
        }
        #vt-mouse-settings-button {
            position: fixed;
            right: 18px;
            bottom: 18px;
            z-index: 99998;
            width: 44px;
            height: 44px;
            border: 1px solid rgba(255, 255, 255, .25);
            border-radius: 50%;
            background: rgba(20, 20, 20, .82);
            color: white;
            font-size: 22px;
            cursor: pointer;
            opacity: .55;
            transition: opacity .15s ease, transform .15s ease;
        }
        #vt-mouse-settings-button:hover,
        #vt-mouse-settings-button:focus-visible {
            opacity: 1;
            transform: scale(1.06);
        }
    `
    document.head.appendChild(style)

    // Ctrl+O remains available, but desktop users also get a visible mouse
    // entry point for the custom NexoTube settings overlay.
    const ensureSettingsButton = () => {
        if (!document.body || !window.vtOpenSettingsOverlay) return false;
        if (document.getElementById('vt-mouse-settings-button')) return true;

        const button = document.createElement('button')
        button.id = 'vt-mouse-settings-button'
        button.type = 'button'
        button.textContent = '⚙'
        button.title = 'NexoTube settings'
        button.setAttribute('aria-label', 'Open NexoTube settings')
        button.addEventListener('click', (e) => {
            e.preventDefault()
            e.stopPropagation()
            window.vtOpenSettingsOverlay()
        })
        document.body.appendChild(button)
        return true;
    }

    const settingsButtonTimer = setInterval(() => {
        if (ensureSettingsButton()) clearInterval(settingsButtonTimer)
    }, 250)
}
module.exports.dispatchLeanbackArrow = dispatchLeanbackArrow;
