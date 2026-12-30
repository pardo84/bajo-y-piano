#!/usr/bin/env python3
"""Cuentas: pone en la app los datos del proyecto de Firebase y prepara las bibliotecas para entrar con Google.

  google.py datos              Lee FIREBASE_JSON (el contenido de google-services.json) y lo sella en la página.
                               Escribe «no» (sin cuentas), «correo» (solo correo y contraseña) o «google» (las dos cosas).
  google.py bibliotecas DIR    Baja las bibliotecas de bibliotecas.txt, comprueba su huella y las prepara en DIR.
  google.py huella SHA1        Comprueba que la firma de la app está dada de alta en el proyecto de Firebase.
  google.py comprueba          Pregunta a Firebase si el proyecto está listo: entrar con correo, con Google, la base de datos
                               y sus reglas. Si falta algo, lo dice y la versión no sale: con las cuentas puestas, sin eso
                               nadie podría entrar en la app.

Sin FIREBASE_JSON la app se compila como siempre: sin cuentas y sin nada de Google.
"""
import base64, hashlib, json, os, re, sys, time, urllib.error, urllib.request, zipfile

AQUI = os.path.dirname(os.path.abspath(__file__))
PAGINA = os.path.join(AQUI, '..', '..', 'index.html')
PAQUETE = 'app.bajoypiano'


def fin(t):
    sys.exit('Cuentas: ' + t)


def firebase():
    """Los datos del proyecto, o None si no hay. Lo que no cuadra se dice aquí, antes de compilar."""
    t = os.environ.get('FIREBASE_JSON', '').strip().lstrip('\ufeff')
    if not t:
        return None
    try:
        if not t.startswith('{'):
            t = base64.b64decode(t).decode('utf-8')
        d = json.loads(t)
    except Exception:
        fin('FIREBASE_JSON no es el contenido de google-services.json. Copia el archivo entero.')
    apps = [c for c in d.get('client', []) if c.get('client_info', {}).get('android_client_info', {}).get('package_name') == PAQUETE]
    if not apps:
        fin(f'en google-services.json no está la app {PAQUETE}. Añádela en Firebase con ese nombre de paquete.')
    c = apps[0]
    p = d.get('project_info', {}).get('project_id', '')
    k = next((x.get('current_key', '') for x in c.get('api_key', []) if x.get('current_key')), '')
    o = c.get('oauth_client', []) + c.get('services', {}).get('appinvite_service', {}).get('other_platform_oauth_client', [])
    w = next((x.get('client_id', '') for x in o if x.get('client_type') == 3), '')
    h = [x.get('android_info', {}).get('certificate_hash', '').lower() for x in o if x.get('client_type') == 1]
    for v, r, n in ((p, r'[a-z0-9-]+', 'project_id'), (k, r'[A-Za-z0-9_-]+', 'current_key'), (w or '0-a.apps.googleusercontent.com', r'[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com', 'client_id')):
        if not re.fullmatch(r, v):
            fin(f'en google-services.json falta «{n}» o no tiene la forma esperada.')
    return {'p': p, 'k': k, 'w': w, 'h': h}


def datos():
    f = firebase() or {'p': '', 'k': '', 'w': ''}
    t = open(PAGINA, encoding='utf-8').read()
    t, n = re.subn(r'<meta name="app-nube"[^>]*>', f'<meta name="app-nube" content="{f["p"]}" data-k="{f["k"]}" data-w="{f["w"]}">', t)
    if n != 1:
        fin('no encuentro la etiqueta app-nube en index.html.')
    open(PAGINA, 'w', encoding='utf-8').write(t)
    print('google' if f['w'] else 'correo' if f['p'] else 'no')


def huella(sha1):
    f = firebase()
    if f and f['w'] and sha1.replace(':', '').lower() not in f['h']:
        fin('la firma de esta app no está en google-services.json, y Google no dejaría entrar. En Firebase, '
            f'en Configuración del proyecto > Tus apps, añade la huella SHA-1 {sha1} y vuelve a descargar el archivo.')


