import assert from "node:assert/strict";
import test from "node:test";
import { ConvertMethodSource, SelectSource } from "gulp-mu-js2xxl";

test("keeps shared assignments, callbacks, calls and empty statements", () => {
    const result = ConvertMethodSource("Configure", `function(){
        this.mass=Settings.mass+this.InventoryMass();
        this.callback=this.OnChanged;
        this.SetCharge(Settings.charge/RATE);;
    }`);
    assert.match(result, /this.mass = \(\(double\)\(Settings.mass\) \+ \(double\)\(this.InventoryMass\(\)\)\);/);
    assert.match(result, /this.callback = this.OnChanged;/);
    assert.match(result, /this.SetCharge\(\(\(double\)\(Settings.charge\) \/ \(double\)\(RATE\)\)\);\n;/);
});

test("preserves native C# when all directive tags are selected", () => {
    const source = `function(/*#int*/_value=2)/*#bool*/{
        var /*#double*/scale=0.5;
        /*@ONLY_ALL_OF:UCS
        this.Roll((int)_value, this.grid[1,2]);
        //@END*/
        return _value>0;
    }`;
    assert.match(ConvertMethodSource("Run", source), /this.Roll\(\(int\)_value, this.grid\[1,2\]\);/);
    assert.match(ConvertMethodSource("Run", source), /public bool Run\(int _value = 2\)/);
    assert.match(SelectSource(source, ["UCS", "U3D"]).source, /__muNative/);
    assert.throws(() => ConvertMethodSource("Run", "function(){\n####C####return 1;\n}"), { code: "FILTERED_SOURCE" });
});

test("reads metadata without executing it and rejects unsupported source", () => {
    assert.throws(() => ConvertMethodSource("Run", `function(){
        //@UCS:{types:evil()}
    }`), { code: "INVALID_METADATA" });
    assert.throws(() => ConvertMethodSource("Run", "function(){eval('sideEffect()');}"), /./);
});
