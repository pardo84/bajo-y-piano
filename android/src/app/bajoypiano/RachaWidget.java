package app.bajoypiano;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;
import java.time.LocalDate;
import org.json.JSONArray;
import org.json.JSONObject;

// Widget de la pantalla de inicio: racha, los 5 últimos días, el curso y Lola, que cambia de gesto según vaya la racha.
// La app le pasa los datos (AndroidApp.widgetData); el widget recalcula los días cada media hora.
public class RachaWidget extends AppWidgetProvider {
    static final String PREFS = "widget";
    private static final int[] L = { R.id.l0, R.id.l1, R.id.l2, R.id.l3, R.id.l4 };
    private static final int[] C = { R.id.c0, R.id.c1, R.id.c2, R.id.c3, R.id.c4 };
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
            // Solo si se acaba de pedir: si se canceló, el siguiente widget no es para esa persona
            perfil = System.currentTimeMillis() - sp.getLong("pin_t", 0) < 180000 ? sp.getString("pin_pending", null) : null;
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
                java.util.Set<String> hechos = RachaAviso.hechos(p);
                LocalDate hoy = LocalDate.now();
                for (int i = 0; i < 5; i++) {
                    LocalDate d = hoy.minusDays(4 - i);
                    int dw = d.getDayOfWeek().getValue() - 1;
                    v.setTextViewText(L[i], (ca ? CA : ES)[dw]);
                    boolean ok = hechos.contains(d.toString());
                    v.setInt(C[i], "setBackgroundResource", ok ? R.drawable.w_done : i == 4 ? R.drawable.w_today : R.drawable.w_miss);
                    v.setTextViewText(C[i], ok ? "✓" : "");
                }
                boolean hecho = hechos.contains(hoy.toString());
                int viva = Racha.viva(p.optInt("streak"), hechos, hoy, p.optInt("frz")), hora = java.time.LocalTime.now().getHour();
                boolean perdida = p.optInt("streak") > 0 && viva == 0;
                String g = Racha.gesto(hecho, viva, perdida, hora);
                v.setTextViewText(R.id.w_racha, "🔥 " + viva + (ca ? (viva == 1 ? " dia" : " dies") : (viva == 1 ? " día" : " días")));
                v.setTextViewText(R.id.w_msg, Racha.mensaje(ca, g, hecho, viva, perdida));
                v.setTextViewText(R.id.w_cursos, p.optString("name") + " · " + p.optString("course", p.optString("courses")));
                v.setImageViewResource(R.id.w_av, g.equals("bien") ? R.drawable.lola_bien : g.equals("triste") ? R.drawable.lola_triste : g.equals("enfado") ? R.drawable.lola_enfado
                    : g.equals("dormida") ? R.drawable.lola_dormida : g.equals("hola") ? R.drawable.lola_hola : R.drawable.lola_calma);
                v.setInt(R.id.w_root, "setBackgroundResource", hecho ? R.drawable.w_bg_bien : perdida ? R.drawable.w_bg_perdida : g.equals("enfado") ? R.drawable.w_bg_enfado : g.equals("triste") ? R.drawable.w_bg_triste : R.drawable.w_bg);
                perfil = p.optString("id");
            }
        } catch (Exception e) { }
        Intent it = new Intent(ctx, MainActivity.class).putExtra("perfil", perfil == null ? "" : perfil)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        v.setOnClickPendingIntent(R.id.w_root, PendingIntent.getActivity(ctx, wid, it, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        mgr.updateAppWidget(wid, v);
    }
}
