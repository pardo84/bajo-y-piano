// Separador de bajo: ejecuta la red del bajo de Spleeter (Deezer, licencia MIT) sobre bloques de 512 ventanas a 11025 Hz.
// Entrada y salida son muestras de audio; los pesos llegan en el formato que escribe pesos.py.
typedef float v4 __attribute__((vector_size(16), aligned(4)));
typedef int i4 __attribute__((vector_size(16), aligned(4)));
typedef signed char s8; typedef unsigned char u8; typedef short s16;
#define EXP(n) __attribute__((export_name(n)))
#ifdef FMA
#define MA(s, a, b) s = __builtin_wasm_relaxed_madd_f32x4(a, b, s)
#else
#define MA(s, a, b) s += (a) * (b)
#endif
#define SP(x) ((v4){x, x, x, x})
enum { T = 512, F = 256, N = 1024, H = 256, LEN = (T - 1) * H + N };
extern u8 __heap_base; static u8 *top;
EXP("reserva") void *reserva(int n) {
  if (!top) top = &__heap_base;
  u8 *p = (u8 *)(((unsigned long)top + 63) & ~63ul); top = p + n;
  long need = ((unsigned long)top + 65535) / 65536 - __builtin_wasm_memory_size(0);
  if (need > 0 && __builtin_wasm_memory_grow(0, need) == (unsigned long)-1) return 0;
  return p;
}
static void cero(float *p, int n) { for (int i = 0; i < n; i++) p[i] = 0; }

// e^x para x <= 0
static inline v4 vexp(v4 x) {
  i4 lo = x < SP(-80.f); x = (v4)((~lo & (i4)x) | (lo & (i4)SP(-80.f)));
  v4 q = x * SP(1.44269504f); i4 n = __builtin_convertvector(q - SP(.5f), i4); v4 k = __builtin_convertvector(n, v4), r = x - k * SP(.693359375f) + k * SP(2.12194440e-4f);
  v4 p = SP(1.9875691500e-4f); p = p * r + SP(1.3981999507e-3f); p = p * r + SP(8.3334519073e-3f); p = p * r + SP(4.1665795894e-2f); p = p * r + SP(1.6666665459e-1f); p = p * r + SP(.5f); p = p * r * r + r + SP(1.f);
  return (v4)((i4)p + (n << 23));
}
static inline v4 velu(v4 x) { i4 m = x > SP(0.f); v4 e = vexp((v4)(~m & (i4)x)) - SP(1.f); return (v4)((m & (i4)x) | (~m & (i4)e)); }

typedef struct { int H, W, C; float *b; } Ten; // tensor (alto, ancho, canales) con margen: 1 antes y 2 después (3 en la última)
static inline float *at(const Ten *t, int y, int x) { return t->b + ((y + 3) * (t->W + 6) + x + 3) * t->C; }
static Ten nuevo(int H, int W, int C) { Ten t = {H, W, C, 0}; int n = (H + 6) * (W + 6) * C; t.b = reserva(n * 4); cero(t.b, n); return t; }

typedef struct { int ci, co, bits; const float *esc, *sesgo, *a, *b; const u8 *w; } Capa;
static Capa cp[13]; static Ten X, M[5], E, Z, D; static float *kp, *spec, *mk, *zr, *zi; static const float *win, *gc, *gs;

