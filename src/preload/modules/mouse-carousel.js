// Mouse-first shelf navigation: explicit edge buttons, no pointer dragging.
// Pointer capture is intentionally not used: it conflicts with Leanback focus
// handling and can leave the shelf feeling "stuck" after a mouse gesture.

const ROW_SELECTOR = [
    'ytlr-horizontal-list-renderer', 'ytlr-horizontal-card-list-renderer',
    'ytlr-rich-shelf-renderer', 'ytlr-movie-shelf-renderer',
    'ytlr-shelf-renderer', 'ytlr-item-section-renderer',
    '.ytlr-horizontal-list-renderer', '.ytlr-horizontal-card-list-renderer'
].join(',');
const INNER_SCROLL_SELECTOR = '#items, .items, [role="list"], [role="listbox"], [class*="items"], [class*="list"]';
const records = new WeakMap();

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
    // Match the exact event shape used by VacuumTube's working mouse wheel
    // navigation. Leanback listens for Starboard key codes (32782/32783),
    // not the browser's standard ArrowLeft/ArrowRight values (37/39).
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
function makeButton(host, row, direction) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'vt-carousel-nav vt-carousel-nav-' + direction;
    button.textContent = direction === 'next' ? '›' : '‹';
    button.title = direction === 'next' ? 'Ver siguientes videos' : 'Ver videos anteriores';
    button.setAttribute('aria-label', button.title);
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
    if (record.scroller && canScrollHorizontally(record.scroller)) {
        const max = Math.max(0, record.scroller.scrollWidth - record.scroller.clientWidth);
        const pos = clampScrollPosition(record.scroller.scrollLeft, record.scroller.scrollWidth, record.scroller.clientWidth);
        record.previous.disabled = pos <= 2;
        record.next.disabled = pos >= max - 2;
    } else {
        // Leanback shelves move by focus events; their true bounds are not
        // exposed as scrollLeft, so keep both controls available.
        record.previous.disabled = false;
        record.next.disabled = false;
    }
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
            if (scroller) {
                scroller.classList.add('vt-carousel-scroll');
                scroller.addEventListener('scroll', existing.onScroll, { passive: true });
            }
        }
        updateButtons(existing);
        return;
    }

    const host = row.parentElement || row;
    row.classList.add('vt-carousel-row');
    host.classList.add('vt-carousel-button-host');
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    if (scroller) scroller.classList.add('vt-carousel-scroll');

    const record = { row, host, scroller, previous: null, next: null, onScroll: null };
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
        '.vt-carousel-scroll{overflow-x:auto!important;overflow-y:hidden!important;scrollbar-width:none!important;overscroll-behavior-x:contain}',
        '.vt-carousel-scroll::-webkit-scrollbar{display:none!important}',
        '.vt-carousel-button-host>.vt-carousel-nav{position:absolute!important;top:50%!important;z-index:2147483000!important;display:flex!important;align-items:center!important;justify-content:center!important;width:48px!important;height:76px!important;min-width:48px!important;padding:0!important;border:1px solid rgba(255,255,255,.55)!important;border-radius:12px!important;background:rgba(12,16,22,.9)!important;color:#fff!important;font:42px/1 Arial,sans-serif!important;opacity:.95!important;cursor:pointer!important;transform:translateY(-50%)!important;box-shadow:0 3px 16px rgba(0,0,0,.5)!important;pointer-events:auto!important}',
        '.vt-carousel-button-host>.vt-carousel-nav-previous{left:6px!important}',
        '.vt-carousel-button-host>.vt-carousel-nav-next{right:6px!important}',
        '.vt-carousel-button-host>.vt-carousel-nav:hover,.vt-carousel-button-host>.vt-carousel-nav:focus-visible{background:#1769aa!important;opacity:1!important;outline:2px solid #fff!important}',
        '.vt-carousel-button-host>.vt-carousel-nav:disabled{opacity:.38!important;cursor:default!important}'
    ].join('');
    document.head.appendChild(style);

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
module.exports.createLeanbackKeyEvent = createLeanbackKeyEvent;
