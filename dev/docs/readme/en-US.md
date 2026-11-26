# µJS2CS

<p align="center"><a href="https://microgulp.dev/en/ready/"><img src="https://microgulp.dev/assets/media/microgulp-ready.png" alt="µGulp Ready" width="110"></a></p>

µJS2CS 0.1.0 generates C# from annotated JavaScript functions. Install with Node.js 20 or later:

```sh
npm install --save-dev gulp-mu-js2cs@0.1.0
```

µJS2CS is a general JS-to-C# converter; Unity is one application. Version 0.1.0 exports individual methods with a limited shared language subset.

`ConvertMethod(name, fn)` returns a public C# instance method. Pass an ordinary function before minification. Annotate each parameter as in `/*#int*/_value`. Place the return type after the parameter list (default `void`). Supply valid C# identifiers and types. Simple names, qualified types and arrays are supported.

Example `game/Meter.mjs`

```javascript
export function Meter() {}

Meter.prototype.Scale = function (/*#int*/_value)/*#int*/ {
    const /*#int*/factor = 2;
    return _value * factor;
};
```

Use this exported task in a `gulpfile.mjs` with µGulp.

```javascript
import { writeFile } from "node:fs/promises";
import { ConvertMethod } from "gulp-mu-js2cs";
import { Meter } from "./game/Meter.mjs";

export async function ExportMeter() {
    const method = ConvertMethod("Scale", Meter.prototype.Scale);
    await writeFile("Meter.cs", "public class Meter {\n" + method + "\n}\n");
}
```

In a local declaration such as `const /*#int*/factor = 2;`, the comment sets the C# type and emits `int factor = 2;`. Simple returns using known names, nonnegative decimal numbers and `+`, `-` and `*` share one body. Use one statement per line. The converter does not perform C# type checking; compile the output in the target project.

Alternatively, put metadata on separate lines at the beginning of the function body:

```javascript
function Scale(_value) {
    //@CS:{types:{_value:"double",factor:"double"},returnType:"double"}
    const factor = 2;
    return _value * factor;
}
```

```csharp
public double Scale(double _value) {
    double factor = 2;
    return _value * factor;
}
```

`//@UCS:` is an equivalent alias for `//@CS:`. Supported keys are `types` and `returnType`, scoped to the current method. Metadata overrides inline type markers; the last entry wins. Use JSON or bare identifier keys with JSON values. Expressions are not executed.

Automatic class export, constructors, static members, default parameters, cast markers, generic types and historical `casts` rewrites are not part of 0.1.0. Consumers can export a prototype extended by multiple modules using individual `ConvertMethod` calls and a handwritten class wrapper. Basic examples need no build filter. Chapter 9 of the manual describes the optional combination with `gulp-mu-build-filter`.

## Manual and demo

[Manual (PDF)](docs/microJS2CS-en.pdf) · [Manual (Word)](docs/microJS2CS-en.docx)

In the cloned repository, run `npm ci` and `npm run demo` for the demo conversion. `npm test` checks the API. `npm run verify:examples` generates the C# validation examples; `dotnet run --project build/verification` compiles and executes them using the .NET SDK. For the optional filter check, set `MU_BUILD_FILTER` to the absolute path of the locally installed filter entry module.

Run `npm run docs:manual` to rebuild both editions with LibreOffice.

Edit the manual in `dev/docs/handbook/de-DE.src.docx`. The build refreshes contents on working copies. For translation, compare the German source with `de-DE.docx`, update `en-US.docx`, then refresh the German baseline.
