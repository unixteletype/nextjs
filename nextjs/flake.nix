{
  description = "Next.js TypeScript starter";

  inputs = {
    node.url = "git+https://github.com/nodejs/node.git?ref=refs/tags/v24.24.0&shallow=1";
    node.flake = false;
    typescript.url = "git+https://github.com/microsoft/TypeScript.git?ref=refs/tags/v5.9.3&shallow=1";
    typescript.flake = false;
    nextjs.url = "github:vercel/next.js/v16.5.3";
    nextjs.flake = false;
    react.url = "github:facebook/react/89d7b2b4afda0e557dca094fa571779259e853db";
    react.flake = false;
    baseUI = { url = "github:mui/base-ui/v1.0.0-beta.2"; flake = false; };
    layoutEffect = { url = "github:Andarist/use-isomorphic-layout-effect/v1.2.1"; flake = false; };
    floatingUI = { url = "github:floating-ui/floating-ui/38f8b5acc419a286538ce8d7f78c28d58edf6900"; flake = false; };
    reselect = { url = "github:reduxjs/reselect/v5.1.1"; flake = false; };
    tabbable = { url = "github:focus-trap/tabbable/v6.2.0"; flake = false; };
    objectAssign = { url = "github:sindresorhus/object-assign/v4.1.1"; flake = false; };
    whatwgFetch = { url = "github:JakeChampion/fetch/v3.0.0"; flake = false; };
    coreJs = { url = "github:zloirock/core-js/v3.38.1"; flake = false; };
    dotenv = { url = "github:motdotla/dotenv/v16.3.1"; flake = false; };
    dotenvExpand = { url = "github:motdotla/dotenv-expand/v10.0.0"; flake = false; };
    styledJsx = { url = "github:vercel/styled-jsx/v5.1.6"; flake = false; };
    caniuse = { url = "github:browserslist/caniuse-lite/1.0.30001746"; flake = false; };
    baseline = { url = "github:web-platform-dx/baseline-browser-mapping/v2.9.19"; flake = false; };
    swc = { url = "github:swc-project/swc/v1.16.32"; flake = false; };
    postcss = { url = "github:postcss/postcss/8.5.23"; flake = false; };
    nanoid = { url = "github:ai/nanoid/3.3.16"; flake = false; };
    picocolors = { url = "github:alexeyraspopov/picocolors/v1.1.1"; flake = false; };
    sourceMap = { url = "github:7rulnik/source-map-js/v1.2.1"; flake = false; };
    csstype = { url = "github:frenic/csstype/v3.2.3"; flake = false; };
    tslib = { url = "github:microsoft/tslib/v2.8.1"; flake = false; };
    undici = { url = "github:nodejs/undici/v7.16.0"; flake = false; };
    types = { url = "github:DefinitelyTyped/DefinitelyTyped/f272b462a1c0d84268b73b2f0c4e2e26c2bcb054"; flake = false; };
  };

  outputs = inputs@{ node, typescript, ... }:
    let
      system = "aarch64-darwin";
      runtime = builtins.derivation {
        name = "node-v24.24.0";
        inherit system;
        src = node.outPath;
        builder = "/bin/sh";
        args = [ ./build-node.sh ];
      };
      compiler = builtins.derivation {
        name = "typescript-5.9.3";
        src = typescript.outPath;
        inherit runtime system;
        builder = "/bin/sh";
        args = [ ./build-typescript.sh ];
      };
      framework = builtins.derivation {
        name = "next-dev-16.5.3";
        inherit runtime compiler system;
        builders = ./nix;
        sources = builtins.toJSON (builtins.mapAttrs (_: input: input.outPath)
          (builtins.removeAttrs inputs [ "self" "node" "typescript" ]));
        builder = "/bin/sh";
        args = [ ./nix/build.sh ];
      };
    in {
      packages.${system} = {
        default = framework;
        node = runtime;
        typescript = compiler;
      };
      apps.${system} = {
        default = {
          type = "app";
          program = "${framework}/bin/next-dev";
          meta.description = "Start the Next.js development server with Turbopack";
        };
        node = {
          type = "app";
          program = "${runtime}/bin/node";
          meta.description = "Run Node.js built from the upstream Git tag";
        };
        tsc = {
          type = "app";
          program = "${compiler}/bin/tsc";
          meta.description = "Run the TypeScript compiler";
        };
      };
    };
}
