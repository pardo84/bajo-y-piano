#!/usr/bin/env bash
# Compila bajo.c a WebAssembly (con SIMD y sin él) y lo guarda dentro de index.html. Necesita clang y wasm-ld.
set -euo pipefail
cd "$(dirname "$0")"; T="$(mktemp -d)"; trap 'rm -r "$T"' EXIT
CF="--target=wasm32 -ffast-math -nostdlib -fno-builtin -Wl,--no-entry -Wl,--strip-all -Wl,-z,stack-size=32768 -Wall -Oz"
clang $CF -msimd128 -o "$T/simd.wasm" bajo.c
clang $CF -o "$T/plano.wasm" bajo.c
python3 - "$T" <<'PY'
import base64, re, sys
p = '../../index.html'; s = open(p, encoding='utf-8').read()
for k in ('simd', 'plano'):
    b = base64.b64encode(open(f'{sys.argv[1]}/{k}.wasm', 'rb').read()).decode(); s, n = re.subn(rf'(\n  {k}:")[A-Za-z0-9+/=]+"', lambda m: m[1] + b + '"', s); assert n == 1, f'No encuentro {k} en index.html'; print(k, len(b))
open(p, 'w', encoding='utf-8').write(s)
PY
