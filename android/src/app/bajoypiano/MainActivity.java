package app.bajoypiano;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.InputStream;
import java.util.Locale;
import android.speech.tts.TextToSpeech;

public class MainActivity extends Activity {
    // La app se sirve desde un origen https propio para que el navegador interno permita el micrófono.
    private static final String HOST = "appassets.androidplatform.net";
    private static final int REQ_MIC = 7;
    private WebView web;
    private PermissionRequest pendiente;
    private static final int REQ_FILE = 8;
    private ValueCallback<Uri[]> archivos;
    private Updater updater;
    // Voz de la profe: el texto a voz del propio móvil
    private TextToSpeech tts;
    private volatile boolean ttsOk;
    // Reconocimiento de voz (ejercicios de hablar en inglés)
    private android.speech.SpeechRecognizer sr;
    private String srBias = "", srParcial = "";
    private boolean srLargo, srSonido, srFin;
    private android.widget.FrameLayout marco;
    private int colorBarras = 0xFF3FD1C0;
    private boolean fondoListo = false;
    private android.animation.ValueAnimator tinte;
    private static final int REQ_VOZ = 77, REQ_AVISO = 78;
    private String srLang = "en-GB";

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#3FD1C0"));   // el mismo color que la entrada, para que no haya parpadeo
        // La página va dentro de un marco que deja sitio a las barras del móvil:
        // el navegador interno no hace caso del relleno puesto en él mismo.
        marco = new android.widget.FrameLayout(this);
        marco.setBackgroundColor(Color.parseColor("#3FD1C0"));
        marco.postDelayed(() -> pintarFondo("#1B1024"), 7000);   // por si la página no avisara
        marco.addView(web, new android.widget.FrameLayout.LayoutParams(-1, -1));
        setContentView(marco);

