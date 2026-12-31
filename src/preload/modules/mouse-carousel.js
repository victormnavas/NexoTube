// Mouse-first navigation for YouTube Leanback shelves.
// Leanback may move cards with remote key events instead of native overflow.

const ROW_SELECTOR = [
    'ytlr-horizontal-list-renderer', 'ytlr-horizontal-card-list-renderer',
    'ytlr-rich-shelf-renderer', 'ytlr-movie-shelf-renderer',
    'ytlr-shelf-renderer', 'ytlr-item-section-renderer',
    '.ytlr-horizontal-list-renderer', '.ytlr-horizontal-card-list-renderer'
].join(',');
const INNER_SCROLL_SELECTOR = '#items, .items, [role="list"], [role="listbox"], [class*="items"], [class*="list"]';
const records = new WeakMap();
let suppressClickUntil = 0;
let suppressClickRow = null;

function canScrollHorizontally(element) {
    return !!element && element.clientWidth > 0 && element.scrollWidth > element.clientWidth + 4;
}
function calculateScrollStep(clientWidth) {
    return Math.max(180, Math.round((Number(clientWidth) || 0) * 0.8));
}
function clampScrollPosition(scrollLeft, scrollWidth, clientWidth) {
    const max = Math.max(0, (Number(scrollWidth) || 0) - (Number(clientWidth) || 0));
    return Math.max(0, Math.min(max, Number(scrollLeft) || 0));
}
function dispatchLeanbackArrow(direction) {
    const key = direction === 'next' ? 'ArrowRight' : 'ArrowLeft';
    const keyCode = direction === 'next' ? 32783 : 32782;
    for (const type of ['keydown', 'keyup']) {
        const event = new KeyboardEvent(type, { key, code: key, bubbles: true, cancelable: true });
        try { Object.defineProperty(event, 'keyCode', { get: () => keyCode }); } catch {}
        try { Object.defineProperty(event, 'which', { get: () => keyCode }); } catch {}
        document.dispatchEvent(event);
    }
}
function findScroller(row) {
    const candidates = [...row.querySelectorAll(INNER_SCROLL_SELECTOR), row];
    return candidates.find(canScrollHorizontally) || null;
}
function scrollRecord(record, direction) {
    const scroller = record.scroller;
    if (scroller && canScrollHorizontally(scroller)) {
        const step = calculateScrollStep(scroller.clientWidth);
        scroller.scrollBy({ left: direction === 'next' ? step : -step, behavior: 'smooth' });
    } else {
        dispatchLeanbackArrow(direction);
    }
}
function makeButton(host, row, direction) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'vt-carousel-nav vt-carousel-nav-' + direction;
    button.textContent = direction === 'next' ? '›' : '‹';
    button.title = direction === 'next' ? 'Ver siguientes videos' : 'Ver videos anteriores';
    button.setAttribute('aria-label', button.title);
    button.addEventListener('pointerdown', event => event.stopPropagation());
    button.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        const record = records.get(row);
        if (record) scrollRecord(record, direction);
    });
    host.appendChild(button);
    return button;
}
function updateButtons(record) {
    const scroller = record.scroller;
    if (scroller && canScrollHorizontally(scroller)) {
        const max = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
        const pos = clampScrollPosition(scroller.scrollLeft, scroller.scrollWidth, scroller.clientWidth);
        record.previous.disabled = pos <= 2;
        record.next.disabled = pos >= max - 2;
    } else {
        record.previous.disabled = false;
        record.next.disabled = false;
    }
}
function attachRow(row) {
    if (!row || !row.isConnected) return;
    const existing = records.get(row);
    const scroller = findScroller(row);
    if (existing) {
        if (existing.scroller !== scroller) {
            existing.scroller?.removeEventListener('scroll', existing.onScroll);
            existing.resizeObserver?.disconnect();
            existing.scroller = scroller;
            if (scroller) scroller.addEventListener('scroll', existing.onScroll, { passive: true });
        }
        updateButtons(existing);
        return;
    }

    const host = row.parentElement || row;
    row.classList.add('vt-carousel-row');
    host.classList.add('vt-carousel-button-host');
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    if (scroller) scroller.classList.add('vt-carousel-scroll');

    const record = { row, host, scroller, drag: null, previous: null, next: null, onScroll: null };
    record.previous = makeButton(host, row, 'previous');
    record.next = makeButton(host, row, 'next');
    record.onScroll = () => updateButtons(record);
    scroller?.addEventListener('scroll', record.onScroll, { passive: true });

    if (typeof ResizeObserver !== 'undefined') {
        record.resizeObserver = new ResizeObserver(() => {
            const nextScroller = findScroller(row);
            if (nextScroller !== record.scroller) {
                record.scroller?.removeEventListener('scroll', record.onScroll);
                record.scroller = nextScroller;
                if (nextScroller) {
                    nextScroller.classList.add('vt-carousel-scroll');
                    nextScroller.addEventListener('scroll', record.onScroll, { passive: true });
                }
            }
            updateButtons(record);
        });
        record.resizeObserver.observe(row);
    }

    const dragSurface = scroller || row;
    dragSurface.addEventListener('pointerdown', event => {
        if (event.pointerType !== 'mouse' || event.button !== 0) return;
        if (event.target.closest('.vt-carousel-nav, button, a, input, textarea, select, [contenteditable="true"]')) return;
        record.drag = { id: event.pointerId, x: event.clientX, lastX: event.clientX, moved: false, remainder: 0 };
        try { dragSurface.setPointerCapture(event.pointerId); } catch {}
    });
    dragSurface.addEventListener('pointermove', event => {
        const drag = record.drag;
        if (!drag || drag.id !== event.pointerId) return;
        const delta = event.clientX - drag.lastX;
        if (!drag.moved && Math.abs(event.clientX - drag.x) < 8) return;
        drag.moved = true;
        event.preventDefault();
        if (record.scroller && canScrollHorizontally(record.scroller)) {
            record.scroller.scrollLeft = clampScrollPosition(
                record.scroller.scrollLeft - delta, record.scroller.scrollWidth, record.scroller.clientWidth
            );
        } else {
            drag.remainder += delta;
            while (Math.abs(drag.remainder) >= 64) {
                const direction = drag.remainder < 0 ? 'next' : 'previous';
                dispatchLeanbackArrow(direction);
                drag.remainder += drag.remainder < 0 ? 64 : -64;
            }
        }
        drag.lastX = event.clientX;
        row.classList.add('vt-carousel-dragging');
    });
    const endDrag = event => {
        if (!record.drag || (event.pointerId !== undefined && record.drag.id !== event.pointerId)) return;
        if (record.drag.moved) {
            suppressClickUntil = Date.now() + 500;
            suppressClickRow = row;
        }
        record.drag = null;
        row.classList.remove('vt-carousel-dragging');
        updateButtons(record);
    };
    dragSurface.addEventListener('pointerup', endDrag);
    dragSurface.addEventListener('pointercancel', endDrag);
    dragSurface.addEventListener('lostpointercapture', endDrag);

    records.set(row, record);
    updateButtons(record);
}
function scan(root = document) {
    if (root.matches?.(ROW_SELECTOR)) attachRow(root);
    for (const row of root.querySelectorAll?.(ROW_SELECTOR) ?? []) attachRow(row);
}
function initialize() {
    if (!document.body || document.getElementById('vt-mouse-carousel-style')) return;
    const style = document.createElement('style');
    style.id = 'vt-mouse-carousel-style';
    style.textContent = [
        '.vt-carousel-scroll{overflow-x:auto!important;overflow-y:hidden!important;scrollbar-width:none!important;overscroll-behavior-x:contain;cursor:grab!important}',
        '.vt-carousel-scroll::-webkit-scrollbar{display:none!important}',
        '.vt-carousel-dragging{cursor:grabbing!important;user-select:none!important}',
        '.vt-carousel-button-host>.vt-carousel-nav{position:absolute!important;top:50%!important;z-index:2147483000!important;display:flex!important;align-items:center!important;justify-content:center!important;width:48px!important;height:76px!important;min-width:48px!important;padding:0!important;border:1px solid rgba(255,255,255,.45)!important;border-radius:12px!important;background:rgba(12,16,22,.88)!important;color:#fff!important;font:42px/1 Arial,sans-serif!important;opacity:.92!important;cursor:pointer!important;transform:translateY(-50%)!important;box-shadow:0 3px 16px rgba(0,0,0,.5)!important;pointer-events:auto!important}',
        '.vt-carousel-button-host>.vt-carousel-nav-previous{left:6px!important}',
        '.vt-carousel-button-host>.vt-carousel-nav-next{right:6px!important}',
        '.vt-carousel-button-host>.vt-carousel-nav:hover,.vt-carousel-button-host>.vt-carousel-nav:focus-visible{background:#1769aa!important;opacity:1!important;outline:2px solid #fff!important}',
        '.vt-carousel-button-host>.vt-carousel-nav:disabled{opacity:.42!important;cursor:default!important}'
    ].join('');
    document.head.appendChild(style);

    document.addEventListener('click', event => {
        if (Date.now() > suppressClickUntil) { suppressClickRow = null; return; }
        if (event.target.closest?.('.vt-carousel-nav')) return;
        const clickedRow = event.target.closest?.(ROW_SELECTOR);
        if (!clickedRow || clickedRow !== suppressClickRow) return;
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        suppressClickUntil = 0;
        suppressClickRow = null;
    }, true);

    scan();
    const observer = new MutationObserver(mutations => {
        for (const mutation of mutations) {
            const target = mutation.target?.nodeType === Node.ELEMENT_NODE ? mutation.target : null;
            if (target) {
                const row = target.matches(ROW_SELECTOR) ? target : target.closest(ROW_SELECTOR);
                if (row) attachRow(row);
            }
            for (const node of mutation.addedNodes) if (node.nodeType === Node.ELEMENT_NODE) scan(node);
        }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('resize', () => scan(), { passive: true });
}
module.exports = () => {
    if (document.body) initialize();
    else document.addEventListener('DOMContentLoaded', initialize, { once: true });
};
module.exports.canScrollHorizontally = canScrollHorizontally;
module.exports.calculateScrollStep = calculateScrollStep;
module.exports.clampScrollPosition = clampScrollPosition;
module.exports.dispatchLeanbackArrow = dispatchLeanbackArrow;
