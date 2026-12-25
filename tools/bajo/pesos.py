# Escribe bajo.bin: los pesos de la red del bajo de Spleeter (© 2019 Deezer SA, licencia MIT) en el formato de bajo.c.
#   python3 tools/bajo/pesos.py carpeta/model bajo.bin
# «carpeta» es 4stems.tar.gz descomprimido (https://github.com/deezer/spleeter/releases, v1.4.0). Necesita numpy.
# Las tres capas grandes van en 4 bits (7 niveles) y las medianas en 8 (31 niveles): así ocupan 3,8 MB en la APK.
import struct, sys, numpy as np
# Lector mínimo de puntos de control de TensorFlow (formato «bundle»), sin TensorFlow
def varint(b, p):
    r = s = 0
    while True:
        c = b[p]; p += 1; r |= (c & 127) << s; s += 7
        if c < 128: return r, p
def block(b, off, size):
    d = b[off:off + size]; assert b[off + size] == 0, 'bloque comprimido'; nr = struct.unpack('<I', d[-4:])[0]; end = len(d) - 4 - 4 * nr; p = 0; key = b''; out = []
    while p < end:
        sh, p = varint(d, p); un, p = varint(d, p); vl, p = varint(d, p); key = key[:sh] + d[p:p + un]; p += un; out.append((key, d[p:p + vl])); p += vl
    return out
def proto(v):
    p = 0; o = {}
    while p < len(v):
        t, p = varint(v, p); f, w = t >> 3, t & 7
        if w == 0: x, p = varint(v, p)
        elif w == 2: n, p = varint(v, p); x = v[p:p + n]; p += n
        elif w == 5: x = v[p:p + 4]; p += 4
        elif w == 1: x = v[p:p + 8]; p += 8
        o.setdefault(f, []).append(x)
    return o
def load(prefix):
    b = open(prefix + '.index', 'rb').read(); ft = b[-48:]; p = 0; _, p = varint(ft, p); _, p = varint(ft, p); io, p = varint(ft, p); isz, p = varint(ft, p); data = np.memmap(prefix + '.data-00000-of-00001', np.uint8, 'r'); R = {}
    for _, h in block(b, io, isz):
        o, q = varint(h, 0); s, q = varint(h, q)
        for k, v in block(b, o, s):
            if not k: continue
            e = proto(v); dt = e.get(1, [0])[0]; sh = [proto(d).get(1, [0])[0] for d in proto(e[2][0]).get(2, [])] if 2 in e else []; off = e.get(4, [0])[0]; sz = e.get(5, [0])[0]
            if dt == 1: R[k.decode()] = np.frombuffer(data[off:off + sz].tobytes(), '<f4').reshape(sh)
    return R
def cuantiza(a, n):  # a: (canales, pesos); escala por canal con el menor error
    m = np.abs(a).max(1, keepdims=True) + 1e-12; best = None
    for f in np.linspace(.3 if n < 20 else .8, 1, 29 if n < 20 else 9) if n < 1000 else [1.]:
        s = m * f / n; e = np.clip(np.round(a / s), -n, n); d = ((e * s - a) ** 2).sum(1, keepdims=True); best = (d, e, s) if best is None else (np.where(d < best[0], d, best[0]), np.where(d < best[0], e, best[1]), np.where(d < best[0], s, best[2]))
    return best[1].astype(np.int32), best[2][:, 0].astype(np.float32)
def empaqueta(n4=3, n8=15):
    head, data = [], b''; base = 13 * 16
    for i in range(13):
        if i < 6 or i == 12: K = R[g('conv2d', 14 + (i if i < 6 else 6)) + '/kernel']; bias = R[g('conv2d', 14 + (i if i < 6 else 6)) + '/bias']; K = K.transpose(3, 0, 1, 2)
        else: K = R[g('conv2d_transpose', 12 + i - 6) + '/kernel'].transpose(2, 0, 1, 3); bias = R[g('conv2d_transpose', 12 + i - 6) + '/bias']
        co, ci = K.shape[0], K.shape[3]; a, b = np.ones(co, np.float32), np.zeros(co, np.float32)
        q = i if i < 5 else i if 6 <= i < 12 else None
        if q is not None:
            z = g('batch_normalization', 24 + q); ga, be, mu, va = (R[f'{z}/{k}'] for k in ('gamma', 'beta', 'moving_mean', 'moving_variance')); a = ga / np.sqrt(va + 1e-3); b = be - mu * a
        bits, n = (4, n4) if K.size > 1e6 else (8, n8) if K.size > 1e5 else (16, 32767); e, s = cuantiza(K.reshape(co, -1), n); e = e.reshape(K.shape)
        subs = [e] if i < 6 or i == 12 else [e[:, [3, 1] if py == 0 else [4, 2, 0]][:, :, [3, 1] if px == 0 else [4, 2, 0]] for py in range(2) for px in range(2)]
        w = np.concatenate([u.reshape(co, -1)[o:o + 8].T.reshape(-1) for u in subs for o in range(0, co, 8)])
        raw = (((w[0::2] + 8) | ((w[1::2] + 8) << 4)).astype(np.uint8) if bits == 4 else w.astype(np.int8 if bits == 8 else np.int16)).tobytes(); data += b'\0' * (-len(data) % 16)
        head += [ci, co, bits, base + len(data)]; data += np.concatenate([s, bias, a, b]).astype(np.float32).tobytes() + raw
    return np.array(head, np.int32).tobytes() + data
R = load(sys.argv[1]); g = lambda b, i: b if i == 0 else f'{b}_{i}'; b = empaqueta(); open(sys.argv[2], 'wb').write(b); print(sys.argv[2], len(b), 'bytes')