// Pasa a coma flotante un panel de pesos (8 canales de salida)
static void panel(const Capa *c, int o, int d0, int n, float *k) {
  v4 e0 = *(v4 *)(c->esc + o), e1 = *(v4 *)(c->esc + o + 4);
  if (c->bits == 4) { const u8 *p = c->w + d0 * 4; for (int d = 0; d < n; d++, p += 4, k += 8) { i4 a = {(p[0] & 15) - 8, (p[0] >> 4) - 8, (p[1] & 15) - 8, (p[1] >> 4) - 8}, b = {(p[2] & 15) - 8, (p[2] >> 4) - 8, (p[3] & 15) - 8, (p[3] >> 4) - 8}; *(v4 *)k = __builtin_convertvector(a, v4) * e0; *(v4 *)(k + 4) = __builtin_convertvector(b, v4) * e1; } }
  else if (c->bits == 8) { const s8 *p = (const s8 *)c->w + d0 * 8; for (int d = 0; d < n; d++, p += 8, k += 8) { i4 a = {p[0], p[1], p[2], p[3]}, b = {p[4], p[5], p[6], p[7]}; *(v4 *)k = __builtin_convertvector(a, v4) * e0; *(v4 *)(k + 4) = __builtin_convertvector(b, v4) * e1; } }
  else { const s16 *p = (const s16 *)c->w + d0 * 8; for (int d = 0; d < n; d++, p += 8, k += 8) { i4 a = {p[0], p[1], p[2], p[3]}, b = {p[4], p[5], p[6], p[7]}; *(v4 *)k = __builtin_convertvector(a, v4) * e0; *(v4 *)(k + 4) = __builtin_convertvector(b, v4) * e1; } }
}
// 4 puntos de salida × 8 canales
static void nucleo(const float *in, int fila, int paso, int kh, int kd, const float *k, const float *s, float *out, int os) {
  v4 s0 = *(v4 *)s, s1 = *(v4 *)(s + 4), a0 = s0, a1 = s1, b0 = s0, b1 = s1, c0 = s0, c1 = s1, d0 = s0, d1 = s1;
  for (int y = 0; y < kh; y++, in += fila) {
    const float *p = in, *q = in + paso, *r = q + paso, *t = r + paso;
    for (int d = 0; d < kd; d++, k += 8) {
      v4 k0 = *(v4 *)k, k1 = *(v4 *)(k + 4), v = SP(p[d]); MA(a0, v, k0); MA(a1, v, k1); v = SP(q[d]); MA(b0, v, k0); MA(b1, v, k1);
      v = SP(r[d]); MA(c0, v, k0); MA(c1, v, k1); v = SP(t[d]); MA(d0, v, k0); MA(d1, v, k1);
    }
  }
  *(v4 *)out = a0; *(v4 *)(out + 4) = a1; out += os; *(v4 *)out = b0; *(v4 *)(out + 4) = b1; out += os; *(v4 *)out = c0; *(v4 *)(out + 4) = c1; out += os; *(v4 *)out = d0; *(v4 *)(out + 4) = d1;
}
// Bajada: 5×5, salto 2. La salida sin tocar queda en M (la usa la subida) y la activada, en E
static void baja(int i) {
  const Capa *c = &cp[i]; Ten *in = i ? &E : &X, *out = i < 5 ? &M[i] : &Z; int h = in->H / 2, w = in->W / 2, fila = (in->W + 6) * in->C, kd = 5 * c->ci;
  for (int o = 0; o < c->co; o += 8) { panel(c, o, o / 8 * 25 * c->ci, 25 * c->ci, kp); for (int y = 0; y < h; y++) for (int x = 0; x < w; x += 4) nucleo(at(in, 2 * y - 1, 2 * x - 1), fila, 2 * c->ci, 5, kd, kp, c->sesgo + o, at(out, y, x) + o, out->C); }
  if (i == 5) return;
  E.H = h; E.W = w; E.C = c->co; cero(E.b, (h + 6) * (w + 6) * c->co);
  for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) { const float *p = at(out, y, x); float *q = at(&E, y, x); for (int o = 0; o < c->co; o += 4) *(v4 *)(q + o) = velu(*(v4 *)(p + o) * *(v4 *)(c->a + o) + *(v4 *)(c->b + o)); }
}
// Subida: 5×5 traspuesta, salto 2, como cuatro convoluciones pequeñas según la posición par o impar de la salida
static void sube(int i) {
  const Capa *c = &cp[6 + i]; Ten *in = i ? &M[5 - i] : &Z, *out = i < 5 ? &M[4 - i] : &D; int fila = (in->W + 6) * in->C, d0 = 0, off = i < 5 ? c->co : 0;
  for (int py = 0; py < 2; py++) for (int px = 0; px < 2; px++) {
    int kh = 2 + py, kw = 2 + px, kd = kw * c->ci, n = kh * kd;
    if (c->co == 1) {
      const s16 *w = (const s16 *)c->w + d0; for (int d = 0; d < n; d++) kp[d] = w[d] * c->esc[0]; d0 += n;
      for (int y = 0; y < in->H; y++) for (int x = 0; x < in->W; x++) { v4 s = SP(0.f), u = s; const float *p = at(in, y - 1, x - 1), *k = kp; for (int r = 0; r < kh; r++, p += fila) for (int d = 0; d < kd; d += 8, k += 8) { MA(s, *(v4 *)(p + d), *(v4 *)k); MA(u, *(v4 *)(p + d + 4), *(v4 *)(k + 4)); } s += u; *at(out, 2 * y + py, 2 * x + px) = s[0] + s[1] + s[2] + s[3] + c->sesgo[0]; }
      continue;
    }
    for (int o = 0; o < c->co; o += 8) { panel(c, o, d0, n, kp); d0 += n; for (int y = 0; y < in->H; y++) for (int x = 0; x < in->W; x += 4) nucleo(at(in, y - 1, x - 1), fila, c->ci, kh, kd, kp, c->sesgo + o, at(out, 2 * y + py, 2 * x + px) + off + o, 2 * out->C); }
  }
  if (c->co == 1) { v4 a = SP(c->a[0]), b = SP(c->b[0]); for (int y = 0; y < out->H; y++) for (int x = 0; x < out->W; x += 4) { v4 *p = (v4 *)at(out, y, x); *p = velu(*p) * a + b; } return; }
  for (int y = 0; y < out->H; y++) for (int x = 0; x < out->W; x++) { float *p = at(out, y, x) + off; for (int o = 0; o < c->co; o += 4) *(v4 *)(p + o) = velu(*(v4 *)(p + o)) * *(v4 *)(c->a + o) + *(v4 *)(c->b + o); }
}
// Última capa: 4×4 dilatada y sigmoide; deja la máscara media de los dos canales
static void fin(void) {
  const Capa *c = &cp[12]; const s16 *w = (const s16 *)c->w; int fila = F + 6;
  for (int y = 0; y < T; y++) for (int x = 0; x < F; x += 4) {
    v4 s = SP(0.f);
    for (int o = 0; o < 2; o++) {
      v4 l = SP(c->sesgo[o]); for (int a = 0; a < 4; a++) for (int b = 0; b < 4; b++) MA(l, *(v4 *)(D.b + (y + 2 * a) * fila + x + 2 * b), SP(w[(a * 4 + b) * 2 + o] * c->esc[o]));
      i4 n = l > SP(0.f); v4 e = vexp((v4)((i4)l | (i4)SP(-0.f))); v4 g = SP(1.f) / (SP(1.f) + e); s += (v4)((n & (i4)g) | (~n & (i4)(SP(1.f) - g)));
    }
    *(v4 *)(mk + y * F + x) = s * SP(.5f);
  }
}
// FFT con partes real e imaginaria separadas. gc y gs: giros de cada etapa (posiciones l a 2l-1 para la etapa l)
EXP("fft") void fft(float *re, float *im, int n) {
  for (int i = 1, j = 0; i < n; i++) { int b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { float t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (int l = 1; l < n; l *= 2) for (int i = 0; i < n; i += 2 * l) {
    float *a = re + i, *b = im + i, *c = a + l, *d = b + l; const float *g = gc + l, *h = gs + l;
    if (l < 4) for (int j = 0; j < l; j++) { float u = c[j] * g[j] - d[j] * h[j], v = c[j] * h[j] + d[j] * g[j]; c[j] = a[j] - u; d[j] = b[j] - v; a[j] += u; b[j] += v; }
    else for (int j = 0; j < l; j += 4) { v4 x = *(v4 *)(c + j), y = *(v4 *)(d + j), p = *(v4 *)(g + j), q = *(v4 *)(h + j), u = x * p - y * q, v = x * q + y * p, r = *(v4 *)(a + j), s = *(v4 *)(b + j); *(v4 *)(c + j) = r - u; *(v4 *)(d + j) = s - v; *(v4 *)(a + j) = r + u; *(v4 *)(b + j) = s + v; }
  }
}
// Dos ventanas de una señal (o de dos) en una sola transformada: desde x[a] en la parte real y desde y[b] en la imaginaria
EXP("marco") void marco(const float *x, const float *y, const float *w, int W, int n, float *re, float *im) {
  for (int i = 0; i < W; i += 4) { v4 g = *(v4 *)(w + i); *(v4 *)(re + i) = *(v4 *)(x + i) * g; *(v4 *)(im + i) = *(v4 *)(y + i) * g; }
  cero(re + W, n - W); cero(im + W, n - W); fft(re, im, n);
}
// c, s: giros para la FFT
EXP("tablas") void tablas(const float *c, const float *s) { gc = c; gs = s; }
// w: ventana de 1024; pesos: cabecera de 13 capas (ci, co, bits, inicio) y datos
EXP("prepara") int prepara(const float *w, const u8 *pesos) {
  win = w; zr = reserva(N * 4); zi = reserva(N * 4); if (!zi) return 0;
  const int *h = (const int *)pesos;
  for (int i = 0; i < 13; i++, h += 4) { Capa *c = &cp[i]; c->ci = h[0]; c->co = h[1]; c->bits = h[2]; const float *p = (const float *)(pesos + h[3]); c->esc = p; c->sesgo = p + c->co; c->a = p + 2 * c->co; c->b = p + 3 * c->co; c->w = (const u8 *)(p + 4 * c->co); }
  X = nuevo(T, F, 2); for (int i = 0; i < 5; i++) M[i] = nuevo(T >> (i + 1), F >> (i + 1), 32 << i); E = nuevo(T / 2, F / 2, 16); Z = nuevo(8, 4, 512); D = nuevo(T, F, 1);
  kp = reserva(25 * 512 * 8 * 4); spec = reserva(T * F * 8); mk = reserva(T * F * 4); return mk != 0;
}
// Espectro del bloque: 512 ventanas de dos canales
EXP("entra") void entra(const float *l, const float *r, float g) {
  for (int t = 0; t < T; t++, l += H, r += H) {
    marco(l, r, win, N, N, zr, zi); float *x = at(&X, t, 0), *s = spec + t * F * 2;
    for (int k = 0; k < F; k++) { int j = (N - k) & (N - 1); float a = zr[k], b = zi[k], c = zr[j], d = zi[j], lr = (a + c) * .5f, li = (b - d) * .5f, rr = (b + d) * .5f, ri = (c - a) * .5f; x[2 * k] = 4 * g * __builtin_sqrtf(lr * lr + li * li); x[2 * k + 1] = 4 * g * __builtin_sqrtf(rr * rr + ri * ri); s[2 * k] = (lr + rr) * .5f; s[2 * k + 1] = (li + ri) * .5f; }
  }
}
EXP("capa") void capa(int i) { if (i < 6) baja(i); else if (i < 12) sube(i - 6); else fin(); }
// Aplica la máscara y vuelve a muestras (suma de ventanas)
EXP("sale") void sale(float *o) {
  const float g = 2.f / 3 / N; cero(o, LEN);
  for (int t = 0; t < T; t += 2, o += 2 * H) { // dos ventanas por transformada; la inversa es la directa con las partes cambiadas
    cero(zr, N); cero(zi, N); const float *s = spec + t * F * 2, *u = s + 2 * F, *m = mk + t * F, *n = m + F;
    for (int k = 0; k < F; k++) { float a = s[2 * k] * m[k], b = s[2 * k + 1] * m[k], c = u[2 * k] * n[k], d = u[2 * k + 1] * n[k]; zr[k] = a - d; zi[k] = b + c; if (k) { zr[N - k] = a + d; zi[N - k] = c - b; } }
    fft(zi, zr, N); for (int i = 0; i < N; i++) { o[i] += zr[i] * win[i] * g; o[H + i] += zi[i] * win[i] * g; }
  }
}
EXP("mascara") float *mascara(void) { return mk; }
