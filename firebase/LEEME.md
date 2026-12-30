# Poner en marcha las cuentas

Las cuentas usan **Firebase**, el servicio de Google para guardar datos y para entrar con correo o con Google. Hay que crear el proyecto **una sola vez**. Son unos 20 minutos, mejor en un ordenador. Con el plan gratuito basta para 50 familias y no pide tarjeta.

Hasta que no se da el último paso, la app sigue como siempre: sin cuentas. Después, hay que [entrar con una cuenta](#cuenta-opcional-u-obligatoria) para usarla.

Los menús de Firebase cambian de sitio de vez en cuando. Si no encuentras uno, usa estos enlaces o el buscador de la consola:

- [Método de acceso](https://console.firebase.google.com/project/_/authentication/providers)
- [Firestore](https://console.firebase.google.com/project/_/firestore)
- [Configuración del proyecto](https://console.firebase.google.com/project/_/settings/general)

## 1. Crear el proyecto

1. Entra en <https://console.firebase.google.com> con tu cuenta de Google y pulsa **Crear un proyecto**.
2. Nombre: `Lolala`.
3. Google Analytics: **desactívalo**. No hace falta, y así no se recoge nada de quien usa la app.
4. Al acabar, abre **Configuración (la rueda) > General** y cambia **Nombre público** por `Lolalá`. Es el nombre que saldrá en los correos.

## 2. Las dos formas de entrar

En el menú, **Seguridad > Authentication > Comenzar**. Luego, en la pestaña **Método de acceso**:

1. **Correo electrónico/contraseña**: activa solo el primer interruptor y guarda.
2. **Google**: actívalo, elige tu correo como correo de asistencia y guarda.

En la pestaña **Plantillas**, cambia el **idioma de la plantilla** a español. Los correos salen en el idioma de cada persona, y en español si el suyo no está.

## 3. La base de datos

1. En el menú, **Bases de datos y almacenamiento > Firestore > Crear base de datos**. Si pregunta la edición, **Standard**.
2. Si pregunta el ID, déjalo como está: `(default)`.
3. Ubicación: `europe-southwest1 (Madrid)`. Después no se puede cambiar.
4. Elige **modo de producción** y crea la base de datos.
5. Pestaña **Reglas**: borra lo que haya, pega entero el archivo [firestore.rules](firestore.rules) y pulsa **Publicar**.
6. Pestaña **Datos > Iniciar colección**. ID de la colección: `admins`. ID del documento: **tu correo, en minúsculas**. Añade un campo `ok`, de tipo `boolean`, con el valor `true`, y guarda. Con esto tú serás quien administra.

## 4. Dar de alta la app

1. **Configuración (la rueda) > General > Tus apps**, icono de **Android**.
2. Nombre del paquete: `app.bajoypiano`
3. Certificado de firma SHA-1: `11:9E:F4:E2:FE:95:95:E0:E5:66:EF:84:90:3C:08:2C:74:8C:05:C5`
4. Pulsa **Registrar app** y **Descargar google-services.json**. Lo que viene después (Gradle, SDK) no hace falta: ve pulsando **Siguiente**.

Descárgalo **después** del paso 2. Si lo tenías de antes, bájalo otra vez: tiene que llevar los datos de Google.

## 5. Dárselo a la app

1. En GitHub, en este repositorio: **Settings > Secrets and variables > Actions > New repository secret**.
2. Nombre: `FIREBASE_JSON`. Valor: abre `google-services.json` con un editor de texto, copia **todo** y pégalo.

La siguiente versión ya sale con cuentas. Antes de compilar, GitHub pregunta a Firebase si todo está listo. Si falta algo, la versión no sale y dice qué falta.

No subas `google-services.json` al repositorio, que es público.

## Cuenta opcional u obligatoria

Lo dice una etiqueta al principio de `index.html`:

```html
<meta name="app-cuenta" content="obligatoria">
```

- **`opcional`**: quien no tiene cuenta sigue igual que siempre. Se entra desde **Usuarios > Tu cuenta**, o en la bienvenida si la app está recién instalada. Los usuarios que ya había en el móvil pasan a la cuenta con todo su progreso.
- **`obligatoria`**, como está ahora: la app se abre en «Iniciar sesión» y no se puede usar sin cuenta. Los usuarios de cada móvil siguen ahí y pasan a la cuenta al entrar.

Los días de licencia se dan en **Usuarios > Tu cuenta > Administración**.

## Probar algo antes de que llegue a todos

La rama `prueba` saca una **versión de prueba**: los móviles no la ofrecen y se instala a mano desde *Releases*. Cuando todo va bien, los cambios pasan a `main` y la versión llega a todos.

## Quién puede entrar

- Entra cualquiera que se registre, con 30 días de prueba y solo el nivel 1 de cada curso. Los días de licencia los da quien administra, en **Administración**. Allí también se puede quitar el acceso a una cuenta.
- Si en Firebase siguen puestas las reglas antiguas, quien se registra ve un botón para pedir entrar, y la petición llega a **Administración**.
- Cada cuenta puede usarse en 5 dispositivos y funciona hasta 7 días seguidos sin conexión.
- La cuenta la crea siempre una persona adulta. En España, los datos de menores de 14 años necesitan el permiso de su familia.
- Si la usan otras familias, quien administra responde de sus datos. Conviene que alguien que entienda de protección de datos revise lo que se explica en la pantalla «Antes de empezar».

## Qué se guarda y quién lo ve

- Se guarda el correo, el nombre de quien crea la cuenta, los perfiles, su progreso y configuración, la licencia y el nombre de los dispositivos. Si entra con Google, Google guarda también el nombre y la foto de esa cuenta.
- El progreso está en la ubicación que elegiste en el paso 3. El correo y la contraseña los guarda Firebase Authentication, que no deja elegir dónde.
- Las fotos, la voz y las canciones con audio propio no salen del dispositivo.
- Quien administra ve los correos, los nombres y los días de licencia. El progreso de cada persona solo lo ve su cuenta.
- Las contraseñas las guarda Google, cifradas. Ni la app ni quien administra pueden verlas.

## Límites del plan gratuito

| | Al día |
|---|---|
| Lecturas | 50 000 |
| Cambios guardados | 20 000 |
| Correos para confirmar la dirección | 1 000 |

Con 50 familias se usa una parte pequeña. Si un día se agotara, la app seguiría funcionando con lo que hay en cada dispositivo y se pondría al día después.

## Si cambian las reglas

`firestore.rules` se pega a mano en la consola. Si la app necesita las nuevas para funcionar, sube el número de `match /reglas/1`: GitHub no dejará salir ninguna versión hasta que las nuevas estén puestas.

## Pruebas

Con los simuladores oficiales de Firebase, sin tocar el proyecto de verdad (hacen falta Java y Node, y Playwright con Chromium):

```bash
cd firebase
npx firebase-tools@14 emulators:exec --only auth,firestore --project demo-lolala "bash ../tests/cuentas/todo.sh"
```

GitHub las pasa solo cuando cambia algo de las cuentas (**Actions > Probar las cuentas**).
