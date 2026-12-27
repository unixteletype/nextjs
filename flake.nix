{
  description = "Next.js development tools and TypeScript starters";
  inputs.framework.url = "path:./nextjs";

  outputs = { self, framework }: {
    inherit (framework) apps;
    templates.default = self.templates.nextjs;
    templates.nextjs = {
      path = ./starter;
      description = "Next.js App Router starter using the GitHub flake";
    };
    templates.full = {
      path = ./nextjs;
      description = "Next.js starter with local build scripts and vendored archives";
    };
  };
}
