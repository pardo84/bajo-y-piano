package app.bajoypiano;

import java.security.KeyFactory;
import java.security.MessageDigest;
import java.security.PublicKey;
import java.security.Signature;
import java.security.spec.X509EncodedKeySpec;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Comprueba los códigos de licencia sin conexión. No usa nada de Android para poder probarlo aparte. */
class Licencia {
    private static final String ABC = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
    static final long DIA0 = 20454; // 1 de enero de 2026, en días desde 1970
    static final int PRUEBA = 30, MINIMO = 355; // días de nivel 1 sin licencia; 22/12/2026, primera versión con licencias
    int desde, dias; String numero; byte[] movil;

    static String idMovil(String semilla) throws Exception {
        byte[] h = MessageDigest.getInstance("SHA-256").digest(("tya|" + semilla).getBytes("UTF-8"));
        long n = 0; for (int i = 0; i < 5; i++) n = n << 8 | (h[i] & 255);
        StringBuilder s = new StringBuilder(); for (int i = 7; i >= 0; i--) { s.append(ABC.charAt((int) (n >> (i * 5)) & 31)); if (i == 4) s.append('-'); }
        return s.toString();
    }

    private static String idDe(byte[] m) {
        long n = 0; for (byte b : m) n = n << 8 | (b & 255);
        StringBuilder s = new StringBuilder(); for (int i = 7; i >= 0; i--) { s.append(ABC.charAt((int) (n >> (i * 5)) & 31)); if (i == 4) s.append('-'); }
        return s.toString();
    }

    /** Busca el código dentro de un mensaje entero (por ejemplo, el de WhatsApp). */
    static String buscar(String texto) {
        Matcher m = Pattern.compile("TYA1\\.([A-Za-z0-9_-]{102})").matcher(texto == null ? "" : texto.replaceAll("[\\s\\u200B]", ""));
        return m.find() ? m.group() : null;
    }

    /** null si la firma no es buena. */
    static Licencia leer(String codigo, String clave) {
        try {
            byte[] b = Base64.getUrlDecoder().decode(codigo.substring(5));
            if (b.length != 76 || b[0] != 1) return null;
            byte[] p = java.util.Arrays.copyOf(b, 12), r = java.util.Arrays.copyOfRange(b, 12, 44), s = java.util.Arrays.copyOfRange(b, 44, 76);
            byte[] ri = new java.math.BigInteger(1, r).toByteArray(), si = new java.math.BigInteger(1, s).toByteArray();
            java.io.ByteArrayOutputStream der = new java.io.ByteArrayOutputStream();
            der.write(0x30); der.write(4 + ri.length + si.length); der.write(2); der.write(ri.length); der.write(ri); der.write(2); der.write(si.length); der.write(si);
            PublicKey k = KeyFactory.getInstance("EC").generatePublic(new X509EncodedKeySpec(Base64.getDecoder().decode(clave)));
            Signature v = Signature.getInstance("SHA256withECDSA"); v.initVerify(k); v.update("TYA-LIC-1|".getBytes("UTF-8")); v.update(p);
            if (!v.verify(der.toByteArray())) return null;
            Licencia l = new Licencia(); l.movil = java.util.Arrays.copyOfRange(p, 1, 6);
            l.desde = (p[6] & 255) << 8 | (p[7] & 255); l.dias = (p[8] & 255) << 8 | (p[9] & 255);
            byte[] h = MessageDigest.getInstance("SHA-256").digest(p); StringBuilder n = new StringBuilder(); for (int i = 0; i < 4; i++) n.append(String.format("%02x", h[i] & 255)); l.numero = n.toString();
            return l;
        } catch (Exception e) { return null; }
    }

    /** Días de prueba que quedan. inicio = -1 si aún no se ha podido apuntar (reloj sin poner en hora). */
    static int prueba(int inicio, int hoy) { return inicio < 0 ? PRUEBA : Math.max(0, Math.min(PRUEBA, inicio + PRUEBA - hoy)); }

    boolean esDe(String id) { return idDe(movil).equals(id); }

    /** Día en que se acaba el servicio (desde el 1/1/2026), o -1. Renovar antes de tiempo suma los días. */
    static int hasta(List<Licencia> todas) {
        List<Licencia> l = new ArrayList<>(todas); l.sort((a, b) -> a.desde != b.desde ? a.desde - b.desde : a.numero.compareTo(b.numero));
        int fin = -1; for (Licencia x : l) fin = Math.max(fin, x.desde) + x.dias;
        return fin;
    }
}
