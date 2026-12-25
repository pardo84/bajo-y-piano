package app.bajoypiano;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Set;

/** Cuentas de la racha para el widget y los avisos. No usa nada de Android para poder probarlo aparte. */
class Racha {
    /** Racha que sigue viva hoy. La app deja la cuenta de la última vez que se abrió; aquí se ve si aún vale (los protectores salvan días). */
    static int viva(int racha, Set<String> hechos, LocalDate hoy, int protectores) {
        if (racha <= 0) return 0;
        for (int k = 0; k <= 7; k++) if (hechos.contains(hoy.minusDays(k).toString())) return k <= 1 || k - 1 <= protectores ? racha : 0;
        return 0;
    }

    /** Protectores que quedan hoy: los días sin practicar desde la última vez que se abrió la app ya se han llevado los suyos. */
    static int libres(Set<String> hechos, LocalDate hoy, int protectores) {
        for (int k = 1; k <= 7; k++) if (hechos.contains(hoy.minusDays(k).toString())) return Math.max(0, protectores - (k - 1));
        return 0;
    }

    /** Cómo está Lola en el widget. */
    static String gesto(boolean hecho, int viva, boolean perdida, int hora) {
        if (hecho) return hora >= 22 || hora < 6 ? "dormida" : "bien";
        if (hora < 7) return "dormida";
        if (viva == 0) return perdida ? "triste" : "hola";
        return hora >= 21 ? "enfado" : hora >= 17 ? "triste" : "calma";
    }

    static String mensaje(boolean ca, String gesto, boolean hecho, int viva, boolean perdida) {
        if (hecho) return ca ? "Avui ja has practicat!" : "¡Hoy ya has practicado!";
        if (viva == 0) return perdida ? (ca ? "T'enyoro. Tornem-hi?" : "Te echo de menos") : (ca ? "Comencem una ratxa?" : "¿Empezamos una racha?");
        switch (gesto) {
            case "enfado": return ca ? "Corre, que es perd!" : "¡Corre, que se pierde!";
            case "triste": return ca ? "La ratxa perilla!" : "¡Tu racha peligra!";
            case "dormida": return ca ? "Bona nit!" : "¡Buenas noches!";
            default: return ca ? "Avui toca practicar" : "Hoy toca practicar";
        }
    }

    /** Avisos del día para una persona: el suyo y, si es adulta, otro dos horas después. -1 si no hay. */
    static int hora(int elegida, boolean nino, int vez) {
        if (elegida < 1) return -1;
        return vez == 0 ? elegida : nino ? -1 : Math.min(22, elegida + 2);
    }

    /** ¿Toca avisar ahora? Solo con racha viva, sin practicar hoy, dentro de su horario y con la app abierta por licencia. */
    static boolean avisa(LocalDateTime ahora, int hora, int viva, boolean hecho, int finHorario, long hasta, long ms) {
        if (hora < 0 || hecho || viva < 1 || (hasta > 0 && ms >= hasta)) return false;
        int m = ahora.getHour() * 60 + ahora.getMinute();
        if (finHorario > 0 && m >= finHorario) return false;
        return m >= hora * 60 && m < hora * 60 + 115;   // si el móvil dormía, aún vale durante casi dos horas
    }

    static LocalDateTime siguiente(LocalDateTime ahora, int hora) {
        LocalDateTime t = ahora.toLocalDate().atTime(hora, 0);
        return t.isAfter(ahora) ? t : t.plusDays(1);
    }

    static String[] texto(boolean ca, boolean ultimo, String nombre, int n, int protectores) {
        String d = n == 1 ? (ca ? "1 dia" : "1 día") : n + (ca ? " dies" : " días");
        String t = ultimo ? (ca ? "Últim avís, " + nombre + "!" : "¡Último aviso, " + nombre + "!") : (ca ? nombre + ", la teva ratxa perilla" : nombre + ", tu racha peligra");
        String c = protectores > 0
            ? (ca ? "Portes " + d + ". Fes una lliçó i no gastaràs cap protector." : "Llevas " + d + ". Haz una lección y no gastarás un protector.")
            : ultimo ? (ca ? "Si no fas una lliçó abans de mitjanit, perdràs la ratxa de " + d + "." : "Si no haces una lección antes de medianoche, perderás tu racha de " + d + ".")
            : (ca ? "Portes " + d + ". Amb una lliçó curta la salves." : "Llevas " + d + ". Con una lección corta la salvas.");
        return new String[] { t, c };
    }
}
