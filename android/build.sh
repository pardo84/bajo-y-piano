#!/usr/bin/env bash
# Compila la APK sin Gradle y le asigna un número de serie nuevo.
#   En local:      ANDROID_HOME=/ruta/al/sdk APP_REPO=usuario/repo ./build.sh
#   En GitHub:     lo lanza .github/workflows/version.yml (BUILD_NUMBER y la clave vienen de allí)
set -euo pipefail
cd "$(dirname "$0")"
SDK="${ANDROID_HOME:?Define ANDROID_HOME}"
BT="$SDK/build-tools/35.0.0"; JAR="$SDK/platforms/android-35/android.jar"
CI="${CI:-false}"

# --- Número de serie: contador de compilaciones + fecha ---
N="${BUILD_NUMBER:-$(( $(cat version.txt 2>/dev/null || echo 1) + 1 ))}"
SERIAL="BP-$(date +%y%m%d)-$(printf %04d "$N")"
VERSION_CODE="$N"; VERSION_NAME="1.0.$N"
REPO="${APP_REPO:-${GITHUB_REPOSITORY:-}}"
# Clave pública de las licencias. Sin ella (compilación en local) la app no pide licencia
LIC=""; if [ -n "${KEYSTORE_B64:-}" ]; then LIC="$(node ../tools/licencia.mjs clave)"; fi
if [ "$CI" = "true" ] && [ -z "$LIC" ]; then echo "Falta la clave de las licencias (KEYSTORE_B64)." >&2; exit 1; fi

# Sella versión, serie y repositorio en la página y en los recursos de Android
python3 - "$VERSION_NAME" "$SERIAL" "$VERSION_CODE" "$REPO" "$LIC" <<'PY'
import re, sys
v, s, c, repo, lic = sys.argv[1:6]
p = '../index.html'; t = open(p, encoding='utf-8').read()
t, k = re.subn(r'<meta name="app-version"[^>]*>',
               f'<meta name="app-version" content="{v}" data-serial="{s}" data-code="{c}" data-repo="{repo}">', t)
assert k == 1, 'No encuentro la etiqueta app-version en index.html'
open(p, 'w', encoding='utf-8').write(t)
open('res/values/repo.xml', 'w', encoding='utf-8').write(
  f'<?xml version="1.0" encoding="utf-8"?>\n<resources><string name="app_repo" translatable="false">{repo}</string><string name="lic_key" translatable="false">{lic}</string></resources>\n')
PY

# --- Cuentas ---
# Con FIREBASE_JSON (el archivo google-services.json del proyecto de Firebase) la app pide entrar con una cuenta.
# Sin él se compila como siempre: cada móvil guarda lo suyo y no lleva nada de Google.
CUENTAS="$(python3 google/google.py datos)"

