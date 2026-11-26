# µJS2CS

<p align="center"><a href="https://microgulp.dev/en/ready/"><img src="https://microgulp.dev/assets/media/microgulp-ready.png" alt="µGulp Ready" width="110"></a></p>

Generate C# from annotated JavaScript functions. Install this local development package in a consuming project with `npm install --save-dev C:/Projects/microJS2CS`.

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

In a local declaration such as `const /*#int*/factor = 2;`, the comment sets the C# type and emits `int factor = 2;`. Simple numeric returns using `+`, `-` and `*` share one implementation. Chapter 5 of the manual covers optional integration with `gulp-mu-build-filter`.

## Manual and demo

[Manual (PDF)](docs/microJS2CS-en.pdf) · [Manual (Word)](docs/microJS2CS-en.docx)

Run `npm run demo` from the project to convert the sample. Run `npm run docs:manual` to rebuild both editions with LibreOffice.

Edit the manual in `dev/docs/handbook/de-DE.src.docx`. The build refreshes contents on working copies. For translation, compare the German source with `de-DE.docx`, update `en-US.docx`, then refresh the German baseline.
