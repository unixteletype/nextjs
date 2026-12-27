{
  description = "Next.js TSX project templates";
  outputs = { self }: {
    templates.default = self.templates.nextjs;
    templates.nextjs = {
      path = ./nextjs;
      description = "Next.js App Router starter with pinned upstream flake inputs";
    };
  };
}
