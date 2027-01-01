// Preserve YouTube's own responsive thumbnail selection.
// Rewriting src/srcset to maxresdefault can replace a sharp responsive image
// with a missing-variant placeholder or a lower-resolution fallback.
function upgradeThumbnailUrl(value) {
    return value;
}

function getThumbnailCandidates() {
    return [];
}

module.exports = () => {
    // Intentionally leave thumbnail src, srcset, and currentSrc untouched.
};
module.exports.upgradeThumbnailUrl = upgradeThumbnailUrl;
module.exports.getThumbnailCandidates = getThumbnailCandidates;
