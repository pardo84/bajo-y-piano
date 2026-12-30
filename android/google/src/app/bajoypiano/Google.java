package app.bajoypiano;

import android.app.Activity;
import android.content.Context;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.credentials.playservices.CredentialProviderPlayServicesImpl;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import java.util.concurrent.Executor;
import java.util.function.BiConsumer;

/** Entrar con la cuenta de Google del móvil. Solo va en la app si se compila con las cuentas (FIREBASE_JSON, en build.sh). */
public final class Google {
    private Google() { }

    /** Si este móvil tiene los servicios de Google: sin ellos, el botón no se enseña. */
    public static boolean hay(Context c) {
        try { return new CredentialProviderPlayServicesImpl(c).isAvailableOnDevice(); } catch (Throwable e) { return false; }
    }

    /**
     * Enseña la ventana de Google para elegir la cuenta. «fin» recibe la llave (un token que Firebase comprueba)
     * o el motivo por el que no se ha podido; «cancela» si la persona la ha cerrado.
     */
    public static void entrar(Activity a, String web, BiConsumer<String, String> fin) {
        final GetCredentialRequest q = new GetCredentialRequest.Builder()
                .addCredentialOption(new GetSignInWithGoogleOption.Builder(web).build()).build();
        final Handler h = new Handler(Looper.getMainLooper());
        final Executor ex = h::post;
        CredentialManager.create(a).getCredentialAsync(a, q, null, ex, new Respuesta(fin) {
            // Desde Android 14 la ventana la pone el sistema. Si ahí no sale, se pide directamente a los servicios de Google
            @Override void falla(String motivo) {
                if (Build.VERSION.SDK_INT < 34 || a.isFinishing() || !hay(a)) { super.falla(motivo); return; }
                try { new CredentialProviderPlayServicesImpl(a).onGetCredential(a, q, null, ex, new Respuesta(fin)); }
                catch (Throwable e) { super.falla(motivo + " / " + e); }
            }
        });
    }

    private static class Respuesta implements CredentialManagerCallback<GetCredentialResponse, GetCredentialException> {
        private final BiConsumer<String, String> fin;
        Respuesta(BiConsumer<String, String> fin) { this.fin = fin; }

        void falla(String motivo) { fin.accept(null, motivo); }

        @Override public void onResult(GetCredentialResponse r) {
            try {
                Credential c = r.getCredential();
                fin.accept(GoogleIdTokenCredential.createFrom(c.getData()).getIdToken(), null);
            } catch (Throwable e) { falla(e.toString()); }
        }

        @Override public void onError(GetCredentialException e) {
            String t = String.valueOf(e.getMessage());
            // El error 16 («hay que volver a entrar en la cuenta de Google») también llega como si se hubiera cerrado la ventana
            if (e instanceof GetCredentialCancellationException && !t.contains("[16]")) { fin.accept(null, "cancela"); return; }
            falla(e.getClass().getSimpleName() + ": " + t);
        }
    }
}
