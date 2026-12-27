# Next.js with Nix

On Apple Silicon macOS with Xcode and Nix flakes, run this from the project root.

```sh
nix run
```

Open [127.0.0.1:3000](http://127.0.0.1:3000). Edit `app/page.tsx` and save to see Fast Refresh. Stop the server with Ctrl+C. To choose a different port, run `nix run . -- --port 3100`.

The first build compiles Node.js with the Apple toolchain. Nix reuses that build for other projects created from the same template. If you use Git, add the flake, lock file, build scripts and `nix/` directory to the index so Nix can see them.

## Check the project

After the first launch, run these in a second terminal from the project root.

```sh
curl -fsS http://127.0.0.1:3000/ | grep -oF '<h1>Hello, Next.js!</h1>'
nix run .#tsc -- --noEmit
```

## Resume a build

Run the commands below to see build output for each step. Nix reuses completed steps.

```sh
nix run -L .#node -- --version
nix run -L .#tsc -- --version
nix build -L --no-link .
nix run
```

The launcher places the dependencies under `.nix-next/` and links `node_modules` there so Turbopack can resolve files inside the project. Move any pre-existing, independently managed `node_modules` aside before launching.

## Build inputs

- The flake pins [Node.js 24.24.0](https://github.com/nodejs/node/tree/v24.24.0) and [TypeScript 5.9.3](https://github.com/microsoft/TypeScript/tree/v5.9.3). The Node build uses the bundled small ICU data. TypeScript's checked-in compiler bootstraps the compiler and CLI from source.
- [Next.js 16.5.3](https://github.com/vercel/next.js/tree/v16.5.3) supplies the App Router starter and the development server. The build compiles the CLI, bundles the development runtimes using Next's bundled Webpack and runs `next dev --turbopack`. The flake controls dependency installation and disables the registry update check.
- Two checksum-verified archives in `nix/vendor/` preserve upstream GitHub Actions outputs after their download links expire. The [Next.js build](https://github.com/vercel/next.js/actions/runs/49909621488) supplies the macOS arm64 SWC binary. The [React build](https://github.com/facebook/react/actions/runs/45291935387) supplies the CommonJS bundles, licenses and package metadata for React, React DOM, Scheduler, React Refresh and use-sync-external-store. Their entry points come from [the matching React commit](https://github.com/facebook/react/tree/89d7b2b4afda0e557dca094fa571779259e853db).
- The development dependencies are pinned in `flake.lock`. To add a package, declare its source in `flake.nix` and include its runtime files in `nix/build-next.cjs`. Editing `package.json` alone does not install dependencies.
