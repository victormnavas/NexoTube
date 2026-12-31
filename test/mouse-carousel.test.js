const assert = require('node:assert/strict')
const test = require('node:test')
const { canScrollHorizontally, calculateScrollStep, clampScrollPosition, createLeanbackKeyEvent } = require('../src/preload/modules/mouse-carousel')
const { upgradeThumbnailUrl } = require('../src/preload/modules/thumbnail-quality')

test('detects horizontal overflow in video shelves', () => {
    assert.equal(canScrollHorizontally({ clientWidth: 500, scrollWidth: 900 }), true)
    assert.equal(canScrollHorizontally({ clientWidth: 500, scrollWidth: 502 }), false)
    assert.equal(canScrollHorizontally({ clientWidth: 0, scrollWidth: 900 }), false)
    assert.equal(canScrollHorizontally(null), false)
})
test('edge navigation advances by most of the visible shelf width', () => {
    assert.equal(calculateScrollStep(1000), 800)
    assert.equal(calculateScrollStep(400), 320)
    assert.equal(calculateScrollStep(0), 180)
})
test('drag positions stay within the available horizontal scroll range', () => {
    assert.equal(clampScrollPosition(250, 1000, 500), 250)
    assert.equal(clampScrollPosition(-20, 1000, 500), 0)
    assert.equal(clampScrollPosition(900, 1000, 500), 500)
})
test('upgrades standard YouTube video thumbnail variants to max resolution', () => {
    assert.equal(upgradeThumbnailUrl('https://i.ytimg.com/vi/abc123/hqdefault.jpg'), 'https://i.ytimg.com/vi/abc123/maxresdefault.jpg')
    assert.equal(upgradeThumbnailUrl('https://img.youtube.com/vi_webp/abc123/mqdefault.webp?x=1'), 'https://img.youtube.com/vi_webp/abc123/maxresdefault.webp?x=1')
})
test('does not rewrite avatars, unrelated hosts, or already-max thumbnails', () => {
    const avatar = 'https://yt3.ggpht.com/avatar=s88'
    const unrelated = 'https://example.com/vi/abc123/hqdefault.jpg'
    const maximum = 'https://i.ytimg.com/vi/abc123/maxresdefault.jpg'
    assert.equal(upgradeThumbnailUrl(avatar), avatar)
    assert.equal(upgradeThumbnailUrl(unrelated), unrelated)
    assert.equal(upgradeThumbnailUrl(maximum), maximum)
})

test('edge buttons emit VacuumTube Leanback key codes, not browser arrow codes', () => {
    const nextDown = createLeanbackKeyEvent('keydown', 32783)
    const previousUp = createLeanbackKeyEvent('keyup', 32782)
    assert.equal(nextDown.type, 'keydown')
    assert.equal(nextDown.keyCode, 32783)
    assert.equal(previousUp.type, 'keyup')
    assert.equal(previousUp.keyCode, 32782)
})
