# Next.js flake template

Create a Next.js TypeScript project on Apple Silicon macOS.

```sh
mkdir my-app && cd my-app
nix flake init -t github:unixteletype/nextjs
nix flake lock
git init
git add .
nix run
```

Visit http://127.0.0.1:3000 and edit `app/page.tsx`.

## Use the flake in an existing compatible project

Save this as `flake.nix` beside `package.json`. The launcher needs a free `node_modules` path.

```nix
{
  inputs.nextjs.url = "github:unixteletype/nextjs";

  outputs = { nextjs, ... }: {
    inherit (nextjs) apps;
  };
}
```

Run `nix flake lock` and commit both flake files. Run `nix run` to start development. After launch, use `nix run .#tsc -- --noEmit` to check types. Update with `nix flake update nextjs`.

The default and `#nextjs` templates keep the build scripts upstream. Use `#full` to copy the scripts and archives into your project instead.

## Requirements

Use Nix with flakes and nix-command enabled, Git, and the Apple command line developer tools including Python 3. The builders need access to the host toolchain. Tested on aarch64-darwin with sandboxing off. Linux and Intel Macs are unsupported.

Allow time for the first build. Compiling Node took about 53 minutes on the test Mac. Subsequent projects can reuse the Nix store. This template runs the development server only.

Nix handles dependencies without npm, npx, the npm registry or nixpkgs. See the [project guide](nextjs/README.md) for provenance and checks.

## Test unpublished changes

```sh
nix flake check
template="$PWD"
mkdir ../my-test && cd ../my-test
nix flake init -t "$template"
nix run --override-input nextjs "$template"
```
