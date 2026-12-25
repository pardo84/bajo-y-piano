package app.bajoypiano;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.webkit.WebView;
import org.json.JSONObject;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/** Descarga la APK de la última versión publicada en GitHub y abre el instalador de Android. */
class Updater {
    // Con un final al azar: hasta Android 12 otra app podría mandar este aviso si supiera el nombre
    private static final String ACTION = "app.bajoypiano.INSTALL_STATUS." + java.util.UUID.randomUUID();
    private final Activity act;
    private final WebView web;
    private final String repo;
    private String pendingUrl;
    private BroadcastReceiver receptor;

    Updater(Activity act, WebView web) {
        this.act = act; this.web = web;
        this.repo = act.getString(R.string.app_repo);
    }

    /** Solo se aceptan descargas de las versiones del repositorio de la app. */
    private boolean allowed(String url) {
        if (repo.isEmpty()) return false;
        Uri u = Uri.parse(url);
        return "https".equals(u.getScheme()) && "github.com".equals(u.getHost())
                && u.getPath() != null && u.getPath().startsWith("/" + repo + "/releases/download/")
                && u.getPath().endsWith(".apk");
    }

    void start(String url) {
        if (!allowed(url)) { report(-1, "Esta descarga no viene del repositorio de la app.", true); return; }
        if (!act.getPackageManager().canRequestPackageInstalls()) {
            pendingUrl = url;
            report(-1, "Permite «Instalar aplicaciones desconocidas» para Lolalá y vuelve a la app.", false);
            try { act.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + act.getPackageName()))); }
            catch (Exception e) { pendingUrl = null; report(-1, "Este móvil no deja dar ese permiso desde aquí. Puedes descargarla de GitHub.", true); }
            return;
        }
        new Thread(() -> download(url)).start();
    }

    /** Al volver de los ajustes, sigue con la actualización si ya hay permiso. */
    void onResume() {
        if (pendingUrl == null) return;
        String u = pendingUrl; pendingUrl = null;
        if (act.getPackageManager().canRequestPackageInstalls()) new Thread(() -> download(u)).start();
        else report(-1, "Sin ese permiso no se puede actualizar desde la app. Puedes descargarla de GitHub.", true);
    }

    private void download(String url) {
        HttpURLConnection c = null; PackageInstaller pi = act.getPackageManager().getPackageInstaller(); int id = -1;
        try {
            registerReceiver();
            c = (HttpURLConnection) new URL(url).openConnection();
            c.setInstanceFollowRedirects(true);
            c.setConnectTimeout(15000); c.setReadTimeout(30000);
            if (c.getResponseCode() != 200) throw new Exception("GitHub respondió " + c.getResponseCode());
            long len = c.getContentLengthLong();
            PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
            p.setAppPackageName(act.getPackageName());
            if (Build.VERSION.SDK_INT >= 31) p.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
            id = pi.createSession(p);
            try (PackageInstaller.Session s = pi.openSession(id)) {
                try (InputStream in = c.getInputStream(); OutputStream out = s.openWrite("base.apk", 0, len > 0 ? len : -1)) {
                    byte[] buf = new byte[65536]; long got = 0; int n, lastPct = -1;
                    while ((n = in.read(buf)) > 0) {
                        out.write(buf, 0, n); got += n;
                        int pct = len > 0 ? (int) (got * 100 / len) : -1;
                        if (pct != lastPct) { lastPct = pct; report(pct, "Descargando… " + (pct >= 0 ? pct + " %" : ""), false); }
                    }
                    s.fsync(out);
                }
                Intent i = new Intent(ACTION).setPackage(act.getPackageName());
                int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
                PendingIntent pend = PendingIntent.getBroadcast(act, id, i, flags);
                report(100, "Instalando… Confirma en la ventana de Android. La app se cerrará: vuelve a abrirla y ya estará actualizada.", false);
                s.commit(pend.getIntentSender());
            }
        } catch (Exception e) {
            // Una descarga a medias no se queda ocupando sitio
            if (id >= 0) try { pi.abandonSession(id); } catch (Exception x) { }
            report(-1, "No se pudo actualizar: " + e.getMessage(), true);
        } finally {
            if (c != null) c.disconnect();
        }
    }

    private void registerReceiver() {
        if (receptor != null) return;
        BroadcastReceiver r = receptor = new BroadcastReceiver() {
            @Override
            @SuppressWarnings("deprecation")
            public void onReceive(Context ctx, Intent it) {
                int st = it.getIntExtra(PackageInstaller.EXTRA_STATUS, -999);
                if (st == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                    Intent confirm = it.getParcelableExtra(Intent.EXTRA_INTENT);
                    if (confirm != null) { confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); act.startActivity(confirm); }
                } else if (st == PackageInstaller.STATUS_SUCCESS) {
                    report(100, "¡Actualizada! Vuelve a abrir la app.", true);
                } else {
                    String m = it.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE);
                    report(-1, st == PackageInstaller.STATUS_FAILURE_ABORTED ? "Instalación cancelada." : "No se pudo instalar" + (m != null ? ": " + m : "."), true);
                }
            }
        };
        IntentFilter f = new IntentFilter(ACTION);
        if (Build.VERSION.SDK_INT >= 33) act.registerReceiver(r, f, Context.RECEIVER_NOT_EXPORTED);
        else act.registerReceiver(r, f);
    }

    /** Al cerrar la pantalla de la app. */
    void cerrar() { if (receptor != null) try { act.unregisterReceiver(receptor); } catch (Exception e) { } receptor = null; }

    private void report(int pct, String msg, boolean done) {
        String js = "window.__updProgress&&window.__updProgress(" + pct + "," + JSONObject.quote(msg) + "," + done + ")";
        act.runOnUiThread(() -> web.evaluateJavascript(js, null));
    }
}
