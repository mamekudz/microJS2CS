// Version 1 uses UTF-16 offsets, half-open ranges, one-based lines/columns.
export function ValidateSourceArtifact(_value) {
    const Fail = () => { throw Object.assign(new TypeError('Invalid structured source artifact'), { code: 'INVALID_SOURCE_ARTIFACT' }); };
    if (!_value || _value.kind !== 'mu.annotated-source' || _value.schemaVersion !== 1 || typeof _value.sourceId !== 'string' || !_value.sourceId.trim() || typeof _value.original !== 'string' || typeof _value.text !== 'string' || !Array.isArray(_value.mappings) || _value.original.length > 4_000_000 || _value.text.length > 4_000_000) Fail();
    const lineStarts = new Map([[0, 1]]);
    for (let i=0, line=1;i<_value.original.length;i++) if (_value.original[i] === "\n") lineStarts.set(i+1,++line);
    let next = 0, originalEnd = 0;
    for (const m of _value.mappings) {
        if (!m || !['generatedStart','generatedEnd','originalStart','originalEnd','line','column'].every(k => Number.isSafeInteger(m[k])) || m.generatedStart !== next || m.generatedEnd < next || m.originalStart < originalEnd || m.originalEnd < m.originalStart || m.originalEnd > _value.original.length || m.generatedEnd > _value.text.length || m.column !== 1) Fail();
        const original = _value.original.slice(m.originalStart,m.originalEnd);
        if (_value.text.slice(next,m.generatedEnd) !== original || original.includes('\n') || (m.originalStart && _value.original[m.originalStart-1] !== '\n') || m.line !== lineStarts.get(m.originalStart) || (m.originalEnd < _value.original.length && _value.original[m.originalEnd] !== '\n')) Fail();
        next = m.generatedEnd; originalEnd = m.originalEnd;
        if (next < _value.text.length) { if (_value.text[next] !== '\n') Fail(); next++; }
    }
    if (next !== _value.text.length) Fail();
    return _value;
}
