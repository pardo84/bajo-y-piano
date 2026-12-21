package app.bajoypiano;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.widget.RemoteViews;
import java.io.File;
import java.time.LocalDate;
import org.json.JSONArray;
import org.json.JSONObject;

// Widget de la pantalla de inicio: racha, los 7 últimos días, cursos y el personaje del usuario.
// La app le pasa los datos (AndroidApp.widgetData); el widget recalcula los días cada media hora.
public class RachaWidget extends AppWidgetProvider {
    static final String PREFS = "widget";
    private static final int[] L = { R.id.l0, R.id.l1, R.id.l2, R.id.l3, R.id.l4, R.id.l5, R.id.l6 };
    private static final int[] C = { R.id.c0, R.id.c1, R.id.c2, R.id.c3, R.id.c4, R.id.c5, R.id.c6 };
    private static final String[] ES = { "L", "M", "X", "J", "V", "S", "D" };
    private static final String[] CA = { "Dl", "Dt", "Dc", "Dj", "Dv", "Ds", "Dg" };

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) pintar(ctx, mgr, id);
    }

    @Override
    public void onDeleted(Context ctx, int[] ids) {
        SharedPreferences.Editor e = ctx.getSharedPreferences(PREFS, 0).edit();
        for (int id : ids) e.remove("w_" + id);
        e.apply();
    }

    static void actualizarTodos(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        for (int id : mgr.getAppWidgetIds(new ComponentName(ctx, RachaWidget.class))) pintar(ctx, mgr, id);
    }

    static void pintar(Context ctx, AppWidgetManager mgr, int wid) {
        SharedPreferences sp = ctx.getSharedPreferences(PREFS, 0);
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_racha);
        String perfil = sp.getString("w_" + wid, null);
        if (perfil == null) {   // widget nuevo: para quien lo pidió desde la app, o para el usuario actual
            perfil = sp.getString("pin_pending", null);
            if (perfil != null) sp.edit().putString("w_" + wid, perfil).remove("pin_pending").apply();
        }
        try {
            JSONObject data = new JSONObject(sp.getString("data", "{}"));
            JSONArray ps = data.optJSONArray("profiles");
            JSONObject p = null;
            if (ps != null) for (int i = 0; i < ps.length(); i++) {
                JSONObject x = ps.getJSONObject(i);
                if (x.optString("id").equals(perfil != null ? perfil : data.optString("cur"))) p = x;
            }
            if (p == null && ps != null && ps.length() > 0) p = ps.getJSONObject(0);
            if (p != null) {
                boolean ca = "ca".equals(p.optString("lang"));
                JSONArray met = p.optJSONArray("met");
                java.util.HashSet<String> hechos = new java.util.HashSet<>();
                if (met != null) for (int i = 0; i < met.length(); i++) hechos.add(met.optString(i));
                LocalDate hoy = LocalDate.now();
                for (int i = 0; i < 7; i++) {
                    LocalDate d = hoy.minusDays(6 - i);
                    int dw = d.getDayOfWeek().getValue() - 1;
                    v.setTextViewText(L[i], (ca ? CA : ES)[dw]);
                    boolean ok = hechos.contains(d.toString());
                    v.setInt(C[i], "setBackgroundResource", ok ? R.drawable.w_done : i == 6 ? R.drawable.w_today : R.drawable.w_miss);
                    v.setTextViewText(C[i], ok ? "✓" : "");
                }
                boolean hecho = hechos.contains(hoy.toString()), ayer = hechos.contains(hoy.minusDays(1).toString());
                int racha = p.optInt("streak");
                String nombre = p.optString("name");
                v.setTextViewText(R.id.w_racha, "🔥 " + racha + (ca ? (racha == 1 ? " dia" : " dies") : (racha == 1 ? " día" : " días")));
                String msg = hecho ? (ca ? "Avui ja has practicat, " : "¡Hoy ya has practicado, ") + nombre + "!"
                    : ayer || racha == 0 ? (ca ? "Practica avui per mantenir la ratxa!" : "¡Practica hoy para seguir la racha!")
                    : (ca ? "T'enyorem, " + nombre + "! Torna avui" : "¡Te echamos de menos, " + nombre + "!");
                v.setTextViewText(R.id.w_msg, msg);
                v.setTextViewText(R.id.w_cursos, p.optString("courses"));
                File f = new File(ctx.getFilesDir(), "av_" + p.optString("id") + ".png");
                if (f.exists()) {
                    Bitmap b = BitmapFactory.decodeFile(f.getAbsolutePath());
                    if (b != null) v.setImageViewBitmap(R.id.w_av, b);
                }
                perfil = p.optString("id");
            }
        } catch (Exception e) { }
        Intent it = new Intent(ctx, MainActivity.class).putExtra("perfil", perfil == null ? "" : perfil)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        v.setOnClickPendingIntent(R.id.w_root, PendingIntent.getActivity(ctx, wid, it, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        mgr.updateAppWidget(wid, v);
    }
}
