// Conservative token presence, not a liveness analysis. References in native
// fragments (or even comments/strings) retain the original declaration.
// The attribute neither evaluates the parameter nor changes its type/default.
export function CppParameterAttribute(_name, _body) {
    return (_body.match(/[A-Za-z_]\w*/g) ?? []).includes(_name) ? "" : "[[maybe_unused]] ";
}
