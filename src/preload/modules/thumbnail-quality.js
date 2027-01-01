// Keep YouTube's original thumbnail URLs intact.
// Rewriting every video image to maxresdefault.jpg produces a low-resolution
// placeholder for videos that do not have that variant and can look worse
// than YouTube's own responsive thumbnail selection.
function upgradeThumbnailUrl(value) {
    return value;
}
module.exports = () => {
    // Intentionally do not rewrite src/srcset or observe every image.
    // YouTube selects an available resolution and DPR-appropriate asset itself.
};
module.exports.upgradeThumbnailUrl = upgradeThumbnailUrl;