def pregunta(url, cuerpo=None):
    q = urllib.request.Request(url, headers={'Content-Type': 'application/json'}, data=None if cuerpo is None else json.dumps(cuerpo).encode())
    for i in range(4):
        try:
            with urllib.request.urlopen(q, timeout=30) as r:
                return r.status, r.read().decode('utf-8', 'replace')
        except urllib.error.HTTPError as e:
            if e.code < 500 or i == 3:
                return e.code, e.read().decode('utf-8', 'replace')
        except OSError as e:
            if i == 3:
                fin(f'no se ha podido hablar con Firebase ({e}).')
        time.sleep(2 ** i)


def comprueba():
    f = firebase()
    if not f:
        return print('Sin FIREBASE_JSON: la app va sin cuentas.')
    # Con los simuladores de Firebase se prueba sin tocar el proyecto de verdad
    sa, sf = os.environ.get('FIREBASE_AUTH_EMULATOR_HOST'), os.environ.get('FIRESTORE_EMULATOR_HOST')
    auth = f'http://{sa}/identitytoolkit.googleapis.com' if sa else 'https://identitytoolkit.googleapis.com'
    base = (f'http://{sf}' if sf else 'https://firestore.googleapis.com') + f'/v1/projects/{f["p"]}/databases/(default)/documents'
    falta, raro = [], []

    def mira(que, r, malas, bien):
        s, t = r
        for patron, dice in malas:
            if re.search(patron, t):
                if dice not in falta:
                    falta.append(dice)
                return
        if not re.search(bien, f'{s} {t}'):
            raro.append(f'{que}: {s} {" ".join(t.split())[:300]}')

    clave = (r'API_KEY_|API key', 'la clave (current_key) no vale o tiene restricciones. En Google Cloud > APIs y servicios > Credenciales, déjala sin restricción de aplicaciones.')
    nada = (r'CONFIGURATION_NOT_FOUND', 'falta poner en marcha Authentication: en Firebase, Authentication > Comenzar.')
    mira('correo', pregunta(f'{auth}/v1/accounts:signInWithPassword?key={f["k"]}', {'email': 'nadie@lolala.invalid', 'password': 'comprobacion', 'returnSecureToken': True}),
         [clave, nada, (r'PASSWORD_LOGIN_DISABLED|OPERATION_NOT_ALLOWED', 'falta activar «Correo electrónico/contraseña» en Authentication > Método de acceso.')],
         r'INVALID_LOGIN_CREDENTIALS|EMAIL_NOT_FOUND|INVALID_PASSWORD')
    if falta and falta[0] == clave[1]:
        print(f'::error::Cuentas: {falta[0]}')
        sys.exit(1)
    if f['w']:
        mira('Google', pregunta(f'{auth}/v1/accounts:signInWithIdp?key={f["k"]}', {'postBody': 'id_token=comprobacion&providerId=google.com', 'requestUri': 'http://localhost', 'returnSecureToken': True}),
             [clave, nada, (r'OPERATION_NOT_ALLOWED', 'falta activar «Google» en Authentication > Método de acceso.')], r'INVALID_IDP_RESPONSE|INVALID_CREDENTIAL')
    n = re.search(r'match /reglas/(\d+) ', open(os.path.join(AQUI, '..', '..', 'firebase', 'firestore.rules'), encoding='utf-8').read())[1]
    sin = (r'has not been used|SERVICE_DISABLED|does not exist', 'falta crear la base de datos: en Firebase, Firestore Database > Crear base de datos.')
    mira('base de datos', pregunta(f'{base}/reglas/{n}?key={f["k"]}'),
         [clave, sin, (r'PERMISSION_DENIED', 'faltan las reglas: copia firebase/firestore.rules en Firestore Database > Reglas y pulsa Publicar.')], r'^(200|404) ')
    mira('reglas', pregunta(f'{base}/accesos/nadie?key={f["k"]}'), [clave, sin], r'^403 ')
    for x in raro:
        print(f'::warning::Cuentas: respuesta que no esperaba. {x}')
    if any(x.startswith('reglas: ') for x in raro):
        falta.append('las reglas dejan leer los datos a cualquiera. Copia firebase/firestore.rules en Firestore Database > Reglas y pulsa Publicar.')
    if falta:
        for x in falta:
            print(f'::error::Cuentas: {x}')
        sys.exit(1)
    print('Cuentas: el proyecto de Firebase está listo' + ('.' if f['w'] else ', pero sin Google: solo se entrará con correo y contraseña.'))


