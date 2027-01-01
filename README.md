# Lolalá

Antes se llamaba «Toca y aprende».

App familiar para aprender bajo, guitarra, ukelele, piano, ajedrez, matemáticas, inglés, lectura en castellano y catalán, y el examen ACTIC: lecciones de teoría, afinador,
prueba de micrófono y práctica con canciones. La partitura avanza y cada nota se marca en verde
(bien), amarillo (a destiempo) o rojo (equivocada), escuchando el instrumento por el micrófono.

- **Prueba de nivel**: al estrenar un curso se elige entre hacerla (bloques cortos que suben mientras se acierta) o empezar de cero. En «Opciones del curso» se repite o se reinicia el curso.
- **Clásicos de siempre**: último nivel de bajo, guitarra, ukelele y piano, con doce melodías tradicionales o de
  autores en dominio público (Grieg, Tárrega, Beethoven, Pachelbel, Joplin, Foster, Pierpont), en arreglos propios.
- **Ajedrez en 10 niveles**: primeros pasos, reglas especiales (enroque, captura al paso, coronar,
  ahogado), piezas gratis, mate en 1, ataque doble, clavadas y enfiladas, mate en 2, finales contra
  el móvil, aperturas y partidas completas. Además, partida libre contra el móvil (fácil, medio,
  difícil) o entre dos personas.
- **Mira la mano**: animaciones de los dedos en bajo, guitarra, ukelele y piano, a la vez que suenan las notas y también despacio. Están en las lecciones de «Mi camino», en Entrenamiento y en un botón dentro de cada ejercicio y canción, que enseña la mano con sus primeras notas.
- **Coloca las manos**: 17 lecciones de cómo sentarse, dónde va cada mano y qué número tiene cada dedo. A quien ya iba más adelante le salen como «Nueva» y no le cierran nada.
- **Vídeos cortos de la NASA** en Astronomía, sin sonido y sin conexión (créditos en `clips/creditos.txt`).
- **Fotos reales de minerales y rocas**, junto a su dibujo y en las preguntas, sin conexión (créditos en `fotos/creditos.txt`).
- **Canción original**: once piezas de la biblioteca suenan con una grabación de verdad, libre de derechos, casada con la partitura (créditos en `musica/creditos.txt`).
- **Entrenamiento de ajedrez**: problema del día con los problemas ya aprendidos, repaso automático
  de los problemas fallados y mates típicos (pasillo, coz, árabe, Anastasia, beso de la dama,
  escalera y dos alfiles), que se abren al terminar el nivel 4.
- **Premios**: puntos y monedas por lección, meta diaria, racha con protectores, calendario,
  insignias, un diploma por cada nivel terminado y una liga semanal entre los usuarios de la casa.
- **Personaje animado** de cada usuario (respira, parpadea, salta y saluda) con peinados, colores y
  complementos que se compran con monedas o se ganan con insignias.
- **Tarjeta de racha y diplomas** para compartir por WhatsApp o guardar.

- **Repaso espaciado** de matemáticas, inglés y ajedrez: lo fallado vuelve a 1, 3, 7 y 16 días.
- **Corregir los fallos**: al acabar la lección se repiten los ejercicios fallados, en rondas, hasta que todos salen bien.
- **Inglés desde cero**: 20 niveles. Los cuatro primeros son para quien aún no lee: todo se oye, se contesta tocando dibujos y al final llegan las primeras letras y palabras. Los demás van de los 5 años al C2.
- **Aprender a leer**, en castellano y en catalán: 19 niveles: vocales, consonantes, letra de palo, ligada e imprenta, y de ahí a los cuentos y los textos de 18 años. Escucha con el micrófono, marca las palabras falladas y explica trucos.
- **ACTIC de nivel medio**, en catalán: 19 temas, 247 preguntas propias y simulacros de 60 preguntas en 100 minutos. No es un curso oficial.
- **Bienvenida** la primera vez: idioma, usuario, cursos, personaje, puntos y ajustes. Se puede volver a ver desde «Usuarios».
- **Control de tiempo** por usuario: límite diario, horario, tiempo extra y PIN de mayores.
- **Copia de seguridad** en archivo, para pasar los usuarios y su progreso a otro móvil.
- **Cuentas** (si se activan): se entra con Google o con correo y contraseña, y los perfiles, el progreso, la configuración y la licencia van con la cuenta a todos sus dispositivos.
- **Buscar actualización**, en «Usuarios»: comprueba si hay versión nueva y la instala.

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
| `FIREBASE_JSON` | Solo para las cuentas: el contenido de `google-services.json`. Sin él, la app sale sin cuentas |

Usa **siempre la misma clave**: si cambia, Android no deja instalar la actualización encima.
La clave no se sube nunca al repositorio. El repositorio debe ser **público** para que la app
pueda consultar las versiones sin contraseña.

## Instalar la primera vez

Descarga la APK de la última versión en *Releases* y ábrela en el móvil (Android 8 o superior).
Android pedirá permitir instalar aplicaciones de esa fuente. Después, las actualizaciones llegan
desde la propia app. La primera actualización pedirá también permitir que *Lolalá*
instale aplicaciones.

## Compilar en tu ordenador

```bash
ANDROID_HOME=/ruta/al/sdk APP_REPO=usuario/repositorio android/build.sh
```

Hace falta Java 17 o superior y, del SDK de Android, `platforms;android-35` y `build-tools;35.0.0`.

## Pruebas

```bash
node tests/pitch.test.js
node tests/chess.test.js
node tests/bajo.test.mjs
node tests/manos.test.mjs
```

