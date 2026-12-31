#!/usr/bin/env bash
set -euo pipefail
# Invoked with fixed manifest values by project-init.mjs. No global installation.
base=$1
kind=$2
archive=$3
destination=$4
if [[ -e "$base/$destination" ]]; then
    echo "Incomplete or incompatible installation: $base/$destination. Move it aside and retry." >&2
    exit 1
fi
stage=$(mktemp -d "$base/.install-$kind-XXXXXX")
trap 'rm -rf -- "$stage"' EXIT
tar -xf "$base/$archive" -C "$stage"
if [[ "$kind" == rust ]]; then
    # Keep the existing minimal native Rust contract; Windows rustup supplies WASM.
    bash "$stage/rust-1.100.0-x86_64-unknown-linux-gnu/install.sh" \
        --prefix="$base/$destination" --disable-ldconfig \
        --components=rustc,rust-std-x86_64-unknown-linux-gnu
else
    mv -- "$stage/$destination" "$base/$destination"
fi
