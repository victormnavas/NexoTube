// Two shelf controls that send native LEFT and RIGHT keyboard input.
const { ipcRenderer } = require('electron');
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

const CARD_SELECTOR = [
    'ytlr-video-renderer', 'ytlr-compact-video-renderer', 'ytlr-movie-renderer',
    'ytlr-rich-item-renderer', 'ytlr-playlist-video-renderer',
    'ytlr-compact-radio-renderer',
    'a[href*="/watch"], a[href*="/playlist"]'
].join(',');

function getShelfFromTarget(target) {
    if (!target || target.nodeType !== Node.ELEMENT_NODE) return null;
    return target.closest(ROW_SELECTOR);
}

function getVisibleCardBounds(row, viewportWidth, viewportHeight) {
    if (!row?.querySelectorAll) return null;
    const visible = [...row.querySelectorAll(CARD_SELECTOR)]
        .map(card => card.getBoundingClientRect())
        .filter(rect => rect.width >= 100 && rect.height >= 80 &&
            rect.right > 0 && rect.left < viewportWidth &&
            rect.bottom > 0 && rect.top < viewportHeight);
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

function initialize() {
    if (!document.body || document.getElementById('vt-shelf-controller')) return;

    const overlay = document.createElement('div');
    overlay.id = 'vt-shelf-controller';
    overlay.hidden = true;
    overlay.setAttribute('aria-label', 'Controles de navegación de la lista');

    const state = { row: null, lastFocused: null, lastPointer: null, overlay, previous: null, next: null };

    // Focus the card under the pointer, then ask Electron to inject a trusted key.
    const pressArrow = direction => {
        if (!state.row?.isConnected) return false;
        const target = state.lastFocused;
        if (target?.isConnected && typeof target.focus === 'function') {
            target.focus({ preventScroll: true });
        }
        ipcRenderer.send('shelf-arrow', direction);
        return true;
    };

    const makeButton = (direction, label, glyph) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'vt-shelf-controller-button vt-shelf-controller-' + direction;
        button.textContent = glyph;
        button.title = label;
        button.setAttribute('aria-label', label);
        button.addEventListener('pointerdown', event => {
            if (event.button !== 0) return;
            event.preventDefault();
            event.stopPropagation();
            pressArrow(direction);
        });
        button.addEventListener('click', event => {
            event.preventDefault();
            event.stopPropagation();
            if (event.detail === 0) pressArrow(direction);
        });
        overlay.appendChild(button);
        return button;
    };

    state.previous = makeButton('left', 'Flecha izquierda', '‹');
    state.next = makeButton('right', 'Flecha derecha', '›');
    document.body.appendChild(overlay);

    const style = document.createElement('style');
    style.id = 'vt-shelf-controller-style';
    style.textContent = [
        '#vt-shelf-controller{position:fixed;inset:0;z-index:2147483646;pointer-events:none}',
        '#vt-shelf-controller[hidden]{display:none!important}',
        '#vt-shelf-controller .vt-shelf-controller-button{position:fixed!important;transform:translateY(-50%)!important;display:flex!important;align-items:center!important;justify-content:center!important;width:46px!important;height:70px!important;min-width:46px!important;padding:0!important;border:1px solid rgba(255,255,255,.65)!important;border-radius:11px!important;background:rgba(10,15,22,.9)!important;color:#fff!important;font:42px/1 Arial,sans-serif!important;box-shadow:0 3px 18px rgba(0,0,0,.55)!important;opacity:.96!important;cursor:pointer!important;pointer-events:auto!important;z-index:2147483647!important}',
        '#vt-shelf-controller .vt-shelf-controller-button:hover,#vt-shelf-controller .vt-shelf-controller-button:focus-visible{background:#1769aa!important;outline:2px solid #fff!important;opacity:1!important}'
    ].join('');
    document.head.appendChild(style);

    const activate = (row, target) => {
        state.row = row;
        const focusable = target?.closest?.('a[href],button,[role="button"],[tabindex]:not([tabindex="-1"]),.focusable,.vt-focusable') ||
            target?.closest?.(CARD_SELECTOR);
        state.lastFocused = focusable && row.contains(focusable) ? focusable : null;
        positionOverlay();
    };

    function positionOverlay() {
        if (!state.row?.isConnected) {
            overlay.hidden = true;
            return;
        }
        const rect = state.row.getBoundingClientRect();
        if (rect.width < 80 || rect.height < 35 || rect.bottom < 0 || rect.top > innerHeight) {
            overlay.hidden = true;
            return;
        }
        const bounds = getVisibleCardBounds(state.row, innerWidth, innerHeight) || {
            left: Math.max(96, rect.left),
            right: Math.min(innerWidth, rect.right),
            top: rect.top,
            bottom: rect.bottom
        };
        const positions = calculateControlPositions(bounds, innerWidth, innerHeight);
        if (!positions) {
            overlay.hidden = true;
            return;
        }
        overlay.hidden = false;
        state.previous.style.left = positions.previousLeft + 'px';
        state.next.style.left = positions.nextLeft + 'px';
        state.previous.style.top = positions.centerY + 'px';
        state.next.style.top = positions.centerY + 'px';
    }

    window.addEventListener('pointermove', event => {
        state.lastPointer = { x: event.clientX, y: event.clientY };
        if (event.target?.closest?.('#vt-shelf-controller')) return;
        const row = getShelfFromTarget(event.target);
        if (row) activate(row, event.target);
        else {
            state.row = null;
            state.lastFocused = null;
            overlay.hidden = true;
        }
    }, true);

    window.addEventListener('scroll', positionOverlay, true);
    window.addEventListener('resize', positionOverlay, { passive: true });

    const observer = new MutationObserver(() => {
        if (!state.row?.isConnected) {
            state.row = null;
            state.lastFocused = null;
            if (state.lastPointer) {
                const target = document.elementFromPoint(state.lastPointer.x, state.lastPointer.y);
                const replacement = getShelfFromTarget(target);
                if (replacement) activate(replacement, target);
                else overlay.hidden = true;
            } else overlay.hidden = true;
        } else positionOverlay();
    });
    observer.observe(document.body, { childList: true, subtree: true });
}

module.exports = () => {
    if (document.body) initialize();
    else document.addEventListener('DOMContentLoaded', initialize, { once: true });
};
module.exports.getVisibleCardBounds = getVisibleCardBounds;
module.exports.calculateControlPositions = calculateControlPositions;
module.exports.ROW_SELECTOR = ROW_SELECTOR;
