// Small, DOM-independent helpers for editing text inputs with the on-screen keyboard.

function getSelection(target) {
    const value = String(target?.value ?? '');
    try {
        const start = target.selectionStart;
        const end = target.selectionEnd;
        if (Number.isInteger(start) && Number.isInteger(end)) {
            return {
                start: Math.max(0, Math.min(value.length, start)),
                end: Math.max(0, Math.min(value.length, end))
            };
        }
    } catch {
        // Some input types (for example, number) do not expose selection ranges.
    }
    return { start: value.length, end: value.length };
}

function getBackspaceRange(value, start, end) {
    const text = String(value ?? '');
    const safeStart = Math.max(0, Math.min(text.length, start));
    const safeEnd = Math.max(safeStart, Math.min(text.length, end));
    if (safeStart !== safeEnd) return { start: safeStart, end: safeEnd };

    const previousCharacter = Array.from(text.slice(0, safeStart)).pop();
    return {
        start: Math.max(0, safeStart - (previousCharacter?.length || 0)),
        end: safeEnd
    };
}

function replaceRange(value, start, end, insertion) {
    const text = String(value ?? '');
    const safeStart = Math.max(0, Math.min(text.length, start));
    const safeEnd = Math.max(safeStart, Math.min(text.length, end));
    const nextValue = text.slice(0, safeStart) + String(insertion) + text.slice(safeEnd);
    return { value: nextValue, caret: safeStart + String(insertion).length };
}

module.exports = { getSelection, getBackspaceRange, replaceRange };
