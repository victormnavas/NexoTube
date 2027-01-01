const assert = require('node:assert/strict')
const test = require('node:test')
const { upgradeThumbnailUrl, getThumbnailCandidates } = require('../src/preload/modules/thumbnail-quality')

test('prefers max resolution for supported YouTube thumbnail URLs', () => {
    assert.equal(
        upgradeThumbnailUrl('https://i.ytimg.com/vi/abc123/hqdefault.jpg'),
        'https://i.ytimg.com/vi/abc123/maxresdefault.jpg'
    )
})

test('returns high-to-low variants so placeholder images can be rejected', () => {
    assert.deepEqual(getThumbnailCandidates('https://i.ytimg.com/vi/abc123/hqdefault.jpg'), [
        'https://i.ytimg.com/vi/abc123/maxresdefault.jpg',
        'https://i.ytimg.com/vi/abc123/sddefault.jpg',
        'https://i.ytimg.com/vi/abc123/hqdefault.jpg'
    ])
})

test('does not rewrite non-YouTube images or unsupported paths', () => {
    const value = 'https://example.com/image.jpg'
    assert.equal(upgradeThumbnailUrl(value), value)
    assert.deepEqual(getThumbnailCandidates(value), [])
})