rm -rf build && mkdir -p build/classes build/dex build/gen assets
cp ../index.html ../bajo.bin ../licencia-spleeter.txt ../licencia-playwrite.txt assets/
rm -rf assets/clips && cp -r ../clips assets/clips
rm -rf assets/fotos && cp -r ../fotos assets/fotos
rm -rf assets/musica && cp -r ../musica assets/musica
"$BT/aapt2" compile --dir res -o build/res.zip
MANIFIESTO=AndroidManifest.xml; FUENTES=(src); RES=(build/res.zip); MAS=(); CP=""
if [ "$CUENTAS" = "google" ]; then
  python3 google/google.py bibliotecas build/google
  for d in build/google/res/*/; do n="$(basename "$d")"; "$BT/aapt2" compile --dir "$d" -o "build/google/$n.zip"; RES=("build/google/$n.zip" "${RES[@]}"); done
  MANIFIESTO=build/google/AndroidManifest.xml; FUENTES+=(google/src); CP="$(printf '%s:' build/google/jars/*.jar)"
  # De los textos de Google solo se guardan los idiomas de la app (y el inglés, que es el de reserva)
  MAS=(--auto-add-overlay --extra-packages "$(cat build/google/paquetes.txt)" --proguard build/google/pantallas.pro -c es,ca,en)
fi
"$BT/aapt2" link -o build/base.apk -I "$JAR" --manifest "$MANIFIESTO" -A assets --java build/gen \
  --min-sdk-version 26 --target-sdk-version 35 --version-code "$VERSION_CODE" \
  --version-name "$VERSION_NAME ($SERIAL)" ${MAS[@]+"${MAS[@]}"} "${RES[@]}"
javac -nowarn -Xlint:-options -source 8 -target 8 -bootclasspath "$JAR:$BT/core-lambda-stubs.jar" -cp "$CP" \
  -d build/classes $(find "${FUENTES[@]}" build/gen -name '*.java')
if [ "$CUENTAS" = "google" ]; then
  # R8 deja solo lo que se usa de las bibliotecas; la app va entera
  java -cp "$BT/lib/d8.jar" com.android.tools.r8.R8 --release --min-api 26 --lib "$JAR" --output build/dex --no-data-resources --map-diagnostics info none \
    --pg-conf google/reglas.pro --pg-conf build/google/reglas.pro --pg-conf build/google/pantallas.pro \
    $(find build/classes -name '*.class') build/google/jars/*.jar
else
  "$BT/d8" --release --min-api 26 --lib "$JAR" --output build/dex $(find build/classes -name '*.class')
fi
cp build/base.apk build/unsigned.apk
(cd build/dex && zip -q ../unsigned.apk classes*.dex)
"$BT/zipalign" -f -p 4 build/unsigned.apk build/aligned.apk

# --- Firma: siempre la misma clave, o Android no instalará la actualización encima ---
if [ ! -f firma.jks ]; then
  if [ "$CI" = "true" ]; then echo "Falta la clave de firma (secreto ANDROID_KEYSTORE_BASE64)." >&2; exit 1; fi
  keytool -genkeypair -keystore firma.jks -alias bajoypiano -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass "${KS_PASS:-bajoypiano}" -keypass "${KS_PASS:-bajoypiano}" -dname "CN=Bajo y piano" >/dev/null 2>&1
fi
# Google solo deja entrar a la app si su firma está dada de alta en el proyecto de Firebase
if [ "$CUENTAS" = "google" ]; then
  SHA1="$(keytool -list -v -keystore firma.jks -alias bajoypiano -storepass "${KS_PASS:-bajoypiano}" 2>/dev/null | sed -n 's/^.*SHA1: *//p' | head -1)"
  python3 google/google.py huella "$SHA1" || [ "$CI" != "true" ]
fi
OUT="../Lolala-$SERIAL.apk"
"$BT/apksigner" sign --ks firma.jks --ks-key-alias bajoypiano --ks-pass "pass:${KS_PASS:-bajoypiano}" --out "$OUT" build/aligned.apk
"$BT/apksigner" verify "$OUT"
printf 'SERIAL=%s\nVERSION_NAME=%s\nVERSION_CODE=%s\nAPK=%s\n' "$SERIAL" "$VERSION_NAME" "$VERSION_CODE" "$(cd .. && pwd)/Lolala-$SERIAL.apk" > build/release.env

# --- Registro local (en GitHub el registro es la lista de versiones publicadas) ---
if [ "$CI" != "true" ]; then
  echo "$N" > version.txt
  LOG=../VERSIONES.md
  [ -f "$LOG" ] || printf '# Versiones de Lolalá\n\n| Serie | Versión | Código | Fecha | SHA-256 (inicio) |\n|---|---|---|---|---|\n' > "$LOG"
  printf '| %s | %s | %s | %s | %s |\n' "$SERIAL" "$VERSION_NAME" "$VERSION_CODE" "$(date '+%Y-%m-%d %H:%M')" "$(sha256sum "$OUT" | cut -c1-16)" >> "$LOG"
fi
echo "APK lista: $(cd .. && pwd)/Lolala-$SERIAL.apk  (serie $SERIAL, versión $VERSION_NAME)"
