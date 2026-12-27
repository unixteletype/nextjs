set -eu
export PATH=/usr/bin:/bin:/usr/sbin:/sbin
export HOME="$TMPDIR/home"
mkdir -p "$HOME"
cp -R "$src" source
chmod -R u+w source
cd source
./configure --without-npm --with-intl=small-icu
make -j"${NIX_BUILD_CORES:-2}" node
mkdir -p "$out/bin"
cp out/Release/node "$out/bin/node"
"$out/bin/node" --version
