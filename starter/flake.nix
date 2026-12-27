{
  inputs.nextjs.url = "github:unixteletype/nextjs";

  outputs = { nextjs, ... }: {
    inherit (nextjs) apps;
  };
}
