// Mouse-first horizontal navigation for YouTube Leanback shelves.
// Native pointer dragging is used when the shelf exposes horizontal overflow;
// edge arrows provide a reliable fallback for users who prefer clicking.

const ROW_SELECTOR = [
    'ytlr-horizontal-list-renderer',
    'ytlr-horizontal-card-list-renderer',
    '.ytlr-horizontal-list-renderer',
    '.ytlr-horizontal-card-list-renderer'
].join(',')

const INNER_SCROLL_SELECTOR = '#items, .items, [role="list"], [role="listbox"]'
const records = new WeakMap()
let suppressClickUntil = 0
let suppressClickRow = null

function canScrollHorizontally(element) {
    return !!element
        && element.clientWidth > 0
        && element.scrollWidth > element.clientWidth + 4;
}

function calculateScrollStep(clientWidth) {
    return Math.max(180, Math.round((Number(clientWidth) || 0) * 0.8));
}

function clampScrollPosition(scrollLeft, scrollWidth, clientWidth) {
    const max = Math.max(0, (Number(scrollWidth) || 0) - (Number(clientWidth) || 0))
    return Math.max(0, Math.min(max, Number(scrollLeft) || 0));
}

function findScroller(row) {
    const candidates = [
        ...row.querySelectorAll(INNER_SCROLL_SELECTOR),
        row
    ];

    // Prefer the innermost element that actually owns the horizontal overflow.
    for (const candidate of candidates) {
        if (canScrollHorizontally(candidate)) return candidate;
    }

    return null;
}

function makeButton(buttonHost, row, direction) {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = `vt-carousel-nav vt-carousel-nav-${direction}`
    button.textContent = direction === 'next' ? '›' : '‹'
    button.title = direction === 'next' ? 'Ver siguientes videos' : 'Ver videos anteriores'
    button.setAttribute('aria-label', button.title)
    button.addEventListener('pointerdown', (event) => {
        event.stopPropagation()
    })
    button.addEventListener('click', (event) => {
        event.preventDefault()
        event.stopPropagation()
        const record = records.get(row)
        if (!record) return;

        const amount = calculateScrollStep(record.scroller.clientWidth)
        record.scroller.scrollBy({
            left: direction === 'next' ? amount : -amount,
            behavior: 'smooth'
        })
    })
    buttonHost.appendChild(button)
    return button;
}

function positionButtons(record) {
    if (record.buttonHost === record.row) {
        record.previous.style.top = '50%'
        record.next.style.top = '50%'
        record.previous.style.left = '4px'
        record.next.style.right = '4px'
        return;
    }

    const rowRect = record.row.getBoundingClientRect()
    const hostRect = record.buttonHost.getBoundingClientRect()
    const top = rowRect.top - hostRect.top + rowRect.height / 2
    const left = rowRect.left - hostRect.left + 4
    const right = hostRect.right - rowRect.right + 4

    record.previous.style.top = `${top}px`
    record.next.style.top = `${top}px`
    record.previous.style.left = `${left}px`
    record.next.style.right = `${right}px`
}

function updateButtons(record) {
    const { scroller, previous, next } = record
    positionButtons(record)
    const overflow = canScrollHorizontally(scroller)
    const max = Math.max(0, scroller.scrollWidth - scroller.clientWidth)
    const position = clampScrollPosition(scroller.scrollLeft, scroller.scrollWidth, scroller.clientWidth)

    previous.hidden = !overflow || position <= 2
    next.hidden = !overflow || position >= max - 2
    previous.disabled = !overflow || position <= 2
    next.disabled = !overflow || position >= max - 2
}

