const fs = require('node:fs')
const path = require('node:path')
const { execFileSync } = require('node:child_process')

// Turbopack follows real paths and requires files under the project root.
const cache = '.nix-next'
const target = path.join(cache, path.basename(__dirname), 'node_modules')
const modules = 'node_modules'
const existing = fs.lstatSync(modules, { throwIfNoEntry: false })

if (!fs.existsSync('package.json')) {
  throw new Error('Run nix run in the project directory containing package.json.')
}
if (existing) {
  const link = existing.isSymbolicLink() && fs.readlinkSync(modules)
  if (!link || !link.startsWith(cache + '/')) {
    throw new Error('Move the existing node_modules aside before starting this template.')
  }
  if (link === target && fs.existsSync(target)) process.exit(0)
}

// Publish complete trees only. A concurrent launch can finish the same copy first.
fs.mkdirSync(path.dirname(target), { recursive: true })
const stage = fs.mkdtempSync(path.join(cache, 'prepare-'))
try {
  if (!fs.existsSync(target)) {
    const staged = path.join(stage, modules)
    // On macOS the copy inherits the Nix store's read-only directory modes.
    // Restore write access before moving it between parents or cleaning it up.
    try {
      fs.cpSync(path.join(__dirname, modules), staged, {
        recursive: true,
        mode: fs.constants.COPYFILE_FICLONE,
      })
    } finally {
      if (fs.existsSync(staged)) execFileSync('/bin/chmod', ['-R', 'u+w', staged])
    }
    try {
      fs.renameSync(staged, target)
    } catch (error) {
      if (!['EEXIST', 'ENOTEMPTY'].includes(error.code) || !fs.existsSync(target)) throw error
    }
  }
  const stagedLink = path.join(stage, 'link')
  fs.symlinkSync(target, stagedLink)
  fs.renameSync(stagedLink, modules)
} finally {
  fs.rmSync(stage, { recursive: true, force: true })
}
