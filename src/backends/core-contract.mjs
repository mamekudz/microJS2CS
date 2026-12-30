// Shared syntax contract for checked reference-value backends.
export function BindingNames(node, fail) {
    if (node.type === 'Identifier') return [node];
    if (node.type === 'AssignmentPattern') return BindingNames(node.left, fail);
    if (node.type === 'ArrayPattern') return node.elements.filter(Boolean).flatMap(n => BindingNames(n, fail));
    if (node.type === 'ObjectPattern') return node.properties.flatMap(p => {
        if (p.type !== 'Property' || p.computed || p.kind !== 'init') fail();
        return BindingNames(p.value, fail);
    });
    fail();
}

export function ValidateLocalArrow(kind, node, failSignature, failVar) {
    if (kind !== 'const' || node.async || node.params.some(p => p.type !== 'Identifier')) failSignature();
    const inspect = n => {
        if (n.type === 'VariableDeclaration' && n.kind === 'var') failVar();
        for (const value of Object.values(n)) for (const child of Array.isArray(value) ? value : [value]) {
            if (child?.type) inspect(child);
        }
    };
    inspect(node.body);
}
