// Mouse-operated on-screen keyboard for text fields.
const functions = require('../util/functions')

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
        if (!element || element.isContentEditable) return !!element;
        if (element.tagName === 'TEXTAREA') return true;
        if (element.tagName !== 'INPUT') return false;
        return !['button', 'checkbox', 'color', 'file', 'hidden', 'image', 'radio', 'range', 'reset', 'submit'].includes(element.type)
    }

    document.addEventListener('focusin', (e) => {
        if (!isEditable(e.target)) return;
        target = e.target;
        button.disabled = false;
        button.classList.add('vt-keyboard-available')
    }, true)

    function dispatchInput() {
        target.dispatchEvent(new Event('input', { bubbles: true }))
        target.dispatchEvent(new Event('change', { bubbles: true }))
    }

    function insertText(value) {
        if (!target?.isConnected) return;
        target.focus({ preventScroll: true })

        if (target.isContentEditable) {
            document.execCommand('insertText', false, value)
        } else {
            const start = target.selectionStart ?? target.value.length;
            const end = target.selectionEnd ?? start;
            try {
                target.setRangeText(value, start, end, 'end')
            } catch {
                target.value = target.value.slice(0, start) + value + target.value.slice(end)
            }
            dispatchInput()
        }

        if (shifted) {
            shifted = false;
            render()
        }
    }

    function backspace() {
        if (!target?.isConnected || target.isContentEditable) return;
        target.focus({ preventScroll: true })
        const start = target.selectionStart ?? target.value.length;
        const end = target.selectionEnd ?? start;
        const from = start === end ? Math.max(0, start - 1) : start;
        try {
            target.setRangeText('', from, end, 'end')
        } catch {
            target.value = target.value.slice(0, from) + target.value.slice(end)
        }
        dispatchInput()
    }

    function pressEnter() {
        if (!target?.isConnected) return;
        target.focus({ preventScroll: true })
        for (const type of ['keydown', 'keyup']) {
            target.dispatchEvent(new KeyboardEvent(type, {
                key: 'Enter',
                code: 'Enter',
                bubbles: true,
                cancelable: true
            }))
        }
    }

    const rows = () => numeric ? [
        '1234567890'.split('').map(value => ({ label: value, value })),
        '@#$%&-*+'.split('').map(value => ({ label: value, value })),
        ['ABC', '(', ')', '/', ':', ';', '⌫'].map((value, i) => i === 0
            ? { label: value, action: 'alpha' }
            : value === '⌫' ? { label: value, action: 'backspace' } : { label: value, value }),
        [{ label: 'Space', action: 'space', wide: true }, { label: 'Enter', action: 'enter', wide: true }, { label: 'Hide', action: 'hide' }]
    ] : [
        'qwertyuiop'.split('').map(value => ({ label: shifted ? value.toUpperCase() : value, value: shifted ? value.toUpperCase() : value })),
        'asdfghjkl'.split('').map(value => ({ label: shifted ? value.toUpperCase() : value, value: shifted ? value.toUpperCase() : value })),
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
    style.textContent = \`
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
    \`
    document.head.appendChild(style)
    document.body.append(button, panel)
    render()
}
