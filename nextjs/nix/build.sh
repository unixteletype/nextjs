set -eu
export PATH="$runtime/bin:/usr/bin:/bin:/usr/sbin:/sbin"
export HOME="$TMPDIR/home"
mkdir -p "$HOME" "$out/bin"

# GitHub Actions artifacts expire. Check the archived inputs before loading them.
cd "$builders/vendor"
shasum -a 256 -c <<'CHECKSUMS'
403203b0fe5c3455f3ba1fd75c55b02d7fddaceaddcd6f28c4a5cc8e570fd6d3  next-swc-darwin-arm64.zip
ba7aa2ad2322444d1e5ebf72ad82780397bba603f9f24993b56fb8962f7ef755  react-runtime.zip
CHECKSUMS

cd "$out"
node "$builders/build-next.cjs"
node "$builders/bundle.cjs"
next_source=$(node -p 'JSON.parse(process.env.sources).nextjs')
"$compiler/bin/tsc" --project "$next_source/packages/next/tsconfig.build.json" \
  --declaration --emitDeclarationOnly --noCheck --typeRoots node_modules/@types \
  --types node,react --outDir node_modules/next/dist
node node_modules/next/dist/bin/next --version

cp "$builders/prepare.cjs" "$out/prepare.cjs"
cat > "$out/bin/next-dev" <<EOF
#!/bin/sh
set -eu
export PATH="$runtime/bin:/usr/bin:/bin:/usr/sbin:/sbin"
export NEXT_TELEMETRY_DISABLED=1 NEXT_IGNORE_INCORRECT_LOCKFILE=1
node "$out/prepare.cjs"
exec node node_modules/next/dist/bin/next dev --turbopack --hostname 127.0.0.1 "\$@"
EOF
chmod +x "$out/bin/next-dev"
