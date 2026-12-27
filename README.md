# Next.js flake template

Create a Next.js TypeScript project on Apple Silicon macOS. Replace unixteletype with the GitHub account hosting this repository.

```sh
mkdir my-app && cd my-app
nix flake init -t github:unixteletype/nextjs-flake#nextjs
git init
git add .
nix run
```

Visit http://127.0.0.1:3000 and edit `app/page.tsx`. The default template is also available without `#nextjs`. To pin a release, use `github:unixteletype/nextjs-flake/v0.1.0#nextjs` once that tag exists.

## Requirements

Use Nix with flakes and nix-command enabled, Git, and the Apple command line developer tools including Python 3. The builders need access to the host toolchain. Tested on aarch64-darwin with sandboxing off. Linux and Intel Macs are unsupported.

Allow time for the first build. Compiling Node took about 53 minutes on the test Mac. Subsequent projects can reuse the Nix store. This template runs the development server only.

Nix handles dependencies without npm, npx, the npm registry or nixpkgs. Keep both lock files and the two GitHub Actions archives under `nextjs/nix/vendor/`. See the [project guide](nextjs/README.md) for provenance and checks.

## Test a checkout

From the repository root, after staging any changes, run the following in a shell. Keep development work in a separate directory so generated files stay out of the template.

```sh
nix flake check
template="$PWD"
mkdir ../my-test && cd ../my-test
nix flake init -t "$template#nextjs"
git init
git add .
nix run
```
