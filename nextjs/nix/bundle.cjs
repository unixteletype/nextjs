const fs = require('node:fs')
const path = require('node:path')
const { createRequire } = require('node:module')

const sources = JSON.parse(process.env.sources)
const modules = path.join(process.env.out, 'node_modules')
const next = path.join(modules, 'next')
const dist = path.join(next, 'dist')
const compiled = path.join(dist, 'compiled')
const fromNext = createRequire(path.join(next, 'package.json'))
const webpack = fromNext('next/dist/compiled/webpack/webpack-lib')

function bundle(config) {
  return new Promise((resolve, reject) => {
    const compiler = webpack({ context: next, ...config })
    compiler.run((err, stats) => {
      compiler.close(() => {
        if (err) return reject(err)
        if (stats.hasErrors()) {
          return reject(new Error(stats.toString({ all: false, errors: true, errorDetails: false })))
        }
        console.log(stats.toString({ all: false, assets: true, modules: false }).slice(0, 450))
        resolve()
      })
    })
  })
}

async function runtimes() {
  // Use Next's own route-module entry points, React server layers and aliases.
  // The Git checkout already contains Webpack 5. Omit release-only tools.
  process.env.NEXT_DEBUG_INTERNALS = 'true'
  const config = fs.readFileSync(path.join(next, 'next-runtime.webpack-config.js'), 'utf8')
    .replace("require('@rspack/core')", "require('./dist/compiled/webpack/webpack-lib')")
    .replace("const { BundleAnalyzerPlugin } = require('webpack-bundle-analyzer')", '')
    .replace("const DevToolsIgnoreListPlugin = require('./webpack-plugins/devtools-ignore-list-plugin')", '')
    .replace('new DevToolsIgnoreListPlugin({ shouldIgnorePath }),', '')
  const file = path.join(next, 'dev-runtime.cjs')
  fs.writeFileSync(file, config)
  const configure = require(file)
  for (const bundleType of ['app', 'pages', 'app-worker']) {
    const options = configure({ dev: true, turbo: true, experimental: false, bundleType })
    // The sources are already compiled and have no external source maps.
    options.module.rules = options.module.rules.filter(rule => rule.loader !== 'source-map-loader')
    options.devtool = false
    options.experiments = { layers: true }
    await bundle(options)
  }
  fs.unlinkSync(file)
}

async function devtools() {
  const floating = path.join(sources.floatingUI, 'packages')
  const base = path.join(sources.baseUI, 'packages')
  await bundle({
    entry: path.join(dist, 'esm/next-devtools/entrypoint.js'),
    mode: 'development',
    target: 'web',
    devtool: false,
    output: {
      path: path.join(compiled, 'next-devtools'),
      filename: 'index.js',
      library: { type: 'commonjs-static' },
    },
    resolve: {
      extensions: ['.ts', '.tsx', '.js', '.json'],
      extensionAlias: { '.js': ['.js', '.ts', '.tsx'] },
      modules: [modules],
      alias: {
        'react': path.join(compiled, 'react'),
        'react-dom': path.join(compiled, 'react-dom'),
        'scheduler': path.join(compiled, 'scheduler'),
        'use-isomorphic-layout-effect': path.join(sources.layoutEffect, 'src'),
        '@base-ui-components/react': path.join(base, 'react/src'),
        '@base-ui-components/utils': path.join(base, 'utils/src'),
        '@floating-ui/core': path.join(floating, 'core/src'),
        '@floating-ui/dom': path.join(floating, 'dom/src'),
        '@floating-ui/utils': path.join(floating, 'utils/src'),
        '@floating-ui/react-dom': path.join(floating, 'react-dom/src'),
        reselect: path.join(sources.reselect, 'src'),
        tabbable: path.join(sources.tabbable, 'src/index.js'),
      },
    },
    module: {
      rules: [
        { test: /\.(tsx?|css)$/, loader: path.join(__dirname, 'ui-loader.cjs') },
      ],
    },
  })
}

async function polyfills() {
  await bundle({
    entry: path.join(sources.nextjs, 'packages/next-polyfill-nomodule/src/index.js'),
    mode: 'development',
    target: ['web', 'es5'],
    devtool: false,
    output: { path: path.join(dist, 'build/polyfills'), filename: 'polyfill-nomodule.js' },
    resolve: {
      alias: {
        'core-js/features': path.join(sources.coreJs, 'packages/core-js/full'),
        'object-assign': path.join(sources.objectAssign, 'index.js'),
        'whatwg-fetch': path.join(sources.whatwgFetch, 'fetch.js'),
      },
    },
  })
}

async function build() {
  await runtimes()
  await devtools()
  await polyfills()
}

build().catch(error => {
  console.error(error)
  process.exitCode = 1
})
