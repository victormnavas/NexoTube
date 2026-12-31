// Mouse-operated on-screen keyboard for text fields.
const functions = require('../util/functions')
const keyboardUtils = require('../util/virtual-keyboard-utils')

module.exports = async () => {
    await functions.waitForCondition(() => !!document.body)

    let target = null;
    let shifted = false;
    let numeric = false;

    const button = document.createElement('button')
    button.id = 'vt-virtual-keyboard-toggle'
    button.type = 'button'
    button.textContent = '⌨'
    button.title = 'Open on-screen keyboard'
    button.setAttribute('aria-label', 'Open on-screen keyboard')
    button.disabled = true

    const panel = document.createElement('section')
    panel.id = 'vt-virtual-keyboard'
    panel.setAttribute('aria-label', 'On-screen keyboard')
    panel.hidden = true

    const isEditable = (element) => {
        if (!element || element.disabled || element.readOnly) return false;
        if (element.isContentEditable) return true;
        if (element.tagName === 'TEXTAREA') return true;
        if (element.tagName !== 'INPUT') return false;
        return !['button', 'checkbox', 'color', 'date', 'datetime-local', 'file', 'hidden', 'image', 'month', 'radio', 'range', 'reset', 'submit', 'time', 'week'].includes(element.type)
    }

    const rememberEditableTarget = (element) => {
        if (!isEditable(element)) return;
        target = element;
        button.disabled = false;
        button.classList.add('vt-keyboard-available')
    }

    document.addEventListener('focusin', (e) => {
        rememberEditableTarget(e.target)
    }, true)

    function dispatchInput() {
        target.dispatchEvent(new Event('input', { bubbles: true }))
    }

    function insertText(value) {
        if (!target?.isConnected) return;
        target.focus({ preventScroll: true })

        if (target.isContentEditable) {
            document.execCommand('insertText', false, value)
            dispatchInput()
        } else {
            const { start, end } = keyboardUtils.getSelection(target);
            try {
                target.setRangeText(value, start, end, 'end')
            } catch {
                const result = keyboardUtils.replaceRange(target.value, start, end, value);
                target.value = result.value;
                try { target.setSelectionRange(result.caret, result.caret) } catch { /* unsupported input type */ }
            }
            dispatchInput()
        }

        if (shifted) {
            shifted = false;
            render()
        }
    }

    function backspace() {
        if (!target?.isConnected) return;
        target.focus({ preventScroll: true })
        if (target.isContentEditable) {
            document.execCommand('delete', false)
            dispatchInput()
            return;
        }

        const { start, end } = keyboardUtils.getSelection(target);
        const range = keyboardUtils.getBackspaceRange(target.value, start, end);
        if (range.start === range.end) return;
        try {
            target.setRangeText('', range.start, range.end, 'end')
        } catch {
            const result = keyboardUtils.replaceRange(target.value, range.start, range.end, '');
            target.value = result.value;
            try { target.setSelectionRange(result.caret, result.caret) } catch { /* unsupported input type */ }
        }
        dispatchInput()
    }

    function pressEnter() {
        if (!target?.isConnected) return;
        target.focus({ preventScroll: true })
        if (target.isContentEditable) {
            document.execCommand('insertLineBreak', false)
            dispatchInput()
            return;
        }
        if (target.tagName === 'TEXTAREA') {
            insertText('\n')
            return;
        }

        const keydown = new KeyboardEvent('keydown', {
            key: 'Enter',
            code: 'Enter',
            keyCode: 13,
            which: 13,
            bubbles: true,
            cancelable: true
        });
        target.dispatchEvent(keydown)
        target.dispatchEvent(new KeyboardEvent('keyup', {
            key: 'Enter',
            code: 'Enter',
            keyCode: 13,
            which: 13,
            bubbles: true,
            cancelable: true
        }))
        if (!keydown.defaultPrevented) {
            target.form?.requestSubmit?.()
        }
    }

    const rows = () => numeric ? [
        '1234567890'.split('').map(value => ({ label: value, value })),
        '@#$%&-*+!?'.split('').map(value => ({ label: value, value })),
        ['ABC', '(', ')', '/', ':', ';', '¿', '¡', '⌫'].map((value, i) => i === 0
            ? { label: value, action: 'alpha' }
            : value === '⌫' ? { label: value, action: 'backspace' } : { label: value, value }),
        [{ label: '⇧', action: 'shift' }, ...'áéíóúüñ'.split('').map(value => ({ label: shifted ? value.toUpperCase() : value, value: shifted ? value.toUpperCase() : value }))],
        [{ label: 'Space', action: 'space', wide: true }, { label: 'Enter', action: 'enter', wide: true }, { label: 'Hide', action: 'hide' }]
    ] : [
        'qwertyuiop'.split('').map(value => ({ label: shifted ? value.toUpperCase() : value, value: shifted ? value.toUpperCase() : value })),
        'asdfghjklñ'.split('').map(value => ({ label: shifted ? value.toUpperCase() : value, value: shifted ? value.toUpperCase() : value })),
        [{ label: '⇧', action: 'shift' }, ...'zxcvbnm'.split('').map(value => ({ label: shifted ? value.toUpperCase() : value, value: shifted ? value.toUpperCase() : value })), { label: '⌫', action: 'backspace' }],
        [{ label: '123', action: 'numeric' }, { label: ',', value: ',' }, { label: 'Space', action: 'space', wide: true }, { label: '.', value: '.' }, { label: '@', value: '@' }, { label: 'Enter', action: 'enter', wide: true }, { label: 'Hide', action: 'hide' }]
    ]

    function activate(key) {
        if (key.action === 'shift') {
            shifted = !shifted;
            render()
        } else if (key.action === 'numeric') {
            numeric = true;
            shifted = false;
            render()
        } else if (key.action === 'alpha') {
            numeric = false;
            render()
        } else if (key.action === 'backspace') {
            backspace()
        } else if (key.action === 'space') {
            insertText(' ')
        } else if (key.action === 'enter') {
            pressEnter()
        } else if (key.action === 'hide') {
            panel.hidden = true;
            button.setAttribute('aria-expanded', 'false')
        } else if (key.value !== undefined) {
            insertText(key.value)
        }
    }

    function render() {
        panel.replaceChildren()
        for (const row of rows()) {
            const rowElement = document.createElement('div')
            rowElement.className = 'vt-keyboard-row'
            for (const key of row) {
                const keyButton = document.createElement('button')
                keyButton.type = 'button'
                keyButton.className = 'vt-keyboard-key' + (key.wide ? ' vt-keyboard-wide' : '')
                keyButton.textContent = key.label
                keyButton.addEventListener('pointerdown', e => e.preventDefault())
                keyButton.addEventListener('click', () => activate(key))
                rowElement.appendChild(keyButton)
            }
            panel.appendChild(rowElement)
        }
    }

    button.addEventListener('click', () => {
        if (!target?.isConnected) return;
        panel.hidden = !panel.hidden;
        button.setAttribute('aria-expanded', String(!panel.hidden))
        if (!panel.hidden) render()
    })

    const style = document.createElement('style')
    style.id = 'vt-virtual-keyboard-style'
    style.textContent = `
        #vt-virtual-keyboard-toggle {
            position: fixed;
            right: 72px;
            bottom: 18px;
            z-index: 99998;
            width: 44px;
            height: 44px;
            border: 1px solid rgba(255,255,255,.25);
            border-radius: 50%;
            background: rgba(20,20,20,.82);
            color: white;
            font-size: 20px;
            cursor: pointer;
            opacity: .55;
        }
        #vt-virtual-keyboard-toggle:disabled { display: none; }
        #vt-virtual-keyboard-toggle:hover,
        #vt-virtual-keyboard-toggle.vt-keyboard-available { opacity: 1; }
        #vt-virtual-keyboard {
            position: fixed;
            left: 50%;
            bottom: 72px;
            transform: translateX(-50%);
            z-index: 100001;
            width: min(900px, 94vw);
            padding: 12px;
            border: 1px solid rgba(255,255,255,.18);
            border-radius: 16px;
            background: rgba(25,25,25,.96);
            box-shadow: 0 8px 32px rgba(0,0,0,.55);
            user-select: none;
        }
        #vt-virtual-keyboard[hidden] { display: none; }
        .vt-keyboard-row {
            display: flex;
            justify-content: center;
            gap: 6px;
            margin: 6px 0;
        }
        .vt-keyboard-key {
            flex: 1;
            min-width: 0;
            min-height: 44px;
            border: 1px solid rgba(255,255,255,.15);
            border-radius: 8px;
            background: #383838;
            color: white;
            font: 500 17px 'YouTube Sans', Arial, sans-serif;
            cursor: pointer;
        }
        .vt-keyboard-key:hover,
        .vt-keyboard-key:focus-visible { background: #555; outline: 2px solid white; }
        .vt-keyboard-key.vt-keyboard-wide { flex: 1.7; }
    `
    document.head.appendChild(style)
    document.body.append(button, panel)
    rememberEditableTarget(document.activeElement)
    render()
}