def baja(url):
    for i in range(5):
        try:
            return urllib.request.urlopen(url, timeout=60).read()
        except Exception as e:
            if i == 4:
                fin(f'no se ha podido bajar {url} ({e}).')
            time.sleep(2 ** (i + 1))


def bibliotecas(dir_):
    guarda = os.environ.get('GOOGLE_LIBS') or os.path.join(dir_, 'bajadas')
    jars, res = os.path.join(dir_, 'jars'), os.path.join(dir_, 'res')
    for x in (guarda, jars, res):
        os.makedirs(x, exist_ok=True)
    paquetes, reglas = [], []
    for l in open(os.path.join(AQUI, 'bibliotecas.txt'), encoding='utf-8'):
        if not l.strip() or l.startswith('#'):
            continue
        sha, url = l.split()
        n = url.split('/')[-1]
        f = os.path.join(guarda, n)
        b = open(f, 'rb').read() if os.path.exists(f) else b''
        if hashlib.sha256(b).hexdigest() != sha:
            b = baja(url)
            if hashlib.sha256(b).hexdigest() != sha:
                fin(f'{n} no es el archivo esperado: su huella no coincide.')
            open(f, 'wb').write(b)
        base = n.rsplit('.', 1)[0]
        if n.endswith('.jar'):
            open(os.path.join(jars, n), 'wb').write(b)
            continue
        with zipfile.ZipFile(f) as z:
            nombres = z.namelist()
            if 'classes.jar' in nombres:
                open(os.path.join(jars, base + '.jar'), 'wb').write(z.read('classes.jar'))
            for x in nombres:
                if re.fullmatch(r'libs/[^/]+\.jar', x):
                    open(os.path.join(jars, base + '-' + x[5:]), 'wb').write(z.read(x))
                if re.fullmatch(r'res/[A-Za-z0-9_+-]+/[A-Za-z0-9_.-]+', x):
                    d = os.path.join(res, base, x[4:])
                    os.makedirs(os.path.dirname(d), exist_ok=True)
                    open(d, 'wb').write(z.read(x))
            if 'proguard.txt' in nombres:
                reglas.append(f'# {n}\n' + z.read('proguard.txt').decode('utf-8'))
            if 'R.txt' in nombres and z.read('R.txt').strip():
                paquetes.append(re.search(r'package="([\w.]+)"', z.read('AndroidManifest.xml').decode('utf-8'))[1])
    open(os.path.join(dir_, 'reglas.pro'), 'w', encoding='utf-8').write('\n'.join(reglas) + '\n')
    open(os.path.join(dir_, 'paquetes.txt'), 'w').write(':'.join(sorted(set(paquetes))))
    m = open(os.path.join(AQUI, '..', 'AndroidManifest.xml'), encoding='utf-8').read()
    if m.count('    </application>') != 1:
        fin('no encuentro el final de <application> en AndroidManifest.xml.')
    m = m.replace('    </application>', open(os.path.join(AQUI, 'manifiesto.xml'), encoding='utf-8').read() + '    </application>')
    open(os.path.join(dir_, 'AndroidManifest.xml'), 'w', encoding='utf-8').write(m)


if __name__ == '__main__':
    a = sys.argv[1:]
    if a == ['datos']:
        datos()
    elif a == ['comprueba']:
        comprueba()
    elif len(a) == 2 and a[0] == 'bibliotecas':
        bibliotecas(a[1])
    elif len(a) == 2 and a[0] == 'huella':
        huella(a[1])
    else:
        sys.exit(__doc__)
