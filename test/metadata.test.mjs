import assert from "node:assert/strict";
import test from "node:test";
import { ConvertMethod } from "gulp-mu-js2xxl";

for (const prefix of ["CS", "UCS"]) {
    function Parse(_body, _parameters = "_value", _return = "") {
        return Function("return function (" + _parameters + ")" + _return + " {\n" +
            _body.replaceAll("@META:", "@" + prefix + ":") + "\n}")();
    }

    test(prefix + " metadata sets parameter, local and return types", () => {
        const method = Parse('// ordinary comment\n//@META:{types:{_value:"double",factor:"double"},returnType:"double"}\nconst factor = 2;\nreturn _value * factor;');
        assert.equal(method(3), 6);
        assert.equal(ConvertMethod("Scale", method), "public double Scale(double _value) {\n// ordinary comment\n    double factor = 2;\n    return _value * factor;\n}");
    });

    test(prefix + " metadata overrides inline types and merges in source order", () => {
        const method = Parse('//@META:{"types":{"_value":"int"},"returnType":"int"}\n//@META:{types:{_value:"double"},returnType:"double"}\nreturn _value;', "/*#int*/_value", "/*#int*/");
        assert.equal(ConvertMethod("Identity", method), "public double Identity(double _value) {\n    return _value;\n}");
    });

    test(prefix + " metadata supports array signatures and void", () => {
        assert.equal(ConvertMethod("Identity", Parse('//@META:{types:{_value:"System.Int32[][]"},returnType:"System.Int32[][]"}\nreturn _value;')),
            "public System.Int32[][] Identity(System.Int32[][] _value) {\n    return _value;\n}");
        assert.equal(ConvertMethod("Run", Parse('//@META:{returnType:"void"}\nreturn;', "")), "public void Run() {\n    return;\n}");
    });

    test(prefix + " rejects unsupported keys, positions, types and executable values", () => {
        for (const key of ["className", "usings", "casts", "strictMode", "static", "extends"]) {
            assert.throws(() => ConvertMethod("Run", Parse('//@META:{"' + key + '":"x"}', "")), { code: "UNSUPPORTED_METADATA_KEY" });
        }
        for (const value of ['null', '[]', '{types:[]}', '{returnType:(globalThis.sideEffect=1)}', "{returnType:'int'}"]) {
            assert.throws(() => ConvertMethod("Run", Parse("//@META:" + value, "")), { code: "INVALID_METADATA" });
        }
        assert.throws(() => ConvertMethod("Run", Parse('return;\n//@META:{returnType:"void"}', "")), { code: "INVALID_METADATA_POSITION" });
        assert.throws(() => ConvertMethod("Run", Parse('//@META:{types:{_value:"void"}}')), { code: "UNSUPPORTED_TYPE" });
        assert.throws(() => ConvertMethod("Run", Parse('//@META:{types:{_value:"List<int>"}}')), { code: "UNSUPPORTED_TYPE" });
    });
}

test("metadata does not leak to another conversion", () => {
    ConvertMethod("Get", function (_value) {
        //@CS:{types:{_value:"int"},returnType:"int"}
        return _value;
    });
    assert.throws(() => ConvertMethod("Get", function (_value) { return _value; }), { code: "UNSUPPORTED_PARAMETER" });
});

test("unsupported signatures and expressions fail explicitly", () => {
    for (const method of [function (/*#int*/_value = 1) {}, (_value) => _value, class Example {}]) {
        assert.throws(() => ConvertMethod("Run", method), SyntaxError);
    }
    assert.throws(() => ConvertMethod("Run", function () { const value = 1; }), { code: "UNSUPPORTED_SHARED_BODY" });
    assert.throws(() => ConvertMethod("Run", function (/*#double*/_value)/*#float*/ { return /*#(float)*/_value; }), { code: "UNSUPPORTED_SHARED_BODY" });
    assert.throws(() => ConvertMethod("Run", Function("return function (/*#int*/_value, /*#int*/_value) {}")()), SyntaxError);
});