        // Respeta la barra de estado, la de navegación y la cámara (pantalla completa en Android 15)
        marco.setOnApplyWindowInsetsListener((v, ins) -> {
            int l, t, r, b;
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets i = ins.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.ime() | WindowInsets.Type.displayCutout());
                l = i.left; t = i.top; r = i.right; b = i.bottom;
            } else {
                l = ins.getSystemWindowInsetLeft(); t = ins.getSystemWindowInsetTop();
                r = ins.getSystemWindowInsetRight(); b = ins.getSystemWindowInsetBottom();
            }
            v.setPadding(l, t, r, b);
            return Build.VERSION.SDK_INT >= 30 ? WindowInsets.CONSUMED : ins.consumeSystemWindowInsets();
        });

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (!HOST.equals(u.getHost())) return null;
                String path = u.getPath();
                if (path == null || path.equals("/") || path.isEmpty()) path = "/index.html";
                try {
                    InputStream in = getAssets().open(path.substring(1));
                    String mime = path.endsWith(".html") ? "text/html" : path.endsWith(".js") ? "text/javascript"
                            : path.endsWith(".css") ? "text/css" : path.endsWith(".png") ? "image/png" : path.endsWith(".webp") ? "image/webp" : "application/octet-stream";
                    return new WebResourceResponse(mime, "utf-8", in);
                } catch (Exception e) {
                    return new WebResourceResponse("text/plain", "utf-8", 404, "No encontrado", null, null);
                }
            }

            // Si Android cierra el navegador interno por falta de memoria, la app se vuelve a abrir sola en lugar de cerrarse
            @Override
            public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail d) {
                if (web != view) return true;
                web = null; marco.removeView(view); view.destroy(); recreate();
                return true;
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                return !HOST.equals(req.getUrl().getHost());
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(PermissionRequest request) {
                runOnUiThread(() -> {
                    boolean audio = false;
                    for (String r : request.getResources())
                        if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r)) audio = true;
                    if (!audio) { request.deny(); return; }
                    if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                        request.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                    } else {
                        pendiente = request;
                        requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQ_MIC);
                    }
                });
            }

            // Selector de archivos: audio para «Elegir audio» y cualquier archivo para «Elegir partitura» y «Cargar copia»
            // (muchos móviles no reconocen el tipo de los .gp5 ni de los .json; la página comprueba el contenido)
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (archivos != null) archivos.onReceiveValue(null);
                archivos = cb;
                try {
                    Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                    i.addCategory(Intent.CATEGORY_OPENABLE);
                    String acepta = params != null && params.getAcceptTypes() != null ? String.join(",", params.getAcceptTypes()) : "";
                    boolean copia = acepta.contains("json"), partitura = acepta.contains(".gp");
                    i.setType(copia || partitura ? "*/*" : "audio/*");
                    startActivityForResult(Intent.createChooser(i, copia ? "Elige la copia" : partitura ? "Elige la partitura" : "Elige la canción"), REQ_FILE);
                } catch (Exception e) {
                    archivos = null;
                    return false;
                }
                return true;
            }
        });

        // Los botones laterales mandan siempre en el volumen de la app, no en el del timbre
        setVolumeControlStream(android.media.AudioManager.STREAM_MUSIC);
        // Puente para que la página pueda pedir la actualización
        updater = new Updater(this, web);
        tts = new TextToSpeech(this, st -> {
            if (st != TextToSpeech.SUCCESS) return;
            int r = tts.setLanguage(new Locale("es", "ES"));
            if (r < 0) r = tts.setLanguage(new Locale("es"));
            ttsOk = r >= 0;
            // Avisa a la página cuando termina cada frase, para que las voces no se pisen
            tts.setOnUtteranceProgressListener(new android.speech.tts.UtteranceProgressListener() {
                @Override public void onStart(String id) { }
                @Override public void onDone(String id) { finVoz(id); }
                @Override public void onError(String id) { finVoz(id); }
            });
        });
        web.addJavascriptInterface(new Object() {
            @JavascriptInterface public void update(String url) { runOnUiThread(() -> updater.start(url)); }
            @JavascriptInterface public void shareImage(String b64, String text) { compartir(b64, text); }
            // Copia de seguridad: abre el menú de Android para guardarla o enviarla
            @JavascriptInterface public void shareText(String name, String content) { compartirCopia(name, content); }
            @JavascriptInterface public boolean speak(String text) {
                if (!ttsOk) return false;
                tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "profe");
                return true;
            }
            // Como speakAs, pero con un número de frase: al acabar se llama a window.__ttsEnd(número)
            @JavascriptInterface public boolean speakId(String text, String lang, float pitch, float rate, String id) {
                return hablar(text, lang, pitch, rate, id);
            }
            // Habla en castellano o catalán, con tono y velocidad (voces divertidas para los peques)
            @JavascriptInterface public boolean speakAs(String text, String lang, float pitch, float rate) {
                return hablar(text, lang, pitch, rate, "profe");
            }
            @JavascriptInterface public boolean hasLang(String lang) {
                return ttsOk && tts.isLanguageAvailable(new Locale(lang, "ES")) >= 0;
            }
            // Widget de racha: datos de todos los usuarios, su personaje y anclarlo a la pantalla de inicio
            @JavascriptInterface public void widgetData(String json) {
                getSharedPreferences(RachaWidget.PREFS, 0).edit().putString("data", json).apply();
                RachaWidget.actualizarTodos(MainActivity.this);
                RachaAviso.limpiar(MainActivity.this); RachaAviso.programar(MainActivity.this);
            }
            // La entrada animada tiñe también las barras del móvil
            @JavascriptInterface public void barColor(String c) { runOnUiThread(() -> pintarFondo(c)); }
            // Tiempo desde el arranque (no cambia al tocar la hora del móvil) y número de arranque, para el control de tiempo
            @JavascriptInterface public String reloj() {
                return android.os.SystemClock.elapsedRealtime() + " " + android.provider.Settings.Global.getInt(getContentResolver(), android.provider.Settings.Global.BOOT_COUNT, 0);
            }
            // Volumen multimedia del móvil, de 0 a 100
            @JavascriptInterface public int mediaVol() {
                android.media.AudioManager am = getSystemService(android.media.AudioManager.class);
                return am == null ? 100 : Math.round(100f * am.getStreamVolume(android.media.AudioManager.STREAM_MUSIC) / Math.max(1, am.getStreamMaxVolume(android.media.AudioManager.STREAM_MUSIC)));
            }
            // Calibración: por dónde entra y sale el sonido (mic, wired, usb, bt) y volumen multimedia
            @JavascriptInterface public String audioDevs() {
                try {
                    android.media.AudioManager am = getSystemService(android.media.AudioManager.class);
                    String in = "mic", out = "spk";
                    if (am != null) {
                        for (android.media.AudioDeviceInfo d : am.getDevices(android.media.AudioManager.GET_DEVICES_OUTPUTS)) {
                            int t = d.getType();
                            if (t == android.media.AudioDeviceInfo.TYPE_WIRED_HEADPHONES || t == android.media.AudioDeviceInfo.TYPE_WIRED_HEADSET) out = "wired";
                            else if ((t == android.media.AudioDeviceInfo.TYPE_USB_HEADSET || t == android.media.AudioDeviceInfo.TYPE_USB_DEVICE) && !out.equals("wired")) out = "usb";
                            else if (t == android.media.AudioDeviceInfo.TYPE_BLUETOOTH_A2DP && out.equals("spk")) out = "bt";
                        }
                        for (android.media.AudioDeviceInfo d : am.getDevices(android.media.AudioManager.GET_DEVICES_INPUTS)) {
                            int t = d.getType();
                            if (t == android.media.AudioDeviceInfo.TYPE_WIRED_HEADSET) in = "wired";
                            else if ((t == android.media.AudioDeviceInfo.TYPE_USB_HEADSET || t == android.media.AudioDeviceInfo.TYPE_USB_DEVICE) && in.equals("mic")) in = "usb";
                        }
                    }
                    org.json.JSONObject o = new org.json.JSONObject();
                    o.put("in", in); o.put("out", out); o.put("vol", mediaVol());
                    return o.toString();
                } catch (Exception e) { return "{}"; }
            }
            // Sube un punto el volumen multimedia y enseña la barra de volumen del móvil
            @JavascriptInterface public void volUp() {
                android.media.AudioManager am = getSystemService(android.media.AudioManager.class);
                if (am != null) am.adjustStreamVolume(android.media.AudioManager.STREAM_MUSIC, android.media.AudioManager.ADJUST_RAISE, android.media.AudioManager.FLAG_SHOW_UI);
            }
            // La vista de la bola se toca en horizontal; al salir, el móvil vuelve a girar como quiera
            @JavascriptInterface public void orient(String o) { runOnUiThread(() -> setRequestedOrientation("land".equals(o) ? android.content.pm.ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE : android.content.pm.ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED)); }
            // ----- Avisos de racha -----
            @JavascriptInterface public String notifState() {
                android.app.NotificationManager nm = getSystemService(android.app.NotificationManager.class);
                android.app.NotificationChannel c = nm.getNotificationChannel(RachaAviso.CANAL);
                if (nm.areNotificationsEnabled()) return c != null && c.getImportance() == android.app.NotificationManager.IMPORTANCE_NONE ? "off" : "on";
                return Build.VERSION.SDK_INT >= 33 && getSharedPreferences("avisos", 0).getInt("pedido", 0) < 2 ? "ask" : "off";
            }
            @JavascriptInterface public void notifAsk() {
                runOnUiThread(() -> {
                    if ("ask".equals(notifState())) {
                        android.content.SharedPreferences sp = getSharedPreferences("avisos", 0); sp.edit().putInt("pedido", sp.getInt("pedido", 0) + 1).apply();
                        requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, REQ_AVISO);
                    } else startActivity(new Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, getPackageName()));
                });
            }
            @JavascriptInterface public void notifTest(String id) {
                org.json.JSONArray ps = RachaAviso.datos(MainActivity.this).optJSONArray("profiles"); if (ps == null) return;
                for (int i = 0; i < ps.length(); i++) { org.json.JSONObject p = ps.optJSONObject(i); if (p != null && p.optString("id").equals(id)) RachaAviso.mostrar(MainActivity.this, p, p.optInt("streak"), false); }
            }
            @JavascriptInterface public boolean pinWidget(String id) {
                android.appwidget.AppWidgetManager m = getSystemService(android.appwidget.AppWidgetManager.class);
                if (m == null || !m.isRequestPinAppWidgetSupported()) return false;
                getSharedPreferences(RachaWidget.PREFS, 0).edit().putString("pin_pending", id).putLong("pin_t", System.currentTimeMillis()).apply();
                return m.requestPinAppWidget(new android.content.ComponentName(MainActivity.this, RachaWidget.class), null, null);
            }
            // Escucha una frase y devuelve a la página lo que ha entendido: window.__sr({ok, alts|err})
            @JavascriptInterface public String listenEn(String lang) {
                return listenFor(lang, "", true, 0);
            }
            // bias: palabra esperada (ayuda con palabras sueltas); largo: espera más en las pausas
            // modo: 0 servicio de voz del móvil, 1 el de Google, 2 la ventana de voz de Google
            @JavascriptInterface public String listenFor(String lang, String bias, boolean largo, int modo) {
                if (modo < 2) {
                    if (!android.speech.SpeechRecognizer.isRecognitionAvailable(MainActivity.this)) return "none";
                    if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                        runOnUiThread(() -> requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQ_MIC));
                        return "noperm";
                    }
                }
                srLang = lang == null || lang.isEmpty() ? "en-GB" : lang;
                srBias = bias == null ? "" : bias; srLargo = largo;
                runOnUiThread(() -> { if (modo == 2) escucharVentana(); else escuchar(modo == 1); });
                return "ok";
            }
            // ----- Licencia -----
            @JavascriptInterface public String licState() { return licEstado("").toString(); }
            @JavascriptInterface public String licAdd(String texto) { return licNueva(texto); }
            @JavascriptInterface public void licRevoked(String numeros) { licPrefs().edit().putString("anuladas", numeros == null ? "" : numeros).apply(); }
            @JavascriptInterface public String clipText() {
                try {
                    android.content.ClipboardManager c = (android.content.ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
                    android.content.ClipData d = c == null ? null : c.getPrimaryClip();
                    CharSequence t = d == null || d.getItemCount() == 0 ? null : d.getItemAt(0).coerceToText(MainActivity.this);
                    return t == null ? "" : t.toString();
                } catch (Exception e) { return ""; }
            }
            @JavascriptInterface public void copyText(String t) {
                runOnUiThread(() -> { android.content.ClipboardManager c = (android.content.ClipboardManager) getSystemService(CLIPBOARD_SERVICE); if (c != null) c.setPrimaryClip(android.content.ClipData.newPlainText("Lolalá", t)); });
            }
            @JavascriptInterface public void shareMsg(String t) {
                Intent it = new Intent(Intent.ACTION_SEND); it.setType("text/plain"); it.putExtra(Intent.EXTRA_TEXT, t);
                runOnUiThread(() -> startActivity(Intent.createChooser(it, null)));
            }
            // ----- Cuentas -----
            // Entrar con Google: la clase solo está si la app se ha compilado con las cuentas (android/google)
            @JavascriptInterface public boolean googleOk() {
                try { return (Boolean) Class.forName("app.bajoypiano.Google").getMethod("hay", android.content.Context.class).invoke(null, MainActivity.this); } catch (Throwable e) { return false; }
            }
            // Contesta con window.__google(llave, null) o window.__google(null, motivo)
            @JavascriptInterface public void googleIn(String cliente) {
                java.util.function.BiConsumer<String, String> fin = (llave, motivo) -> runOnUiThread(() -> {
                    if (web != null) web.evaluateJavascript("window.__google && window.__google(" + (llave == null ? "null" : org.json.JSONObject.quote(llave)) + "," + (motivo == null ? "null" : org.json.JSONObject.quote(motivo)) + ")", null);
                });
                runOnUiThread(() -> {
                    try { Class.forName("app.bajoypiano.Google").getMethod("entrar", Activity.class, String.class, java.util.function.BiConsumer.class).invoke(null, MainActivity.this, cliente, fin); }
                    catch (Throwable e) { fin.accept(null, String.valueOf(e.getCause() == null ? e : e.getCause())); }
                });
            }
            // El nombre que tiene puesto el móvil, para reconocerlo en la lista de dispositivos de la cuenta
            @JavascriptInterface public String devName() {
                String n = null;
                try { n = android.provider.Settings.Global.getString(getContentResolver(), android.provider.Settings.Global.DEVICE_NAME); } catch (Exception e) { }
                if (n == null || n.trim().isEmpty()) n = Build.MODEL.toLowerCase(Locale.ROOT).startsWith(Build.MANUFACTURER.toLowerCase(Locale.ROOT)) ? Build.MODEL : Build.MANUFACTURER + " " + Build.MODEL;
                return n.trim();
            }
            @JavascriptInterface public void stopListen() { runOnUiThread(() -> { if (sr != null) sr.cancel(); }); }
            // Pantalla encendida mientras se toca una canción
            @JavascriptInterface public void keepOn(boolean on) {
                runOnUiThread(() -> { if (on) getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); });
            }
            @JavascriptInterface public void stopSpeak() { if (tts != null) tts.stop(); }
            // Vibración al conseguir premios: "espera,vibra,espera,vibra..." en milisegundos
            @JavascriptInterface public void vibrate(String pattern) {
                try {
                    String[] p = pattern.split(",");
                    long[] ms = new long[p.length];
                    for (int i = 0; i < p.length; i++) ms[i] = Math.min(1000, Math.max(0, Long.parseLong(p[i].trim())));
                    android.os.Vibrator v = (android.os.Vibrator) getSystemService(VIBRATOR_SERVICE);
                    if (v != null && v.hasVibrator()) v.vibrate(android.os.VibrationEffect.createWaveform(ms, -1));
                } catch (Exception e) { }
            }
        }, "AndroidApp");

        if (saved == null || web.restoreState(saved) == null) web.loadUrl("https://" + HOST + "/index.html" + perfilQuery(getIntent()));
        if (getIntent() != null) getIntent().removeExtra("perfil");   // ya se ha usado: si la pantalla se rehace, no vuelve a cambiar de usuario
    }

    private boolean hablar(String text, String lang, float pitch, float rate, String id) {
        if (!ttsOk) return false;
        Locale loc = "ca".equals(lang) ? new Locale("ca", "ES") : "en".equals(lang) ? Locale.UK : new Locale("es", "ES");
        if (tts.isLanguageAvailable(loc) < 0 && "en".equals(lang)) loc = Locale.US;
        if (tts.isLanguageAvailable(loc) < 0) loc = new Locale("es", "ES");
        tts.setLanguage(loc);
        tts.setPitch(Math.max(.3f, Math.min(2.2f, pitch)));
        tts.setSpeechRate(Math.max(.5f, Math.min(1.8f, rate)));
        return tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, id) == TextToSpeech.SUCCESS;
    }

    private void finVoz(String id) {
        runOnUiThread(() -> { if (web != null) web.evaluateJavascript("window.__ttsEnd && window.__ttsEnd(" + org.json.JSONObject.quote(id) + ")", null); });
    }

    // Al tocar el widget se abre la app con el usuario de ese widget
    private static String perfilQuery(Intent it) {
        String p = it == null || (it.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0 ? null : it.getStringExtra("perfil");
        return p == null || p.isEmpty() ? "" : "?perfil=" + Uri.encode(p);
    }

    @Override
    protected void onNewIntent(Intent it) {
        super.onNewIntent(it);
        String p = it.getStringExtra("perfil");
        if (p != null && !p.isEmpty() && web != null)
            web.evaluateJavascript("window.__perfil && window.__perfil(" + org.json.JSONObject.quote(p) + ")", null);
    }

    private void srEnviar(String json) {
        if (web != null) web.evaluateJavascript("window.__sr && window.__sr(" + org.json.JSONObject.quote(json) + ")", null);
    }

    // ===== Licencia: se comprueba en el móvil, sin conexión =====
    private android.content.SharedPreferences licPrefs() { return getSharedPreferences("licencia", 0); }

    @android.annotation.SuppressLint("HardwareIds")
    private String licMovil() {
        try { return Licencia.idMovil(android.provider.Settings.Secure.getString(getContentResolver(), android.provider.Settings.Secure.ANDROID_ID)); }
        catch (Exception e) { return ""; }
    }

    // Atrasar el reloj no alarga la licencia: se recuerda la última hora vista, que se corrige con la de Internet
    private long licAhora() {
        android.content.SharedPreferences p = licPrefs(); long t = System.currentTimeMillis(), v = p.getLong("visto", 0), a = Math.max(t, v);
        if (a - v > 60000) p.edit().putLong("visto", a).apply();
        return a;
    }

    private long licMirado = -1;
    private void licReloj() {
        long ya = android.os.SystemClock.elapsedRealtime(); if (licMirado >= 0 && ya - licMirado < 3600000L) return; licMirado = ya;
        new Thread(() -> {
            try {
                java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL("https://github.com/robots.txt").openConnection();
                c.setRequestMethod("HEAD"); c.setConnectTimeout(8000); c.setReadTimeout(8000); long t = c.getDate(); c.disconnect();
                if (t > 1767225600000L) { licPrefs().edit().putLong("visto", t).apply(); runOnUiThread(() -> { if (web != null) web.evaluateJavascript("window.__lic && window.__lic()", null); }); }
            } catch (Exception e) { }
        }).start();
    }

    private java.util.List<Licencia> licTodas(String clave, String id) {
        java.util.List<Licencia> l = new java.util.ArrayList<>(); java.util.Set<String> vistos = new java.util.HashSet<>(); String no = licPrefs().getString("anuladas", "");
        for (String c : licPrefs().getString("codigos", "").split("\n")) { Licencia x = c.isEmpty() ? null : Licencia.leer(c, clave); if (x != null && x.esDe(id) && !no.contains(x.numero) && vistos.add(x.numero)) l.add(x); }
        return l;
    }

    private org.json.JSONObject licEstado(String r) {
        org.json.JSONObject o = new org.json.JSONObject();
        try {
            String clave = getString(R.string.lic_key), id = licMovil(); if (!r.isEmpty()) o.put("r", r);
            if (clave.isEmpty()) return o.put("off", true);
            java.util.List<Licencia> l = licTodas(clave, id); int fin = Licencia.hasta(l);
            java.util.Calendar c = java.util.Calendar.getInstance(); c.setTimeInMillis(licAhora());
            java.util.Calendar u = java.util.Calendar.getInstance(java.util.TimeZone.getTimeZone("UTC")); u.clear(); u.set(c.get(java.util.Calendar.YEAR), c.get(java.util.Calendar.MONTH), c.get(java.util.Calendar.DAY_OF_MONTH));
            int hoy = (int) (u.getTimeInMillis() / 86400000L - Licencia.DIA0);
            // La prueba empieza la primera vez que se abre una versión con licencias en este móvil
            int ini = (int) licPrefs().getLong("prueba", -1);
            if (hoy >= Licencia.MINIMO && (ini < 0 || ini > hoy)) { ini = hoy; licPrefs().edit().putLong("prueba", ini).apply(); }
            boolean tuvo = false; for (String k : licPrefs().getString("codigos", "").split("\n")) { Licencia x = k.isEmpty() ? null : Licencia.leer(k, clave); if (x != null && x.esDe(id)) tuvo = true; }
            o.put("id", id).put("free", Licencia.prueba(ini, hoy)).put("had", tuvo).put("left", fin < 0 ? 0 : Math.max(0, fin - hoy)).put("until", fin < 0 ? 0 : (fin + Licencia.DIA0) * 86400000L);
        } catch (Exception e) { }
        return o;
    }

    private String licNueva(String texto) {
        String clave = getString(R.string.lic_key), id = licMovil(), c = Licencia.buscar(texto); android.content.SharedPreferences p = licPrefs();
        Licencia x = c == null ? null : Licencia.leer(c, clave);
        if (x == null) return licEstado("mal").toString();
        if (!x.esDe(id)) return licEstado("otro").toString();
        if (p.getString("anuladas", "").contains(x.numero)) return licEstado("anulada").toString();
        String ya = p.getString("codigos", "");
        // El mismo código puede llegar escrito de otra forma: manda el número de la licencia
        for (String k : ya.split("\n")) { Licencia y = k.isEmpty() ? null : Licencia.leer(k, clave); if (y != null && y.numero.equals(x.numero)) return licEstado("repe").toString(); }
        p.edit().putString("codigos", ya.isEmpty() ? c : ya + "\n" + c).commit();
        org.json.JSONObject o = licEstado("ok"); if (o.optInt("left") <= 0) o = licEstado("vieja"); return o.toString();
    }

    @SuppressWarnings("deprecation")
    private void pintarFondo(String c) {
        try {
            int k = Color.parseColor(c), de = colorBarras; if (k == de || marco == null) return;
            colorBarras = k;
            // El fondo del navegador se cambia una sola vez, tapado por la entrada: hacerlo al cerrarla daba un destello
            if (!fondoListo) { fondoListo = true; web.setBackgroundColor(Color.parseColor("#1B1024")); }
            // Las barras cambian poco a poco, no de golpe
            if (tinte != null) tinte.cancel();
            tinte = android.animation.ValueAnimator.ofArgb(de, k); tinte.setDuration(420);
            tinte.addUpdateListener(a -> { int x = (Integer) a.getAnimatedValue(); marco.setBackgroundColor(x); if (Build.VERSION.SDK_INT < 35) { getWindow().setStatusBarColor(x); getWindow().setNavigationBarColor(x); } });
            tinte.start();
        } catch (Exception e) { }
    }

    private Intent pedirVoz() {
        Intent i = new Intent(android.speech.RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE_MODEL, android.speech.RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE, srLang);
        i.putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, srLang);
        i.putExtra(android.speech.RecognizerIntent.EXTRA_MAX_RESULTS, 5);
        if (android.os.Build.VERSION.SDK_INT >= 33 && !srBias.isEmpty())
            i.putStringArrayListExtra(android.speech.RecognizerIntent.EXTRA_BIASING_STRINGS, new java.util.ArrayList<>(java.util.Collections.singletonList(srBias)));
        return i;
    }

    private void srResultado(java.util.List<String> l) {
        org.json.JSONArray a = new org.json.JSONArray();
        if (l != null) for (String x : l) a.put(x);
        srEnviar("{\"ok\":true,\"alts\":" + a.toString() + "}");
    }

    private static String primero(Bundle b) {
        java.util.ArrayList<String> l = b == null ? null : b.getStringArrayList(android.speech.SpeechRecognizer.RESULTS_RECOGNITION);
        return l == null || l.isEmpty() || l.get(0) == null ? "" : l.get(0).trim();
    }

    private void escuchar(boolean google) {
        // Uno nuevo cada vez: reutilizarlo deja algunos móviles «ocupados»
        if (sr != null) { try { sr.destroy(); } catch (Exception e) { } sr = null; }
        srParcial = ""; srSonido = false; srFin = false;
        android.content.ComponentName g = null;
        if (google) for (android.content.pm.ResolveInfo r : getPackageManager().queryIntentServices(new Intent("android.speech.RecognitionService"), 0))
            if (r.serviceInfo != null && r.serviceInfo.packageName.startsWith("com.google.android")) { g = new android.content.ComponentName(r.serviceInfo.packageName, r.serviceInfo.name); break; }
        try {
            final android.speech.SpeechRecognizer yo = g == null ? android.speech.SpeechRecognizer.createSpeechRecognizer(this) : android.speech.SpeechRecognizer.createSpeechRecognizer(this, g);
            sr = yo;
            yo.setRecognitionListener(new android.speech.RecognitionListener() {
                @Override public void onResults(Bundle b) {
                    if (srFin || sr != yo) return; srFin = true;
                    java.util.ArrayList<String> l = b.getStringArrayList(android.speech.SpeechRecognizer.RESULTS_RECOGNITION);
                    if (primero(b).isEmpty() && !srParcial.isEmpty()) l = new java.util.ArrayList<>(java.util.Collections.singletonList(srParcial));
                    srResultado(l);
                }
                @Override public void onError(int e) {
                    if (srFin || sr != yo) return; srFin = true;
                    // A veces acaba en error aunque ya había entendido algo
                    if (!srParcial.isEmpty()) { srResultado(java.util.Collections.singletonList(srParcial)); return; }
                    srEnviar("{\"ok\":false,\"err\":" + e + ",\"snd\":" + srSonido + "}");
                }
                @Override public void onReadyForSpeech(Bundle b) { if (sr == yo) srEnviar("{\"ready\":true}"); }
                @Override public void onBeginningOfSpeech() { srSonido = true; }
                @Override public void onRmsChanged(float v) { if (v > 6f) srSonido = true; }
                @Override public void onBufferReceived(byte[] b) { }
                @Override public void onEndOfSpeech() { }
                @Override public void onPartialResults(Bundle b) { String t = primero(b); if (!t.isEmpty()) srParcial = t; }
                @Override public void onEvent(int t, Bundle b) { }
            });
            Intent i = pedirVoz();
            i.putExtra(android.speech.RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
            i.putExtra(android.speech.RecognizerIntent.EXTRA_CALLING_PACKAGE, getPackageName());
            // Quien está aprendiendo a leer hace pausas en las frases: se le espera un poco más antes de cortar
            if (srLargo) {
                i.putExtra(android.speech.RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 2500L);
                i.putExtra(android.speech.RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 2500L);
            }
            yo.startListening(i);
        } catch (Exception e) { srEnviar("{\"ok\":false,\"err\":5}"); }
    }

    // Último recurso: la ventana de voz del sistema
    private void escucharVentana() {
        try { startActivityForResult(pedirVoz(), REQ_VOZ); srEnviar("{\"ready\":true}"); }
        catch (Exception e) { srEnviar("{\"ok\":false,\"err\":\"none\"}"); }
    }

    @Override
    protected void onDestroy() {
        if (updater != null) updater.cerrar();
        if (tts != null) tts.shutdown();
        if (sr != null) sr.destroy();
        super.onDestroy();
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        if (code == REQ_AVISO) { web.evaluateJavascript("window.__notif && window.__notif(" + (res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED) + ")", null); return; }
        if (code == REQ_MIC && pendiente == null) { web.evaluateJavascript("window.__micPerm && window.__micPerm(" + (res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED) + ")", null); return; }
        if (code != REQ_MIC || pendiente == null) return;
        if (res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED)
            pendiente.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
        else pendiente.deny();
        pendiente = null;
    }

    @Override
    @SuppressWarnings("deprecation")
    protected void onActivityResult(int code, int result, Intent data) {
        if (code == REQ_VOZ) {
            java.util.ArrayList<String> l = result == RESULT_OK && data != null ? data.getStringArrayListExtra(android.speech.RecognizerIntent.EXTRA_RESULTS) : null;
            if (l == null) srEnviar("{\"ok\":false,\"err\":\"cancel\"}"); else srResultado(l);
            return;
        }
        super.onActivityResult(code, result, data);
        if (code != REQ_FILE || archivos == null) return;
        archivos.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
        archivos = null;
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        if (web != null) web.saveState(out);
    }

    // El botón «atrás» del móvil usa el botón Volver de la app; en el inicio, cierra.
    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (web == null) return;
        web.evaluateJavascript(
            "(function(){var b=document.getElementById('backBtn');if(b&&!b.hidden){b.click();return 1}return 0})()",
            r -> { if (!"1".equals(r)) finish(); });
    }

    // Guarda la copia de seguridad en un archivo temporal y abre el menú de compartir
    private void compartirCopia(String nombre, String contenido) {
        try {
            java.io.File d = ShareProvider.dir(this);
            java.io.File[] viejos = d.listFiles();
            if (viejos != null) for (java.io.File v : viejos) v.delete();
            String name = nombre.replaceAll("[^A-Za-z0-9._-]", "");
            if (!name.endsWith(".json")) name += ".json";
            try (java.io.FileOutputStream out = new java.io.FileOutputStream(new java.io.File(d, name))) { out.write(contenido.getBytes("UTF-8")); }
            Uri uri = Uri.parse("content://" + ShareProvider.AUTH + "/" + name);
            Intent it = new Intent(Intent.ACTION_SEND);
            it.setType("application/json");
            it.putExtra(Intent.EXTRA_STREAM, uri);
            it.setClipData(android.content.ClipData.newRawUri("", uri));
            it.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            runOnUiThread(() -> startActivity(Intent.createChooser(it, "Guardar la copia")));
        } catch (Exception e) {
            runOnUiThread(() -> android.widget.Toast.makeText(this, "No se ha podido preparar la copia", android.widget.Toast.LENGTH_SHORT).show());
        }
    }

    // Guarda la imagen (racha o diploma) y abre el menú de compartir de Android
    private void compartir(String b64, String text) {
        try {
            byte[] png = android.util.Base64.decode(b64, android.util.Base64.DEFAULT);
            java.io.File d = ShareProvider.dir(this);
            java.io.File[] viejos = d.listFiles();
            if (viejos != null) for (java.io.File v : viejos) v.delete();
            String name = "lolala-" + System.currentTimeMillis() + ".png";
            try (java.io.FileOutputStream out = new java.io.FileOutputStream(new java.io.File(d, name))) { out.write(png); }
            Uri uri = Uri.parse("content://" + ShareProvider.AUTH + "/" + name);
            Intent it = new Intent(Intent.ACTION_SEND);
            it.setType("image/png");
            it.putExtra(Intent.EXTRA_STREAM, uri);
            if (text != null && !text.isEmpty()) it.putExtra(Intent.EXTRA_TEXT, text);
            it.setClipData(android.content.ClipData.newRawUri("", uri));
            it.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            runOnUiThread(() -> startActivity(Intent.createChooser(it, "Compartir")));
        } catch (Exception e) {
            runOnUiThread(() -> android.widget.Toast.makeText(this, "No se ha podido compartir la imagen", android.widget.Toast.LENGTH_SHORT).show());
        }
    }

    @Override
    protected void onPause() {
        super.onPause();
        // Al bloquear el móvil o salir de la app, nada debe seguir sonando
        if (web != null) web.evaluateJavascript("window.__appHide && __appHide()", null);
        if (tts != null) tts.stop();
        if (web != null) web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume(); licReloj();
        if (web != null) { web.onResume(); web.evaluateJavascript("window.__appShow && __appShow()", null); }
        if (updater != null) updater.onResume();
    }
}
