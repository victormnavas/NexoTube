const assert = require('node:assert/strict');
const test = require('node:test');
const { upgradeThumbnailUrl, getThumbnailCandidates } = require('../src/preload/modules/thumbnail-quality');

test('preserves YouTube-selected thumbnail URLs without rewriting quality', () => {
    const values = [
        'https://i.ytimg.com/vi/abc123/hqdefault.jpg',
        'https://img.youtube.com/vi_webp/abc123/mqdefault.webp?x=1',
        'https://i.ytimg.com/vi/abc123/maxresdefault.jpg'
    ];
    for (const value of values) {
        assert.equal(upgradeThumbnailUrl(value), value);
        assert.deepEqual(getThumbnailCandidates(value), []);
    }
});

test('does not rewrite unrelated image URLs', () => {
    const value = 'https://example.com/image.jpg';
    assert.equal(upgradeThumbnailUrl(value), value);
    assert.deepEqual(getThumbnailCandidates(value), []);
});
