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
const CARD_SELECTOR = [
    'ytlr-video-renderer', 'ytlr-compact-video-renderer', 'ytlr-movie-renderer',
    'ytlr-rich-item-renderer', 'ytlr-playlist-video-renderer',
    'ytlr-compact-radio-renderer', 'a[href*="/watch"], a[href*="/playlist"]'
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
function getVisibleCardBounds(row, viewportWidth, viewportHeight) {
    if (!row?.querySelectorAll) return null;
    const cards = [...row.querySelectorAll(CARD_SELECTOR)];
    const visible = cards.map(card => card.getBoundingClientRect()).filter(rect =>
        rect.width >= 100 && rect.height >= 80 && rect.right > 0 &&
        rect.left < viewportWidth && rect.bottom > 0 && rect.top < viewportHeight
    );
    if (!visible.length) return null;
    return {
        left: Math.max(0, Math.min(...visible.map(rect => rect.left))),
        right: Math.min(viewportWidth, Math.max(...visible.map(rect => rect.right))),
        top: Math.max(0, Math.min(...visible.map(rect => rect.top))),
        bottom: Math.min(viewportHeight, Math.max(...visible.map(rect => rect.bottom)))
    };
}
function calculateControlPositions(bounds, viewportWidth, viewportHeight) {
    if (!bounds || bounds.right - bounds.left < 120 || bounds.bottom - bounds.top < 60) return null;
    const centerY = Math.max(42, Math.min(viewportHeight - 42, (bounds.top + bounds.bottom) / 2));
    return {
        previousLeft: Math.max(4, Math.min(viewportWidth - 50, bounds.left + 6)),
        nextLeft: Math.max(4, Math.min(viewportWidth - 50, bounds.right - 52)),
        centerY
    };
}
function updateButtonState(state) {
    // Leanback selection is focus-driven. A native scrollLeft can move a
    // translated/overflowing track without changing the selected video, so
    // never disable arrows or choose navigation mode from scroll metrics.
    state.scroller = null;
    state.previous.disabled = false;
    state.next.disabled = false;
    state.previous.dataset.mode = 'leanback';
    state.next.dataset.mode = 'leanback';
}
function scrollShelf(state, direction) {
    if (!state.row?.isConnected) return false;

    // Restore the last card under the pointer. Leanback advances its selected
    // item from focus + Starboard key codes; changing scrollLeft alone is not
    // equivalent and was the reason the arrow could appear to do nothing.
    let focusTarget = state.lastFocused;
    if (!focusTarget?.isConnected || !state.row.contains(focusTarget)) {
        focusTarget = state.row.querySelector(
            '.focusable, .vt-focusable, [tabindex]:not([tabindex="-1"]), a[href], [role="button"]'
        );
    }
    if (focusTarget && typeof focusTarget.focus === 'function') {
        focusTarget.focus({ preventScroll: true });
        state.lastFocused = focusTarget;
    }

    // Match the exact dispatch path used by the working mouse-wheel controls.
    dispatchLeanbackArrow(direction);
    requestAnimationFrame(() => {
        if (state.row?.isConnected) updateButtonState(state);
    });
    return true;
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
    // Anchor controls to the actual visible video cards, not the shelf renderer's
    // outer box (which can extend into YouTube's Home/Music navigation area).
    const cardBounds = getVisibleCardBounds(state.row, innerWidth, innerHeight);
    const safeBounds = cardBounds || {
        left: Math.max(96, rect.left),
        right: Math.min(innerWidth, rect.right),
        top: rect.top,
        bottom: rect.bottom
    };
    const positions = calculateControlPositions(safeBounds, innerWidth, innerHeight);
    if (!positions) {
        state.overlay.hidden = true;
        return;
    }
    state.overlay.hidden = false;
    state.previous.style.left = positions.previousLeft + 'px';
    state.next.style.left = positions.nextLeft + 'px';
    state.previous.style.top = positions.centerY + 'px';
    state.next.style.top = positions.centerY + 'px';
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
            if (event.button !== 0) return;
            // Activate from pointerdown itself. Relying on click after cancelling
            // pointerdown is inconsistent in Chromium/Electron and can swallow
            // the only event that used to invoke shelf navigation.
            event.preventDefault();
            event.stopPropagation();
            state.ignoreNextButtonClick = true;
            if (state.row?.isConnected) scrollShelf(state, direction);
        });
        button.addEventListener('click', event => {
            event.preventDefault();
            event.stopPropagation();
            // Pointer activation already ran on pointerdown. Keep click only
            // for keyboard/accessibility activation (detail === 0).
            if (state.ignoreNextButtonClick) {
                state.ignoreNextButtonClick = false;
                return;
            }
            if (event.detail === 0 && state.row?.isConnected) {
                scrollShelf(state, direction);
            }
        });
        overlay.appendChild(button);
        return button;
    };
    const state = {
        row: null, scroller: null, lastFocused: null, drag: null, ignoreNextButtonClick: false,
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
            const focusable = target.closest?.('a[href],button,[role="button"],[tabindex]:not([tabindex="-1"]),.focusable,.vt-focusable') ||
                target.closest?.('ytlr-video-renderer,ytlr-compact-video-renderer,ytlr-movie-renderer,ytlr-rich-item-renderer,ytlr-playlist-video-renderer');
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
module.exports.getVisibleCardBounds = getVisibleCardBounds;
module.exports.calculateControlPositions = calculateControlPositions;
module.exports.dispatchLeanbackArrow = dispatchLeanbackArrow;
module.exports.ROW_SELECTOR = ROW_SELECTOR;
