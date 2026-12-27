const fs = require('node:fs')
const path = require('node:path')
const { execFileSync } = require('node:child_process')

const sources = JSON.parse(process.env.sources)
const { out, compiler } = process.env
const modules = path.join(out, 'node_modules')
const next = path.join(modules, 'next')
const packages = path.join(sources.nextjs, 'packages')
const dist = path.join(next, 'dist')

function copy(source, destination, filter) {
  // Keep the build directories writable when the input lives in the Nix store.
  if (fs.statSync(source).isDirectory()) fs.mkdirSync(destination, { recursive: true })
  fs.cpSync(source, destination, { recursive: true, filter })
}

function write(file, contents) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, contents)
}

function manifest(directory, metadata) {
  write(path.join(directory, 'package.json'), JSON.stringify(metadata, null, 2))
}

function packageFiles(source, name, files) {
  for (const file of files) copy(path.join(source, file), path.join(modules, name, file))
}

function extract(archive, destination) {
  fs.mkdirSync(destination, { recursive: true })
  execFileSync('/usr/bin/unzip', ['-oq', path.join(__dirname, 'vendor', archive), '-d', destination])
}

// Use the native compiler built by Vercel for this precise Next.js revision.
const native = path.join(modules, '@next/swc/native')
extract('next-swc-darwin-arm64.zip', native)
const swc = require(path.join(native, 'next-swc.darwin-arm64.node'))
const nextPackage = require(path.join(packages, 'next/package.json'))

function compile(source, name, esm = false) {
  const options = {
    filename: name,
    disableNextSsg: true,
    isPageFile: false,
    jsc: {
      parser: { syntax: 'typescript', tsx: name.endsWith('.tsx') },
      target: 'es2020',
      transform: { react: { runtime: 'automatic' } },
    },
    module: esm ? { type: 'es6' } : {
      type: 'commonjs', ignoreDynamic: true, exportInteropAnnotation: true,
    },
  }
  return swc.transformSync(source, false, Buffer.from(JSON.stringify(options))).code
}

function transpile(source, destination, esm = false) {
  write(destination, compile(fs.readFileSync(source, 'utf8'), source, esm))
}

function installDependencies() {
  // The source tree supplies the public entry points. The matching React CI
  // build supplies the CommonJS renderer bundles and release metadata.
  extract('react-runtime.zip', modules)
  for (const pkg of ['react', 'react-dom', 'scheduler', 'react-refresh', 'use-sync-external-store']) {
    copy(path.join(sources.react, 'packages', pkg, 'npm'), path.join(modules, pkg))
  }
  copy(compiler, path.join(modules, 'typescript'))
  for (const pkg of ['react', 'react-dom', 'node']) {
    const dir = path.join(sources.types, 'types', pkg)
    const target = path.join(modules, '@types', pkg)
    copy(dir, target, file => !/\/(test|v\d+|package\.json)$/.test(file))
    // DefinitelyTyped adds the manifest export when publishing. Next resolves
    // it to verify the declarations before it starts the dev server.
    const metadata = require(path.join(dir, 'package.json'))
    if (metadata.exports) metadata.exports['./package.json'] = './package.json'
    manifest(target, metadata)
  }
  packageFiles(sources.csstype, 'csstype', ['package.json', 'index.d.ts', 'LICENSE'])
  copy(path.join(sources.undici, 'types'), path.join(modules, 'undici-types'))
  manifest(path.join(modules, 'undici-types'), { name: 'undici-types', types: 'index.d.ts' })

  for (const [input, name] of Object.entries({
    dotenv: 'dotenv', dotenvExpand: 'dotenv-expand', postcss: 'postcss', nanoid: 'nanoid',
    sourceMap: 'source-map-js', picocolors: 'picocolors', caniuse: 'caniuse-lite', tslib: 'tslib',
  })) {
    copy(sources[input], path.join(modules, name),
      file => !/\/(tests?|spec|examples|bench|bench-js|benchmarks|media|\.github|node_modules|.*\.lock|.*-lock\.(json|yaml))$/.test(file))
  }

  const helpers = path.join(modules, '@swc/helpers')
  copy(path.join(sources.swc, 'packages/helpers'), helpers)
  for (const file of fs.readdirSync(path.join(helpers, 'esm'))) {
    if (!file.endsWith('.js')) continue
    const source = fs.readFileSync(path.join(helpers, 'esm', file), 'utf8')
    const js = compile(source, file).replace(/require\("(\.\/[^"]+)\.js"\)/g, 'require("$1.cjs")')
    write(path.join(helpers, 'cjs', file.replace(/\.js$/, '.cjs')), js)
  }

  const baseline = path.join(modules, 'baseline-browser-mapping')
  manifest(baseline, { name: 'baseline-browser-mapping', main: 'index.js' })
  for (const file of ['index.ts', 'scripts/expose-data.ts', 'data/data.js']) {
    transpile(path.join(sources.baseline, 'src', file), path.join(baseline, file.replace(/\.ts$/, '.js')))
  }

  const env = path.join(modules, '@next/env')
  packageFiles(path.join(packages, 'next-env'), '@next/env', ['package.json'])
  transpile(path.join(packages, 'next-env/index.ts'), path.join(env, 'dist/index.js'))

  const styled = path.join(modules, 'styled-jsx')
  packageFiles(sources.styledJsx, 'styled-jsx', ['index.js', 'style.js', 'index.d.ts', 'style.d.ts', 'license.md'])
  manifest(styled, { name: 'styled-jsx', version: '5.1.6', main: 'index.js' })
  for (const file of fs.readdirSync(sources.styledJsx)) {
    if (file.endsWith('.d.ts')) copy(path.join(sources.styledJsx, file), path.join(dist, 'styled-jsx/types', file))
  }
  for (const file of ['index.js', 'style.js', 'stylesheet-registry.js', 'lib/stylesheet.js', 'lib/hash.js']) {
    const js = fs.readFileSync(path.join(sources.styledJsx, 'src', file), 'utf8')
      .replace("'string-hash'", "'next/dist/compiled/string-hash'")
      .replace("'client-only'", "'next/dist/compiled/client-only'")
    write(path.join(styled, 'dist/index', file), compile(js, file))
  }
}

