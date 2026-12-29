import assert from "node:assert/strict";
import test from "node:test";
import { parse } from "acorn";
import { BuildPureIR } from "../src/ir/pure.mjs";
import { EmitPureCs, EmitPureCpp } from "../src/backends/pure.mjs";
import { ConvertMethodSource } from "gulp-mu-js2xxl";

test("one immutable serializable IR feeds both printers with bound shadowed locals", () => {
    const source = "function(x){let value=x; if(x>0){let value=2;return value;}return value;}";
    const node = parse("(" + source + ")", { ecmaVersion: 2022 }).body[0].expression;
    const ir = BuildPureIR(node, { name: "Pick", result: "double", parameters: [{ name: "x", type: "double" }], localType: () => "double", fail: code => { throw new Error(code); } });
    assert.deepEqual(ir.symbols.map(s => [s.name, s.scope, s.type]), [["x", 0, "Number64"], ["value", 0, "Number64"], ["value", 1, "Number64"]]);
    assert.equal(ir.body.statements[1].consequent[0].statements[1].value.symbol, 2);
    assert.equal(ir.body.statements[2].value.symbol, 1);
    assert.equal(source.slice(ir.symbols[1].span.start, ir.symbols[1].span.end), "value");
    assert.throws(() => { ir.body.statements.push({}); }, TypeError);
    const copy = JSON.parse(JSON.stringify(ir));
    assert.deepEqual(copy, ir);
    assert.equal(EmitPureCs(copy).replace(/^public /, ""), EmitPureCpp(copy));
    assert.match(EmitPureCs(copy), /double muLocal2 = 2\.0/);
});

test("pure scalar semantic failures do not silently use the compatibility emitter", () => {
    for (const target of ["cs", "cpp"]) {
        for (const [source, code] of [
            ["function(/*#double*/x)/*#double*/{return true;}", "IR_TYPE_MISMATCH"],
            ["function(/*#double*/x)/*#double*/{if(x)return x;return 0;}", "IR_TYPE_MISMATCH"],
            ["function(/*#double*/x)/*#double*/{if(x>0)return x;}", "IR_MISSING_RETURN"],
            ["function(/*#double*/x)/*#double*/{let /*#double*/y=y;return y;}", "IR_UNINITIALIZED_BINDING"],
            ["function(/*#double*/x)/*#double*/{{let /*#double*/x=x;return x;}}", "IR_UNINITIALIZED_BINDING"]
        ]) assert.throws(() => ConvertMethodSource("Run", source, { target }), { code });
    }
});

test("metadata, intrinsic operations and compatibility boundaries survive routing", () => {
    const source = `function(x){
        //@CS:{types:{x:"double",y:"double"},returnType:"double"}
        const y=Math.round(x);return y;
    }`;
    assert.match(ConvertMethodSource("Run", source), /MuJs.Runtime.Round/);
    assert.match(ConvertMethodSource("Run", source, { target: "cpp" }), /mu_js::round/);
    assert.match(ConvertMethodSource("Run", "function(/*#double*/x)/*#double*/{return this.Adjust(x);}"), /this.Adjust\(x\)/);
    assert.match(ConvertMethodSource("Run", "function(/*#double*/x=2)/*#double*/{return x;}"), /x = 2/);
    assert.match(ConvertMethodSource("Run", "function()/*#double*/{return 1/2;}"), /1\.0 \/ 2\.0/);
    assert.match(ConvertMethodSource("Run", "function(/*#double*/x)/*#double*/{\n/*@ONLY_ANY_OF:CS,UCS\nreturn Native(x);\n//@END*/\n}"), /return Native\(x\);/);
});

test("unsupported effects, ABI types, globals and function-name shadowing stay outside the IR slice", () => {
    for (const body of ["return external(x);", "return x++;", "return this.value;", "return Unknown;", "var y=x;return y;"]) {
        const node = parse("(function(x){" + body + "})", { ecmaVersion: 2022 }).body[0].expression;
        assert.equal(BuildPureIR(node, { name: "Run", parameters: [{ name: "x", type: "double" }], result: "double", localType: () => "double", fail: code => { throw new Error(code); } }), null);
    }
    const node = parse("(function Math(x){return Math.sqrt(x);})", { ecmaVersion: 2022 }).body[0].expression;
    assert.equal(BuildPureIR(node, { name: "Run", parameters: [{ name: "x", type: "double" }], result: "double" }), null);
    assert.equal(BuildPureIR(node, { name: "Run", parameters: [{ name: "x", type: "int" }], result: "double" }), null);
});