function attachRow(row) {
    const existing = records.get(row)
    const scroller = findScroller(row)
    if (!scroller) {
        if (existing) updateButtons(existing)
        return;
    }


    if (existing?.scroller === scroller) {
        updateButtons(existing)
        return;
    }

    if (existing) {
        existing.scroller.removeEventListener('scroll', existing.onScroll)
        existing.resizeObserver?.disconnect()
        existing.previous.remove()
        existing.next.remove()
    }

    const buttonHost = scroller === row ? row.parentElement : row
    if (!buttonHost) return;

    row.classList.add('vt-carousel-row')
    buttonHost.classList.add('vt-carousel-button-host')
    scroller.classList.add('vt-carousel-scroll')
    if (getComputedStyle(buttonHost).position === 'static') buttonHost.style.position = 'relative'

    const previous = makeButton(buttonHost, row, 'previous')
    const next = makeButton(buttonHost, row, 'next')

    const record = {
        row,
        scroller,
        buttonHost,
        previous,
        next,
        drag: null,
        originalScrollBehavior: scroller.style.scrollBehavior,
        onScroll: null
    }

    record.onScroll = () => updateButtons(record)
    scroller.addEventListener('scroll', record.onScroll, { passive: true })
    if (typeof ResizeObserver !== 'undefined') {
        record.resizeObserver = new ResizeObserver(() => updateButtons(record))
        record.resizeObserver.observe(scroller)
        record.resizeObserver.observe(row)
    }

    scroller.addEventListener('pointerdown', (event) => {
        if (event.pointerType !== 'mouse' || event.button !== 0) return;
        if (event.target.closest('.vt-carousel-nav, input, textarea, select, [contenteditable="true"]')) return;

        record.drag = {
            pointerId: event.pointerId,
            startX: event.clientX,
            startScrollLeft: scroller.scrollLeft,
            moved: false
        }
        scroller.style.scrollBehavior = 'auto'
        try {
            scroller.setPointerCapture(event.pointerId)
        } catch {}
    })

    scroller.addEventListener('pointermove', (event) => {
        const drag = record.drag
        if (!drag || drag.pointerId !== event.pointerId) return;

        const delta = event.clientX - drag.startX
        if (!drag.moved && Math.abs(delta) < 7) return;

        drag.moved = true
        if (event.cancelable) event.preventDefault()
        scroller.scrollLeft = clampScrollPosition(
            drag.startScrollLeft - delta,
            scroller.scrollWidth,
            scroller.clientWidth
        )
        scroller.classList.add('vt-carousel-dragging')
    })

    const endDrag = (event) => {
        const drag = record.drag
        if (!drag || (event.pointerId !== undefined && drag.pointerId !== event.pointerId)) return;

        if (drag.moved) {
            suppressClickUntil = Date.now() + 450
            suppressClickRow = row
        }
        record.drag = null
        scroller.classList.remove('vt-carousel-dragging')
        scroller.style.scrollBehavior = record.originalScrollBehavior
        updateButtons(record)
    }

    scroller.addEventListener('pointerup', endDrag)
    scroller.addEventListener('pointercancel', endDrag)
    scroller.addEventListener('lostpointercapture', endDrag)

    records.set(row, record)
    updateButtons(record)
}

function scan(root = document) {
    if (root.matches?.(ROW_SELECTOR)) attachRow(root)
    for (const row of root.querySelectorAll?.(ROW_SELECTOR) ?? []) attachRow(row)
}

function initialize() {
    if (!document.body || document.getElementById('vt-mouse-carousel-style')) return;

    const style = document.createElement('style')
    style.id = 'vt-mouse-carousel-style'
    style.textContent = `
        .vt-carousel-scroll {
            overflow-x: auto !important;
            overflow-y: hidden !important;
            scrollbar-width: none !important;
            -webkit-overflow-scrolling: touch;
            overscroll-behavior-x: contain;
            cursor: grab;
        }
        .vt-carousel-scroll::-webkit-scrollbar {
            display: none !important;
        }
        .vt-carousel-scroll.vt-carousel-dragging {
            cursor: grabbing !important;
            user-select: none !important;
            scroll-behavior: auto !important;
        }
        .vt-carousel-button-host > .vt-carousel-nav {
            position: absolute;
            top: 50%;
            z-index: 10000;
            width: 42px;
            height: 68px;
            padding: 0;
            border: 1px solid rgba(255,255,255,.22);
            border-radius: 9px;
            background: rgba(20,20,20,.82);
            color: #fff;
            font: 36px/1 Arial, sans-serif;
            cursor: pointer;
            transform: translateY(-50%);
            box-shadow: 0 2px 12px rgba(0,0,0,.35);
        }
        .vt-carousel-button-host > .vt-carousel-nav-previous { left: 4px; }
        .vt-carousel-button-host > .vt-carousel-nav-next { right: 4px; }
        .vt-carousel-button-host > .vt-carousel-nav:hover,
        .vt-carousel-button-host > .vt-carousel-nav:focus-visible {
            background: rgba(45,45,45,.98);
            outline: 2px solid rgba(255,255,255,.9);
            outline-offset: 2px;
        }
        .vt-carousel-button-host > .vt-carousel-nav[hidden] {
            display: none !important;
        }
    `
    document.head.appendChild(style)

    document.addEventListener('click', (event) => {
        if (Date.now() > suppressClickUntil) {
            suppressClickRow = null
            return;
        }
        if (event.target.closest?.('.vt-carousel-nav')) return;
        const clickedRow = event.target.closest?.(ROW_SELECTOR)
        if (!clickedRow || clickedRow !== suppressClickRow) return;
        event.preventDefault()
        event.stopPropagation()
        event.stopImmediatePropagation()
        suppressClickUntil = 0
        suppressClickRow = null
    }, true)

    scan()
    const observer = new MutationObserver((mutations) => {
        for (const mutation of mutations) {
            if (mutation.target?.nodeType === Node.ELEMENT_NODE) {
                const row = mutation.target.matches(ROW_SELECTOR)
                    ? mutation.target
                    : mutation.target.closest(ROW_SELECTOR)
                if (row) attachRow(row)
            }
            for (const node of mutation.addedNodes) {
                if (node.nodeType === Node.ELEMENT_NODE) scan(node)
            }
        }
    })
    observer.observe(document.body, { childList: true, subtree: true })

    window.addEventListener('resize', () => scan(), { passive: true })
}

module.exports = () => {
    if (document.body) initialize();
    else document.addEventListener('DOMContentLoaded', initialize, { once: true });
};

module.exports.canScrollHorizontally = canScrollHorizontally;
module.exports.calculateScrollStep = calculateScrollStep;
module.exports.clampScrollPosition = clampScrollPosition;