Las de las cuentas usan los simuladores de Firebase: [firebase/LEEME.md](firebase/LEEME.md#pruebas).

La primera comprueba que la detección de notas reconoce bien tonos de bajo (Mi1 a Mi3) y de piano
(Do3 a Do6). La segunda comprueba las reglas del ajedrez contando todas las jugadas posibles en
posiciones de referencia, que cada problema de los 10 niveles tenga solución y que el móvil sepa dar mate.
La tercera separa el bajo de una canción sintética y comprueba sus notas, el tempo y que no escriba nada
donde el bajo calla.
La cuarta repasa las animaciones de las manos y sus lecciones, también en catalán, que los dedos del piano sean
los de los libros y que una lección nueva no le quite a nadie lo que ya tenía abierto o terminado.

## Créditos

El vaivén en zigzag de los botones de «Mi camino» está adaptado de
[sanidhyy/duolingo-clone](https://github.com/sanidhyy/duolingo-clone) (licencia MIT,
© 2024 Sanidhya Kumar Verma). Los dibujos, colores y el resto del camino son de esta app.

Al importar una canción en el curso de bajo, la app separa el bajo de los demás instrumentos en el propio
móvil con la red del bajo de [Spleeter](https://github.com/deezer/spleeter) (licencia MIT, © 2019 Deezer SA:
[licencia-spleeter.txt](licencia-spleeter.txt)). Sus pesos están en `bajo.bin`, que escribe
`tools/bajo/pesos.py`; el motor es `tools/bajo/bajo.c` y `tools/bajo/compila.sh` lo guarda en `index.html`.
Las redes pequeñas que escriben la tablatura están entrenadas con canciones propias.

## Cuentas

Los pasos para activarlas están en [firebase/LEEME.md](firebase/LEEME.md). Sin el secreto `FIREBASE_JSON` la app sale sin cuentas: cada móvil guarda lo suyo, y no lleva nada de Google.

Con las cuentas activadas:

- Hay que entrar siempre, con Google o con correo y contraseña. El idioma se toma del dispositivo y se puede cambiar en esa misma ventana.
- La cuenta es obligatoria. Para que sea opcional, se cambia una etiqueta: [firebase/LEEME.md](firebase/LEEME.md#cuenta-opcional-u-obligatoria).
- Entra cualquiera que se registre, con 30 días de prueba y solo el nivel 1 de cada curso. Quien administra da días de licencia y pasa una cuenta a otro correo desde la propia app.
- Al entrar en un dispositivo nuevo se baja todo. Si se juega en dos a la vez, o sin conexión, los puntos se suman. Se puede jugar 7 días seguidos sin conexión.
- La licencia va con la cuenta: no hace falta ningún código. Los de un móvil siguen valiendo en ese móvil.
- Si un móvil ya tenía usuarios, pasan a la cuenta la primera vez que se entra.

El código está en `index.html`, entre `// ===== Cuentas` y `// ===== Fin de cuentas`. Habla con Firebase por su API web, sin bibliotecas. Quién puede ver y cambiar cada cosa lo deciden las reglas: [firebase/firestore.rules](firebase/firestore.rules).
Las bibliotecas de Google solo se usan para la ventana de elegir cuenta de Android; se bajan al compilar, con versión y huella fijas (`android/google/bibliotecas.txt`).

## Licencias

La app de Android pide licencia. En Claude o en el navegador no se pide.

Con las cuentas activadas, la licencia va con la cuenta y los días se dan en **Administración**, dentro de la app. Los códigos de abajo solo hacen falta si la app sale sin cuentas.

- **Sin licencia:** solo el nivel 1 de cada curso, durante 30 días desde que se abre por primera vez una versión con licencias en ese móvil. Después se cierran todos los cursos.
- **Con licencia:** todo abierto durante los días contratados (30 por defecto). Cuentan desde el día en que se crea el código.
- **Caducada:** se cierran todos los cursos hasta poner un código nuevo. El progreso no se borra.

Cada código vale para un solo móvil. Si se renueva antes de que acabe, los días se suman.

### Crear un código

1. La familia abre la app, entra en **Usuarios > Licencia** y envía el código de su móvil (por ejemplo, `K7QM-2RTX`).
2. En GitHub: **Actions > Crear licencia > Run workflow**. Escribe el código del móvil y los días.
3. Abre la ejecución: el código está en el resumen. Cópialo y envíalo.

No escribas nombres de personas: el repositorio es público. Que el código se vea no importa, porque solo funciona en ese móvil.

### Anular un código

Añade su número (sale al crearlo) en una línea de `licencias/anuladas.md`. La app lo aplica cuando tiene conexión.

### Cómo funciona

El código va firmado con una clave que se calcula, dentro de GitHub Actions, a partir de la clave de firma de la app. La app solo lleva la parte pública y comprueba el código sin conexión. **Si se pierde o se cambia la clave de firma, los códigos antiguos dejan de valer.** Si se restablece el móvil de fábrica, su código cambia y hay que crear otra licencia.

## Avisos de racha y widget

- Si alguien tiene racha y aún no ha practicado, el móvil avisa a la hora que elija en **Racha** (19:00 de serie). Los adultos reciben otro aviso dos horas después; los niños, solo uno.
- No avisa si no hay racha, si ya se ha practicado, si se ha acabado su horario o si la app está cerrada por licencia.
- Todo se calcula en el propio móvil. No se envía nada a ningún servidor.
- Lola se dibuja en `index.html` (`lolaSVG`). Las imágenes del widget (`android/res/drawable-nodpi/lola_*.png`) salen de ese mismo dibujo.

## Vídeos de Lola

Son 20 escenas animadas dibujadas en `index.html` (`VIDS`), sin archivos de vídeo. `vidWhy` decide cuándo salen: siempre al terminar un nivel, al superar una prueba de nivel o un simulacro; y, como mucho una vez al día, en rachas redondas, en la primera lección y cada 10 lecciones. No se repiten hasta haberlos visto todos.
