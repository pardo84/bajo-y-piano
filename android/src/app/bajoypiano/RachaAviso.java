package app.bajoypiano;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

/** Avisa si la racha está en peligro. Se despierta a las horas elegidas, al encender el móvil y al actualizar la app. */
public class RachaAviso extends BroadcastReceiver {
    static final String CANAL = "racha";

    @Override
    public void onReceive(Context ctx, Intent it) {
        try { revisar(ctx); } catch (Exception e) { }
        RachaWidget.actualizarTodos(ctx);
        programar(ctx);
    }

    static Set<String> hechos(JSONObject p) {
        Set<String> h = new HashSet<>(); JSONArray a = p.optJSONArray("met");
        if (a != null) for (int i = 0; i < a.length(); i++) h.add(a.optString(i));
        return h;
    }

    static JSONObject datos(Context ctx) {
        try { return new JSONObject(ctx.getSharedPreferences(RachaWidget.PREFS, 0).getString("data", "{}")); } catch (Exception e) { return new JSONObject(); }
    }

    private static void revisar(Context ctx) {
        JSONObject d = datos(ctx); JSONArray ps = d.optJSONArray("profiles"); if (ps == null) return;
        SharedPreferences sp = ctx.getSharedPreferences("avisos", 0); LocalDateTime ahora = LocalDateTime.now(); LocalDate hoy = ahora.toLocalDate();
        for (int i = 0; i < ps.length(); i++) {
            JSONObject p = ps.optJSONObject(i); if (p == null) continue;
            Set<String> h = hechos(p); boolean hecho = h.contains(hoy.toString()), nino = p.optBoolean("kid", true); int viva = Racha.viva(p.optInt("streak"), h, hoy, p.optInt("frz"));
            for (int vez = 1; vez >= 0; vez--) {
                String k = p.optString("id") + "_" + vez;
                if (hoy.toString().equals(sp.getString(k, "")) || !Racha.avisa(ahora, Racha.hora(p.optInt("avi"), nino, vez), viva, hecho, p.optInt("to"), d.optLong("until"), System.currentTimeMillis())) continue;
                sp.edit().putString(k, hoy.toString()).apply();
                mostrar(ctx, p, viva, vez == 1); break;
            }
        }
    }

    static void mostrar(Context ctx, JSONObject p, int viva, boolean ultimo) {
        NotificationManager nm = ctx.getSystemService(NotificationManager.class); if (nm == null) return;
        boolean ca = "ca".equals(p.optString("lang")); String id = p.optString("id");
        NotificationChannel c = new NotificationChannel(CANAL, ca ? "Avisos de ratxa" : "Avisos de racha", NotificationManager.IMPORTANCE_DEFAULT);
        nm.createNotificationChannel(c);
        String[] t = Racha.texto(ca, ultimo, p.optString("name"), Math.max(1, viva), Racha.libres(hechos(p), LocalDate.now(), p.optInt("frz")));
        Intent it = new Intent(ctx, MainActivity.class).putExtra("perfil", id).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        nm.notify("racha_" + id, 1, new Notification.Builder(ctx, CANAL).setSmallIcon(R.drawable.ic_aviso).setColor(0xFFFF6A3D)
            .setContentTitle(t[0]).setContentText(t[1]).setAutoCancel(true)
            .setCustomContentView(tarjeta(ctx, R.layout.aviso_racha_mini, t, ultimo)).setCustomBigContentView(tarjeta(ctx, R.layout.aviso_racha, t, ultimo)).setStyle(new Notification.DecoratedCustomViewStyle())
            .setContentIntent(PendingIntent.getActivity(ctx, 5000 + (id.hashCode() & 0xfff), it, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT)).build());
    }

    /** Tarjeta propia con Lola en grande: el icono normal de Android es siempre pequeño. Lleva su fondo para que el texto se lea en claro y en oscuro. */
    private static RemoteViews tarjeta(Context ctx, int layout, String[] t, boolean ultimo) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), layout);
        v.setTextViewText(R.id.a_titulo, t[0]); v.setTextViewText(R.id.a_texto, t[1]);
        v.setInt(R.id.a_root, "setBackgroundResource", ultimo ? R.drawable.a_bg_enfado : R.drawable.a_bg_triste);
        v.setImageViewResource(R.id.a_lola, ultimo ? R.drawable.lola_cara_enfado : R.drawable.lola_cara_triste);
        return v;
    }

    /** Al practicar, el aviso que hubiera se quita solo. */
    static void limpiar(Context ctx) {
        NotificationManager nm = ctx.getSystemService(NotificationManager.class); JSONArray ps = datos(ctx).optJSONArray("profiles"); if (nm == null || ps == null) return;
        for (int i = 0; i < ps.length(); i++) { JSONObject p = ps.optJSONObject(i); if (p != null && hechos(p).contains(LocalDate.now().toString())) nm.cancel("racha_" + p.optString("id"), 1); }
    }

    static void programar(Context ctx) {
        AlarmManager am = ctx.getSystemService(AlarmManager.class); if (am == null) return;
        PendingIntent pi = PendingIntent.getBroadcast(ctx, 41, new Intent(ctx, RachaAviso.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        JSONArray ps = datos(ctx).optJSONArray("profiles"); LocalDateTime ahora = LocalDateTime.now(), prox = null;
        if (ps != null) for (int i = 0; i < ps.length(); i++) {
            JSONObject p = ps.optJSONObject(i); if (p == null || p.optInt("streak") < 1) continue;
            for (int vez = 0; vez < 2; vez++) { int h = Racha.hora(p.optInt("avi"), p.optBoolean("kid", true), vez); if (h < 0) continue; LocalDateTime t = Racha.siguiente(ahora, h); if (prox == null || t.isBefore(prox)) prox = t; }
        }
        if (prox == null) { am.cancel(pi); return; }
        // Sin permiso de alarma exacta: Android puede retrasarlo unos minutos
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, prox.atZone(ZoneId.systemDefault()).toInstant().toEpochMilli(), pi);
    }
}
