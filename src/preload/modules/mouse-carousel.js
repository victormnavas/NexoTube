// Independent mouse navigation for each YouTube Leanback shelf.
// Buttons live inside their own shelf. Dragging uses window-level pointer
// listeners (never pointer capture), so every gesture ends cleanly on pointerup.
const ROW_SELECTOR = [
    'ytlr-horizontal-list-renderer', 'ytlr-horizontal-card-list-renderer',
    'ytlr-rich-shelf-renderer', 'ytlr-movie-shelf-renderer',
    'ytlr-shelf-renderer', 'ytlr-item-section-renderer',
    '.ytlr-horizontal-list-renderer', '.ytlr-horizontal-card-list-renderer'
].join(',');
const INNER_SCROLL_SELECTOR = '#items, .items, [role="list"], [role="listbox"], [class*="items"], [class*="list"]';
const records = new WeakMap();
const DRAG_THRESHOLD = 6;
const DRAG_KEY_STEP = 84;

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
function createLeanbackKeyEvent(type, keyCode) {
    const event = new Event(type);
    event.keyCode = keyCode;
    return event;
}
function dispatchLeanbackArrow(direction) {
    const keyCode = direction === 'next' ? 32783 : 32782;
    document.dispatchEvent(createLeanbackKeyEvent('keydown', keyCode));
    document.dispatchEvent(createLeanbackKeyEvent('keyup', keyCode));
}
function findScroller(row) {
    const candidates = [...row.querySelectorAll(INNER_SCROLL_SELECTOR), row];
    return candidates.find(canScrollHorizontally) || null;
}
function scrollRecord(record, direction) {
    if (record.scroller && canScrollHorizontally(record.scroller)) {
        const step = calculateScrollStep(record.scroller.clientWidth);
        record.scroller.scrollBy({ left: direction === 'next' ? step : -step, behavior: 'smooth' });
    } else {
        dispatchLeanbackArrow(direction);
    }
}
function makeButton(row, direction) {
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
    row.appendChild(button);
    return button;
}
function updateButtons(record) {
    if (record.scroller && canScrollHorizontally(record.scroller)) {
        const max = Math.max(0, record.scroller.scrollWidth - record.scroller.clientWidth);
        const pos = clampScrollPosition(record.scroller.scrollLeft, record.scroller.scrollWidth, record.scroller.clientWidth);
        record.previous.disabled = pos <= 2;
        record.next.disabled = pos >= max - 2;
    } else {
        record.previous.disabled = false;
        record.next.disabled = false;
    }
}
function isInteractiveTarget(target, row) {
    return !!target?.closest?.('input, textarea, select, .vt-carousel-nav') ||
        !!target?.closest?.('[data-no-shelf-drag]') ||
        !row.contains(target);
}
function installDrag(record) {
    const row = record.row;
    row.addEventListener('pointerdown', event => {
        if (event.button !== 0 || event.isPrimary === false || isInteractiveTarget(event.target, row)) return;
        record.drag = {
            pointerId: event.pointerId,
            startX: event.clientX,
            lastX: event.clientX,
            startScroll: record.scroller?.scrollLeft || 0,
            moved: false,
            keyRemainder: 0
        };
    });

    window.addEventListener('pointermove', event => {
        const drag = record.drag;
        if (!drag || event.pointerId !== drag.pointerId) return;
        const delta = event.clientX - drag.startX;
        if (!drag.moved && Math.abs(delta) < DRAG_THRESHOLD) return;
        drag.moved = true;
        row.classList.add('vt-carousel-dragging');
        if (record.scroller && canScrollHorizontally(record.scroller)) {
            record.scroller.scrollLeft = drag.startScroll - delta;
            updateButtons(record);
        } else {
            const incremental = event.clientX - drag.lastX;
            drag.keyRemainder += incremental;
            while (Math.abs(drag.keyRemainder) >= DRAG_KEY_STEP) {
                dispatchLeanbackArrow(drag.keyRemainder < 0 ? 'next' : 'previous');
                drag.keyRemainder += drag.keyRemainder < 0 ? DRAG_KEY_STEP : -DRAG_KEY_STEP;
            }
        }
        drag.lastX = event.clientX;
        event.preventDefault();
    }, { passive: false });

    const finish = event => {
        const drag = record.drag;
        if (!drag || (event.pointerId !== undefined && event.pointerId !== drag.pointerId)) return;
        if (drag.moved) {
            record.suppressClickUntil = Date.now() + 350;
            row.classList.remove('vt-carousel-dragging');
        }
        record.drag = null;
    };
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', finish);
    row.addEventListener('click', event => {
        if (record.suppressClickUntil && Date.now() < record.suppressClickUntil) {
            event.preventDefault();
            event.stopPropagation();
            event.stopImmediatePropagation();
            record.suppressClickUntil = 0;
        }
    }, true);
}
function attachRow(row) {
    if (!row || !row.isConnected) return;
    const scroller = findScroller(row);
    const existing = records.get(row);
    if (existing) {
        if (existing.scroller !== scroller) {
            existing.scroller?.removeEventListener('scroll', existing.onScroll);
            existing.resizeObserver?.disconnect();
            existing.scroller = scroller;
            scroller?.addEventListener('scroll', existing.onScroll, { passive: true });
        }
        // YouTube replaces shelf contents during navigation and lazy loading.
        // The WeakMap survives that replacement, so restore removed controls.
        if (!existing.previous?.isConnected) existing.previous = makeButton(row, 'previous');
        if (!existing.next?.isConnected) existing.next = makeButton(row, 'next');
        updateButtons(existing);
        return;
    }

    row.classList.add('vt-carousel-row');
    if (getComputedStyle(row).position === 'static') row.style.position = 'relative';
    if (scroller) scroller.classList.add('vt-carousel-scroll');
    const record = { row, scroller, previous: null, next: null, onScroll: null, drag: null, suppressClickUntil: 0 };
    record.onScroll = () => updateButtons(record);
    record.previous = makeButton(row, 'previous');
    record.next = makeButton(row, 'next');
    scroller?.addEventListener('scroll', record.onScroll, { passive: true });
    records.set(row, record);
    installDrag(record);

    if (typeof ResizeObserver !== 'undefined') {
        record.resizeObserver = new ResizeObserver(() => {
            const nextScroller = findScroller(row);
            if (nextScroller !== record.scroller) {
                record.scroller?.removeEventListener('scroll', record.onScroll);
                record.scroller = nextScroller;
                nextScroller?.classList.add('vt-carousel-scroll');
                nextScroller?.addEventListener('scroll', record.onScroll, { passive: true });
            }
            updateButtons(record);
        });
        record.resizeObserver.observe(row);
    }
    updateButtons(record);
}
function scan(root = document) {
    const candidates = [];
    if (root.matches?.(ROW_SELECTOR)) candidates.push(root);
    candidates.push(...(root.querySelectorAll?.(ROW_SELECTOR) ?? []));
    // A parent shelf can wrap another horizontal list. Only attach controls to
    // the innermost actual list so one row never gets controls for another.
    for (const row of candidates) {
        // Prefer the innermost list when a shelf renderer wraps a horizontal
        // list; this prevents duplicate arrows on the same visual carousel.
        if (row.querySelector(ROW_SELECTOR)) continue;
        attachRow(row);
    }
}
function initialize() {
    if (!document.body || document.getElementById('vt-mouse-carousel-style')) return;
    const style = document.createElement('style');
    style.id = 'vt-mouse-carousel-style';
    style.textContent = [
        '.vt-carousel-row{position:relative!important}',
        '.vt-carousel-scroll{overflow-x:auto!important;overflow-y:hidden!important;scrollbar-width:none!important;overscroll-behavior-x:contain}',
        '.vt-carousel-scroll::-webkit-scrollbar{display:none!important}',
        '.vt-carousel-row>.vt-carousel-nav{position:absolute!important;top:50%!important;z-index:2147483000!important;display:flex!important;align-items:center!important;justify-content:center!important;width:46px!important;height:72px!important;min-width:46px!important;padding:0!important;border:1px solid rgba(255,255,255,.6)!important;border-radius:10px!important;background:rgba(12,16,22,.88)!important;color:#fff!important;font:40px/1 Arial,sans-serif!important;opacity:.94!important;cursor:pointer!important;transform:translateY(-50%)!important;box-shadow:0 3px 16px rgba(0,0,0,.5)!important;pointer-events:auto!important}',
        '.vt-carousel-row>.vt-carousel-nav-previous{left:4px!important}',
        '.vt-carousel-row>.vt-carousel-nav-next{right:4px!important}',
        '.vt-carousel-row>.vt-carousel-nav:hover,.vt-carousel-row>.vt-carousel-nav:focus-visible{background:#1769aa!important;opacity:1!important;outline:2px solid #fff!important}',
        '.vt-carousel-row>.vt-carousel-nav:disabled{opacity:.35!important;cursor:default!important}',
        '.vt-carousel-row.vt-carousel-dragging{cursor:grabbing!important;user-select:none!important}'
    ].join('');
    document.head.appendChild(style);
    scan();
    const observer = new MutationObserver(mutations => {
        for (const mutation of mutations) {
            const target = mutation.target?.nodeType === Node.ELEMENT_NODE ? mutation.target : null;
            if (target) {
                // Scan the changed subtree and its shelf ancestors. This catches
                // both newly-created lists and controls removed by YouTube rerenders.
                scan(target);
                let ancestor = target.closest(ROW_SELECTOR);
                while (ancestor) {
                    if (!ancestor.querySelector(ROW_SELECTOR)) attachRow(ancestor);
                    ancestor = ancestor.parentElement?.closest(ROW_SELECTOR) || null;
                }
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
module.exports.createLeanbackKeyEvent = createLeanbackKeyEvent;
module.exports.ROW_SELECTOR = ROW_SELECTOR;
