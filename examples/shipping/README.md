# Shipping quotes from one JavaScript function

A shop charges 490 cents through 1 kg, 790 cents through 5 kg and 1290 cents
through 20 kg. Standard shipping is free for orders of at least 7500 cents
up to and including 5 kg. Express adds 600 cents even when standard shipping
is free. Invalid weight or a negative subtotal returns -1.

Use finite safe integers for grams and cents and a boolean express flag.
For example, `ShippingCents(5000, 7500, true)` returns `600`.

## Generate source

From the repository run `npm run example:shipping`. From a consumer with the
package installed run the following command in your project directory.

```sh
node node_modules/gulp-mu-js2xxl/examples/shipping/generate.mjs
```

The optional first argument selects the output directory (default
`build/shipping`). Generated files with matching names are replaced.
The script uses the public `gulp-mu-js2xxl/compiler` entry point, wraps
the generated methods with small drivers and supplies runtime sources where
needed. No native compiler is needed to generate the sources.

To try just one target, run `python build/shipping/python/main.py` and compare
its eleven output lines with `build/shipping/expected.json`. To change the
policy, copy this directory into your project, edit the function and expected
cases in `rates.mjs`, then rerun the generator from your copy.

## Execute the complete comparison

Run `npm run verify:shipping` in the repository or
`node node_modules/gulp-mu-js2xxl/examples/shipping/verify.mjs` in a consumer.
The verifier creates a fresh directory under `build/shipping-checks` and
writes per-target values or errors to `results.json`. Missing tools fail
the run. Each target must match both JavaScript and the fixed expected prices.

- C# uses the .NET 8 SDK and runtime. C++ needs a C++20 compiler (default g++).
- Rust needs rustc with edition 2024 and the wasm32-unknown-unknown target.
  The WASM example compiles Rust into a module and runs it in Node.js.
- Java and Kotlin need JDK 17 or newer. Set MU_JAVA_HOME or JAVA_HOME and
  MU_KOTLIN_HOME (the distribution directory containing lib).
- Python uses python or MU_PYTHON. Swift needs Swift 6. Go needs a Go toolchain.
- On Windows set MU_NATIVE_WSL to a distribution such as Ubuntu for C++, Swift
  and Go. MU_CXX, MU_SWIFTC and MU_GO then refer to Linux executables.
  The other tools run on the host.

This example uses the common scalar subset. It does not imply identical
support for classes, collections or modules across the nine targets.