// Match the public CommonJS default exports in Next's taskfile-swc.js.
const exposeDefault = [
  "if (exports.default && ['function','object'].includes(typeof exports.default) && exports.default.__esModule === undefined) {",
  "  Object.defineProperty(exports.default, '__esModule', { value: true });",
  "  module.exports = Object.assign(exports.default, exports);",
  "}",
].join('\n')

function buildNext() {
  const root = path.join(packages, 'next')
  copy(root, next, file => file !== path.join(root, 'src'))
  copy(path.join(root, 'src/compiled'), path.join(dist, 'compiled'))
  copy(path.join(modules, 'react-refresh'), path.join(dist, 'compiled/react-refresh'))
  const requiredReact = require(path.join(sources.nextjs, 'package.json')).devDependencies['react-server-dom-webpack']
  const sourceDir = path.join(root, 'src')
  for (const file of fs.readdirSync(sourceDir, { recursive: true })) {
    if (/^(compiled|bundles)\//.test(file) || /(\.test|\.stories|\.spec|\.d)\.[jt]sx?$/.test(file)) continue
    if (/(^|\/)(__tests__|__fixtures__|fixture|fixtures|tests|storybook)\//.test(file)) continue
    if (/\.(jsonc?|woff2|wasm|css)$/.test(file)) {
      copy(path.join(sourceDir, file), path.join(dist, file))
      if (file.endsWith('.css')) copy(path.join(sourceDir, file), path.join(dist, 'esm', file))
      continue
    }
    if (!/\.(ts|tsx|js|mts)$/.test(file)) continue
    let source = fs.readFileSync(path.join(sourceDir, file), 'utf8')
    // The dev overlay normally asks a package manager for the current registry.
    // A source-pinned development build uses Next's existing offline status.
    if (file === 'server/dev/hot-reloader-shared-utils.ts') {
      source = source.replace(/export async function getVersionInfo\(\)[\s\S]*?\n\}/,
        'export async function getVersionInfo() { return getPendingVersionInfo() }')
    }
    if (file === 'lib/verify-typescript-setup.ts') {
      source = source.replace(/if \(deps\.missing\?\.length > 0\) \{[\s\S]*?\n    \}/,
        'if (deps.missing?.length) throw new Error("Missing Nix dependencies: " + deps.missing.map(d => d.pkg).join(", "))')
    }
    const jsFile = file.replace(/\.(ts|tsx|mts)$/, file.endsWith('.mts') ? '.mjs' : '.js')
    const entry = file.startsWith('bin/') ? jsFile.replace(/\.js$/, '') : jsFile
    const interop = /^(client\/|next-devtools\/|pages\/_(app|error)|shared\/.*\/(config|constants|dynamic|app-dynamic|head|runtime-config)\.)/.test(file)
    for (const esm of [false, true]) {
      if (esm && /^(bin|cli|diagnostics|telemetry|trace)\//.test(file)) continue
      let code = compile(source, file, esm || file.startsWith('api/') || file.endsWith('.mts'))
        .replaceAll('process.env.__NEXT_VERSION', JSON.stringify(nextPackage.version))
        .replaceAll('process.env.__NEXT_REQUIRED_NODE_VERSION_RANGE', JSON.stringify(nextPackage.engines.node))
        .replaceAll('process.env.REQUIRED_APP_REACT_VERSION', JSON.stringify(requiredReact))
      if (interop && !esm) code += '\n' + exposeDefault
      write(path.join(dist, esm ? 'esm' : '', entry), code)
    }
  }
  const utils = path.join(packages, 'react-refresh-utils')
  for (const file of fs.readdirSync(utils, { recursive: true })) {
    if (!file.endsWith('.ts') || file.endsWith('.d.ts')) continue
    const src = fs.readFileSync(path.join(utils, file), 'utf8')
      .replaceAll('react-refresh/runtime', 'next/dist/compiled/react-refresh/runtime')
    write(path.join(dist, 'compiled/@next/react-refresh-utils/dist', file.replace(/\.ts$/, '.js')), compile(src, file))
  }
  copy(path.join(packages, 'next-polyfill-module/src/index.js'), path.join(dist, 'build/polyfills/polyfill-module.js'))
}

installDependencies()
buildNext()
