# Toca y aprende

App para aprender a tocar el bajo y el piano desde cero: lecciones de teoría, afinador de bajo,
prueba de micrófono y práctica con canciones. La partitura avanza y cada nota se marca en verde
(bien), amarillo (a destiempo) o rojo (equivocada), escuchando el instrumento por el micrófono.

## Cómo sale una versión nueva

1. Cambia lo que quieras (casi todo está en `index.html`).
2. Haz commit en `main`. **El mensaje del commit son las novedades** que verá la gente en el aviso.
3. Sube el cambio (`git push`). GitHub compila la APK, le pone la siguiente serie
   (`BP-AAMMDD-NNNN`) y la publica en *Releases*.
4. Al abrir la app, los móviles ven el aviso «Hay una versión nueva», pulsan *Actualizar ahora*
   y Android pide confirmar la instalación.

Los cambios que solo tocan archivos `.md` no generan versión.

## Puesta en marcha (una sola vez)

En *Settings › Secrets and variables › Actions* del repositorio, crea:

| Secreto | Valor |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | La clave de firma `firma.jks` en base64 (`base64 -w0 firma.jks`) |
| `ANDROID_KEYSTORE_PASSWORD` | La contraseña de esa clave |

Usa **siempre la misma clave**: si cambia, Android no deja instalar la actualización encima.
La clave no se sube nunca al repositorio. El repositorio debe ser **público** para que la app
pueda consultar las versiones sin contraseña.

## Instalar la primera vez

Descarga la APK de la última versión en *Releases* y ábrela en el móvil (Android 8 o superior).
Android pedirá permitir instalar aplicaciones de esa fuente. Después, las actualizaciones llegan
desde la propia app. La primera actualización pedirá también permitir que *Toca y aprende*
instale aplicaciones.

## Compilar en tu ordenador

```bash
ANDROID_HOME=/ruta/al/sdk APP_REPO=usuario/repositorio android/build.sh
```

Hace falta Java 17 o superior y, del SDK de Android, `platforms;android-35` y `build-tools;35.0.0`.

## Pruebas

```bash
node tests/pitch.test.js
```

Comprueba que la detección de notas reconoce bien tonos de bajo (Mi1 a Mi3) y de piano (Do3 a Do6).
