// Prefer YouTube's highest standard thumbnail variant, with a safe fallback.
const THUMBNAIL_HOSTS = new Set(['i.ytimg.com', 'img.youtube.com']);
const QUALITY_PATTERN = /\/(default|mqdefault|hqdefault|sddefault|0|1|2|3)\.(jpg|webp)(?=$|\?)/i;

function upgradeThumbnailUrl(value) {
    if (typeof value !== 'string' || !value) return value;
    try {
        const url = new URL(value);
        if (!THUMBNAIL_HOSTS.has(url.hostname) || !/\/vi(?:_webp)?\//.test(url.pathname)) return value;
        if (!QUALITY_PATTERN.test(url.pathname)) return value;
        url.pathname = url.pathname.replace(QUALITY_PATTERN, '/maxresdefault.$2');
        return url.toString();
    } catch { return value; }
}
function isVideoThumbnail(image) {
    if (!image || image.tagName !== 'IMG') return false;
    try {
        const parsed = new URL(image.currentSrc || image.src || image.getAttribute('src') || '', location.href);
        return THUMBNAIL_HOSTS.has(parsed.hostname) && /\/vi(?:_webp)?\//.test(parsed.pathname);
    } catch { return false; }
}
function upgradeImage(image) {
    if (!isVideoThumbnail(image) || image.dataset.vtThumbUpgrade === 'done') return;
    const original = image.getAttribute('src');
    if (!original) return;
    const upgraded = upgradeThumbnailUrl(original);
    if (!upgraded || upgraded === original) { image.dataset.vtThumbUpgrade = 'done'; return; }
    image.dataset.vtThumbUpgrade = 'done';
    image.dataset.vtThumbOriginal = original;
    image.addEventListener('error', function fallback() {
        image.removeEventListener('error', fallback);
        const fallbackUrl = image.dataset.vtThumbOriginal;
        if (fallbackUrl && image.src !== fallbackUrl) image.src = fallbackUrl;
    }, { once: true });
    image.src = upgraded;
}
function scan(root = document) {
    if (root.tagName === 'IMG') upgradeImage(root);
    for (const image of root.querySelectorAll?.('img') ?? []) upgradeImage(image);
}
module.exports = () => {
    const start = () => {
        scan();
        const observer = new MutationObserver(mutations => {
            for (const mutation of mutations) {
                if (mutation.type === 'attributes' && mutation.target.tagName === 'IMG') upgradeImage(mutation.target);
                for (const node of mutation.addedNodes) if (node.nodeType === Node.ELEMENT_NODE) scan(node);
            }
        });
        observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
    };
    if (document.body) start();
    else document.addEventListener('DOMContentLoaded', start, { once: true });
};
module.exports.upgradeThumbnailUrl = upgradeThumbnailUrl;
