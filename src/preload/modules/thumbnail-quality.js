// Improve YouTube video thumbnails without trusting maxresdefault blindly.
// Some videos return a tiny placeholder with HTTP 200 for maxresdefault; test
// the decoded dimensions and fall back through real variants before giving up.
const THUMBNAIL_HOSTS = new Set(['i.ytimg.com', 'img.youtube.com'])
const QUALITY_PATTERN = /\/(default|mqdefault|hqdefault|sddefault|maxresdefault|0|1|2|3)\.(jpg|webp)(?=$|\?)/i
const MIN_WIDTH = 640
const MIN_HEIGHT = 360

function parseThumbnailUrl(value) {
    if (typeof value !== 'string' || !value) return null
    try {
        const url = new URL(value, 'https://www.youtube.com')
        if (!THUMBNAIL_HOSTS.has(url.hostname) || !/\/vi(?:_webp)?\//.test(url.pathname)) return null
        const match = url.pathname.match(QUALITY_PATTERN)
        if (!match) return null
        return { url, extension: match[2], original: url.toString() }
    } catch {
        return null
    }
}

function upgradeThumbnailUrl(value) {
    const parsed = parseThumbnailUrl(value)
    if (!parsed) return value
    parsed.url.pathname = parsed.url.pathname.replace(QUALITY_PATTERN, `/maxresdefault.${parsed.extension}`)
    return parsed.url.toString()
}

function getThumbnailCandidates(value) {
    const parsed = parseThumbnailUrl(value)
    if (!parsed) return []
    const variants = ['maxresdefault', 'sddefault', 'hqdefault']
    const candidates = variants.map(variant => {
        const url = new URL(parsed.original)
        url.pathname = url.pathname.replace(QUALITY_PATTERN, `/${variant}.${parsed.extension}`)
        return url.toString()
    })
    candidates.push(parsed.original)
    return [...new Set(candidates)]
}

function isVideoThumbnail(image) {
    if (!image || image.tagName !== 'IMG') return false
    return !!parseThumbnailUrl(image.currentSrc || image.src || image.getAttribute('src') || '')
}

function upgradeImage(image) {
    if (!isVideoThumbnail(image) || image.dataset.vtThumbUpgrade === 'done' || image.dataset.vtThumbUpgrade === 'checking') return
    const original = image.getAttribute('src')
    const candidates = getThumbnailCandidates(original)
    if (candidates.length < 2 || candidates[0] === original) return

    image.dataset.vtThumbUpgrade = 'checking'
    const originalSrcset = image.getAttribute('srcset')
    let index = 0
    let validateResolution

    const cleanup = () => {
        image.removeEventListener('error', tryNext)
        if (validateResolution) image.removeEventListener('load', validateResolution)
    }
    const finish = () => {
        cleanup()
        image.dataset.vtThumbUpgrade = 'done'
        if (originalSrcset) image.setAttribute('srcset', originalSrcset)
    }
    const tryNext = () => {
        index++
        if (index >= candidates.length) {
            cleanup()
            image.dataset.vtThumbUpgrade = 'done'
            image.src = original
            if (originalSrcset) image.setAttribute('srcset', originalSrcset)
            return
        }
        image.src = candidates[index]
    }

    image.removeAttribute('srcset')
    validateResolution = () => {
        if (image.naturalWidth >= MIN_WIDTH && image.naturalHeight >= MIN_HEIGHT) {
            finish()
            return
        }
        image.removeEventListener('load', validateResolution)
        validateResolution = null
        tryNext()
    }
    image.addEventListener('error', tryNext)
    image.addEventListener('load', validateResolution)
    image.src = candidates[index]
}

function scan(root = document) {
    if (root.tagName === 'IMG') upgradeImage(root)
    for (const image of root.querySelectorAll?.('img') ?? []) upgradeImage(image)
}

module.exports = () => {
    const start = () => {
        scan()
        const observer = new MutationObserver(mutations => {
            for (const mutation of mutations) {
                if (mutation.type === 'attributes' && mutation.target.tagName === 'IMG') {
                    upgradeImage(mutation.target)
                }
                for (const node of mutation.addedNodes) {
                    if (node.nodeType === Node.ELEMENT_NODE) scan(node)
                }
            }
        })
        observer.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['src']
        })
    }
    if (document.body) start()
    else document.addEventListener('DOMContentLoaded', start, { once: true })
}
module.exports.upgradeThumbnailUrl = upgradeThumbnailUrl
module.exports.getThumbnailCandidates = getThumbnailCandidates
module.exports.parseThumbnailUrl = parseThumbnailUrl
