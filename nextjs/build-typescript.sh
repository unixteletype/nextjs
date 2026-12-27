set -eu
export PATH="$runtime/bin:/usr/bin:/bin"

# Microsoft checks the bootstrap compiler into lib/ alongside the source.
cp -R "$src/src" src
chmod -R u+w src
node "$src/scripts/processDiagnosticMessages.mjs" src/compiler/diagnosticMessages.json
mkdir -p "$out/bin" "$out/lib"
node "$src/lib/tsc.js" --target es2020 --module commonjs --preserveConstEnums \
  --noCheck --rootDir src --outDir "$out/lib" src/tsc/tsc.ts src/typescript/typescript.ts

# The unbundled compiler looks for the standard library alongside these entry points.
cp "$src"/lib/*.d.ts "$out/lib/"
cp "$src/package.json" "$src/LICENSE.txt" "$out/"
echo "require('./tsc/tsc.js')" > "$out/lib/tsc.js"
echo "module.exports = require('./typescript/typescript.js')" > "$out/lib/typescript.js"
sed "1s|^#!.*|#!$runtime/bin/node|" "$src/bin/tsc" > "$out/bin/tsc"
chmod +x "$out/bin/tsc"
"$out/bin/tsc" --version
