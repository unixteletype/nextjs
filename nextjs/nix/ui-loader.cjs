const path = require('node:path')
const swc = require(path.join(process.env.out, 'node_modules/@next/swc/native/next-swc.darwin-arm64.node'))

module.exports = function uiLoader(source) {
  if (this.resourcePath.endsWith('.css')) {
    const imports = []
    const css = source.replace(/@import\s+['"]([^'"]+)['"]\s*;/g, (_, file) => {
      imports.push('require(' + JSON.stringify(file) + ');')
      return ''
    })
    return [
      ...imports,
      'const element = document.createElement("style");',
      'element.textContent = ' + JSON.stringify(css) + ';',
      'require("next/dist/build/webpack/loaders/devtool/devtool-style-inject")(element);',
    ].join('\n')
  }
  const options = {
    filename: this.resourcePath,
    disableNextSsg: true,
    jsc: {
      parser: { syntax: 'typescript', tsx: this.resourcePath.endsWith('.tsx') },
      target: 'es2020',
      transform: { react: { runtime: 'automatic' } },
    },
    module: { type: 'es6' },
  }
  return swc.transformSync(source, false, Buffer.from(JSON.stringify(options))).code
}
