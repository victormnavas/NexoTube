// Persistent mouse-first shelf navigation for YouTube Leanback.
// A single overlay lives under document.body, never inside YouTube's virtualized
// shelf DOM. The active shelf is selected from pointer position and re-evaluated
// after YouTube rerenders. Native horizontal scrolling is preferred; Leanback
// key codes are the fallback for shelves implemented with translated tracks.
const ROW_SELECTOR = [
    'ytlr-horizontal-list-renderer',
    'ytlr-horizontal-card-list-renderer',
    'ytlr-rich-shelf-renderer',
    'ytlr-movie-shelf-renderer',
    'ytlr-shelf-renderer',
    'ytlr-item-section-renderer',
    '.ytlr-horizontal-list-renderer',
    '.ytlr-horizontal-card-list-renderer'
].join(',');
const SCROLLER_SELECTOR = [
    '#items', '.items', '[role="list"]', '[role="listbox"]',
    '[class*="items"]', '[class*="list"]', '[class*="carousel"]'
].join(',');
const DRAG_THRESHOLD = 7;
const KEY_DRAG_STEP = 72;
const KEY_LEFT = 32782;
const KEY_RIGHT = 32783;

function canScrollHorizontally(element) {
    return !!element && element.clientWidth > 0 && element.scrollWidth > element.clientWidth + 4;
}
function isNativeHorizontalScroller(element, overflowX) {
    return canScrollHorizontally(element) &&
        ['auto', 'scroll', 'overlay', 'hidden'].includes(String(overflowX || '').toLowerCase());
}
function calculateScrollStep(clientWidth) {
    return Math.max(180, Math.round((Number(clientWidth) || 0) * 0.8));
}
function clampScrollPosition(scrollLeft, scrollWidth, clientWidth) {
    const max = Math.max(0, (Number(scrollWidth) || 0) - (Number(clientWidth) || 0));
    return Math.max(0, Math.min(max, Number(scrollLeft) || 0));
}
function createLeanbackKeyEvent(type, keyCode) {
    // Match the exact event construction already used by NexoTube's working
    // mouse-wheel navigation. Leanback reads Starboard keyCode values.
    const event = new Event(type);
    event.keyCode = keyCode;
    return event;
}
function dispatchLeanbackArrow(direction) {
    const keyCode = direction === 'next' ? KEY_RIGHT : KEY_LEFT;
    document.dispatchEvent(createLeanbackKeyEvent('keydown', keyCode));
    document.dispatchEvent(createLeanbackKeyEvent('keyup', keyCode));
}
function findScroller(row) {
    if (!row) return null;
    const candidates = [...row.querySelectorAll(SCROLLER_SELECTOR), row];
    // Do not mistake a wide but non-scrollable wrapper for the carousel track:
    // assigning scrollLeft to such an element changes a number but moves no UI.
    for (const candidate of candidates) {
        if (!canScrollHorizontally(candidate)) continue;
        const overflowX = window.getComputedStyle(candidate).overflowX;
        if (isNativeHorizontalScroller(candidate, overflowX)) return candidate;
    }
    return null;
}
function getShelfFromTarget(target) {
    if (!target || target.nodeType !== Node.ELEMENT_NODE) return null;
    return target.closest(ROW_SELECTOR);
}
function updateButtonState(state) {
    const row = state.row;
    const scroller = findScroller(row);
    state.scroller = scroller;
    const scrollable = canScrollHorizontally(scroller);
    state.previous.disabled = scrollable && scroller.scrollLeft <= 2;
    state.next.disabled = scrollable &&
        scroller.scrollLeft >= scroller.scrollWidth - scroller.clientWidth - 2;
    state.previous.dataset.mode = scrollable ? 'scroll' : 'leanback';
    state.next.dataset.mode = scrollable ? 'scroll' : 'leanback';
}
function scrollShelf(state, direction) {
    if (!state.row?.isConnected) return;
    const scroller = findScroller(state.row);
    state.scroller = scroller;
    if (scroller && isNativeHorizontalScroller(scroller, window.getComputedStyle(scroller).overflowX)) {
        const step = calculateScrollStep(scroller.clientWidth);
        const before = scroller.scrollLeft;
        const requested = before + (direction === 'next' ? step : -step);
        scroller.scrollLeft = clampScrollPosition(requested, scroller.scrollWidth, scroller.clientWidth);
        // If the browser refuses to move this track, use Leanback's own
        // navigation action instead of silently consuming the click.
        if (Math.abs(scroller.scrollLeft - before) < 1) {
            dispatchLeanbackArrow(direction);
        }
        requestAnimationFrame(() => updateButtonState(state));
    } else {
        // Restore focus to the card under the pointer before sending the same
        // Starboard key event used by the already-working wheel navigation.
        if (state.lastFocused?.isConnected) {
            state.lastFocused.focus({ preventScroll: true });
        }
        dispatchLeanbackArrow(direction);
    }
}
function positionOverlay(state) {
    if (!state.row?.isConnected) {
        state.overlay.hidden = true;
        return;
    }
    const rect = state.row.getBoundingClientRect();
    if (rect.width < 80 || rect.height < 35 || rect.bottom < 0 || rect.top > innerHeight) {
        state.overlay.hidden = true;
        return;
    }
    state.overlay.hidden = false;
    const centerY = Math.max(42, Math.min(innerHeight - 42, rect.top + rect.height / 2));
    state.previous.style.left = Math.max(8, rect.left + 8) + 'px';
    state.next.style.left = Math.min(innerWidth - 54, rect.right - 54) + 'px';
    state.previous.style.top = centerY + 'px';
    state.next.style.top = centerY + 'px';
    updateButtonState(state);
}
function initialize() {
    if (!document.body || document.getElementById('vt-shelf-controller')) return;

    const overlay = document.createElement('div');
    overlay.id = 'vt-shelf-controller';
    overlay.hidden = true;
    overlay.setAttribute('aria-label', 'Controles de navegación de la lista');
    const makeButton = (direction, label, glyph) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'vt-shelf-controller-button vt-shelf-controller-' + direction;
        button.textContent = glyph;
        button.title = label;
        button.setAttribute('aria-label', label);
        button.addEventListener('pointerdown', event => {
            event.preventDefault();
            event.stopPropagation();
            const focused = state.lastFocused;
            if (focused?.isConnected && typeof focused.focus === 'function') {
                focused.focus({ preventScroll: true });
            }
        });
        button.addEventListener('click', event => {
            event.preventDefault();
            event.stopPropagation();
            if (state.row?.isConnected) scrollShelf(state, direction);
        });
        overlay.appendChild(button);
        return button;
    };
    const state = {
        row: null, scroller: null, lastFocused: null, drag: null,
        lastPointer: null, suppressClickUntil: 0, overlay,
        previous: null, next: null
    };
    state.previous = makeButton('previous', 'Ver videos anteriores', '‹');
    state.next = makeButton('next', 'Ver siguientes videos', '›');
    document.body.appendChild(overlay);

    const style = document.createElement('style');
    style.id = 'vt-shelf-controller-style';
    style.textContent = [
        '#vt-shelf-controller{position:fixed;inset:0;z-index:2147483646;pointer-events:none}',
        '#vt-shelf-controller[hidden]{display:none!important}',
        '#vt-shelf-controller .vt-shelf-controller-button{position:fixed!important;transform:translateY(-50%)!important;display:flex!important;align-items:center!important;justify-content:center!important;width:46px!important;height:70px!important;min-width:46px!important;padding:0!important;border:1px solid rgba(255,255,255,.65)!important;border-radius:11px!important;background:rgba(10,15,22,.9)!important;color:#fff!important;font:42px/1 Arial,sans-serif!important;box-shadow:0 3px 18px rgba(0,0,0,.55)!important;opacity:.96!important;cursor:pointer!important;pointer-events:auto!important;z-index:2147483647!important}',
        '#vt-shelf-controller .vt-shelf-controller-button:hover,#vt-shelf-controller .vt-shelf-controller-button:focus-visible{background:#1769aa!important;outline:2px solid #fff!important;opacity:1!important}',
        '#vt-shelf-controller .vt-shelf-controller-button:disabled{opacity:.3!important;cursor:default!important}',
        'body.vt-shelf-dragging,body.vt-shelf-dragging *{cursor:grabbing!important;user-select:none!important}'
    ].join('');
    document.head.appendChild(style);

    const activate = row => {
        if (!row?.isConnected) return;
        if (state.row !== row) {
            state.row = row;
            state.scroller = findScroller(row);
        }
        positionOverlay(state);
    };
    const hideIfOutside = target => {
        if (target?.closest?.('#vt-shelf-controller')) return;
        const row = getShelfFromTarget(target);
        if (row) {
            activate(row);
            const focusable = target.closest?.('a[href],button,[role="button"],[tabindex]:not([tabindex="-1"])');
            if (focusable && state.row.contains(focusable)) state.lastFocused = focusable;
        } else {
            state.row = null;
            state.lastFocused = null;
            overlay.hidden = true;
        }
    };

    // Capture pointer movement globally: controls are independent from YouTube
    // DOM, while the active list follows whichever shelf the user points at.
    window.addEventListener('pointermove', event => {
        state.lastPointer = { x: event.clientX, y: event.clientY };
        if (state.drag && event.pointerId === state.drag.pointerId) {
            const drag = state.drag;
            const delta = event.clientX - drag.startX;
            if (!drag.moved && Math.abs(delta) < DRAG_THRESHOLD) return;
            drag.moved = true;
            document.body.classList.add('vt-shelf-dragging');
            const scroller = findScroller(drag.row);
            if (canScrollHorizontally(scroller)) {
                scroller.scrollLeft = clampScrollPosition(
                    drag.startScroll - delta, scroller.scrollWidth, scroller.clientWidth
                );
            } else {
                const incremental = event.clientX - drag.lastX;
                drag.keyRemainder += incremental;
                while (Math.abs(drag.keyRemainder) >= KEY_DRAG_STEP) {
                    dispatchLeanbackArrow(drag.keyRemainder < 0 ? 'next' : 'previous');
                    drag.keyRemainder += drag.keyRemainder < 0 ? KEY_DRAG_STEP : -KEY_DRAG_STEP;
                }
            }
            drag.lastX = event.clientX;
            positionOverlay(state);
            event.preventDefault();
            return;
        }
        hideIfOutside(event.target);
    }, { capture: true, passive: false });

    window.addEventListener('pointerdown', event => {
        if (event.button !== 0 || event.isPrimary === false || event.target.closest?.('#vt-shelf-controller')) return;
        const row = getShelfFromTarget(event.target);
        if (!row) return;
        activate(row);
        const scroller = findScroller(row);
        state.drag = {
            row, pointerId: event.pointerId, startX: event.clientX,
            lastX: event.clientX, startScroll: scroller?.scrollLeft || 0,
            keyRemainder: 0, moved: false
        };
    }, true);

    const finishDrag = event => {
        const drag = state.drag;
        if (!drag || (event.pointerId !== undefined && event.pointerId !== drag.pointerId)) return;
        if (drag.moved) state.suppressClickUntil = Date.now() + 400;
        state.drag = null;
        document.body.classList.remove('vt-shelf-dragging');
    };
    window.addEventListener('pointerup', finishDrag, true);
    window.addEventListener('pointercancel', finishDrag, true);
    window.addEventListener('click', event => {
        if (state.suppressClickUntil && Date.now() < state.suppressClickUntil) {
            event.preventDefault();
            event.stopPropagation();
            event.stopImmediatePropagation();
            state.suppressClickUntil = 0;
        }
    }, true);

    const refresh = () => {
        if (state.row?.isConnected) positionOverlay(state);
        else {
            state.row = null;
            overlay.hidden = true;
        }
    };
    window.addEventListener('scroll', refresh, true);
    window.addEventListener('resize', refresh, { passive: true });
    const observer = new MutationObserver(() => {
        if (!state.row?.isConnected) {
            state.row = null;
            state.lastFocused = null;
            if (state.lastPointer) {
                const underPointer = document.elementFromPoint(state.lastPointer.x, state.lastPointer.y);
                const replacement = getShelfFromTarget(underPointer);
                if (replacement) activate(replacement);
                else overlay.hidden = true;
            } else overlay.hidden = true;
        } else {
            // The row can remain mounted while YouTube replaces its inner track.
            state.scroller = findScroller(state.row);
            updateButtonState(state);
        }
    });
    observer.observe(document.body, { childList: true, subtree: true });
}
module.exports = () => {
    if (document.body) initialize();
    else document.addEventListener('DOMContentLoaded', initialize, { once: true });
};
module.exports.canScrollHorizontally = canScrollHorizontally;
module.exports.isNativeHorizontalScroller = isNativeHorizontalScroller;
module.exports.calculateScrollStep = calculateScrollStep;
module.exports.clampScrollPosition = clampScrollPosition;
module.exports.createLeanbackKeyEvent = createLeanbackKeyEvent;
module.exports.ROW_SELECTOR = ROW_SELECTOR;
