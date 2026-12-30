#!/usr/bin/env bash
# Todas las pruebas de las cuentas, con los simuladores de Firebase ya en marcha:
#   cd firebase && npx firebase-tools@14 emulators:exec --only auth,firestore --project demo-lolala "bash ../tests/cuentas/todo.sh"
# Van una detrás de otra: cada una empieza vaciando los simuladores.
cd "$(dirname "$0")/../.."; mal=0
for p in "reglas.mjs" "listo.mjs" "motor.mjs" "pantallas.mjs" "opcional.mjs" "azar.mjs 4 80" "azar.mjs 9 80"; do
  echo "== $p"; node tests/cuentas/$p || mal=1
done
exit $mal
