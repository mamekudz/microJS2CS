import assert from "node:assert/strict";
import test from "node:test";
import { ConvertMethod } from "gulp-mu-js2cs";

function Meter() {}

Meter.prototype.Scale = function (/*#int*/_value)/*#int*/ {
    /*@ONLY_ANY_OF:UCS
    return checked(_value * 2);
    //@END*/
    //@ONLY_ANY_OF:WJS
    return _value * 2;
    //@END
};

test("selects the C# implementation and preserves the JavaScript method", () => {
    assert.equal(new Meter().Scale(3), 6);
    assert.equal(ConvertMethod("Scale", Meter.prototype.Scale),
        "public int Scale(int _value) {\n    return checked(_value * 2);\n}");
});

test("rejects shared code and unterminated variant sections", () => {
    assert.throws(() => ConvertMethod("Run", function () { return 1; }),
        { code: "UNSUPPORTED_SHARED_BODY" });
    assert.throws(() => ConvertMethod("Run", function () {
        //@ONLY_ANY_OF:WJS
    }), { code: "MISSING_VARIANT_BOUNDARY" });
});

test("converts a shared numeric method with parameter, local and return annotations", () => {
    function Scale(/*#int*/_value)/*#int*/ {
        const /*#int*/factor = 2;
        return _value * factor;
    }
    assert.equal(Scale(3), 6);
    assert.equal(ConvertMethod("Scale", Scale),
        "public int Scale(int _value) {\n    int factor = 2;\n    return _value * factor;\n}");
});

test("rejects unknown identifiers and unsupported legacy annotations", () => {
    assert.throws(() => ConvertMethod("Get", function ()/*#int*/ { return missing; }),
        { code: "UNSUPPORTED_SHARED_BODY" });
    assert.throws(() => ConvertMethod("Get", function () {
        //@UCS:{"returnType":"int"}
        return 1;
    }), { code: "UNSUPPORTED_DIRECTIVE" });
});
