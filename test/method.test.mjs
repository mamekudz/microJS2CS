import assert from "node:assert/strict";
import test from "node:test";
import { ConvertMethod } from "gulp-mu-js2xxl";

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

test("rejects unknown identifiers", () => {
    assert.throws(() => ConvertMethod("Get", function ()/*#int*/ { return missing; }),
        { code: "UNSUPPORTED_SHARED_BODY" });
});

test("translates length using declared array and string types in shared expressions", () => {
    function Slots(/*#int[][]*/_rows, /*#string*/_label)/*#int*/ {
        const /*#int[][]*/rows = _rows;
        return rows.length + _label.length;
    }
    assert.equal(Slots([[], []], "x"), 3);
    assert.equal(ConvertMethod("Slots", Slots),
        "public int Slots(int[][] _rows, string _label) {\n    int[][] rows = _rows;\n    return rows.Length + _label.Length;\n}");
    assert.throws(() => ConvertMethod("Invalid", function (/*#int*/_n)/*#int*/ { return _n.length; }),
        { code: "UNSUPPORTED_SHARED_BODY" });
});

test("translates the JavaScript square root without a target-language branch", () => {
    function Root(/*#double*/_value)/*#double*/ {
        return Math.sqrt(_value);
    }
    assert.equal(Root(81), 9);
    assert.equal(ConvertMethod("Root", Root),
        "public double Root(double _value) {\n    return System.Math.Sqrt(_value);\n}");
});
