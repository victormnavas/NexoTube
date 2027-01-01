const assert = require('node:assert/strict');
const test = require('node:test');
const { upgradeThumbnailUrl, getThumbnailCandidates } = require('../src/preload/modules/thumbnail-quality');

test('upgrades supported YouTube thumbnails to max resolution', () => {
    assert.equal(upgradeThumbnailUrl('https://i.ytimg.com/vi/abc123/hqdefault.jpg'), 'https://i.ytimg.com/vi/abc123/maxresdefault.jpg');
    assert.equal(upgradeThumbnailUrl('https://img.youtube.com/vi_webp/abc123/mqdefault.webp?x=1'), 'https://img.youtube.com/vi_webp/abc123/maxresdefault.webp?x=1');
});

test('tries high-resolution variants and retains the original as final fallback', () => {
    assert.deepEqual(getThumbnailCandidates('https://i.ytimg.com/vi/abc123/hqdefault.jpg'), [
        'https://i.ytimg.com/vi/abc123/maxresdefault.jpg',
        'https://i.ytimg.com/vi/abc123/sddefault.jpg',
        'https://i.ytimg.com/vi/abc123/hqdefault.jpg'
    ]);
});

test('does not rewrite unrelated image URLs', () => {
    const value = 'https://example.com/image.jpg';
    assert.equal(upgradeThumbnailUrl(value), value);
    assert.deepEqual(getThumbnailCandidates(value), []);
});
