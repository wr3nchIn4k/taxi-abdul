"""Habitáculo. ORIENTATIVO: medidas de una Staria, acabados genéricos hasta tener fotos reales."""
import numpy as np
import shapely
import manifold3d as mf
from shapely.geometry import Point, Polygon, box as rect
from skimage.measure import marching_cubes
from carroceria import capa
from util import caja, cs, frente, lado, lados, planta, rnd, texto

# (x, z) de cada asiento; el modelo del asiento se guarda una sola vez y la web lo repite
ASIENTOS = [(2.02, 0.47), (2.02, -0.47)] + [(x, z) for x in (3.10, 4.06) for z in (0.55, 0.0, -0.55)]


def _caja(p, c, h, r, giro=0.0):
    """SDF de caja redondeada, girada en el plano xy."""
    q = p - np.array(c)
    a = np.radians(giro)
    x = q[:, 0] * np.cos(a) + q[:, 1] * np.sin(a)
    y = -q[:, 0] * np.sin(a) + q[:, 1] * np.cos(a)
    d = np.abs(np.stack([x, y, q[:, 2]], 1)) - (np.array(h) - r)
    return np.linalg.norm(np.maximum(d, 0), axis=1) + np.minimum(d.max(1), 0) - r, x, y


def _une(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def _sube(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def _costura(t, w=0.009):
    return np.exp(-(t / w) ** 2)


def _asiento(p):
    z = np.abs(p[:, 2])
    ala = _sube((z - 0.125) / 0.10)
    centro = 1 - _sube((z - 0.13) / 0.015)
    cu, x, y = _caja(p, (-0.09, 0.350, 0), (0.265, 0.085, 0.245), 0.06, -5)
    arr = _sube(y / 0.05)
    cu = cu - 0.022 * ala * arr + 0.007 * _costura(z - 0.143) * arr + 0.004 * _costura(((x + 0.30) % 0.105) - 0.0525) * centro * arr
    re, x, y = _caja(p, (0.245, 0.725, 0), (0.060, 0.365, 0.235), 0.055, -14)
    dl = _sube(-x / 0.04)
    re = re - 0.026 * ala * dl + 0.007 * _costura(z - 0.143) * dl + 0.004 * _costura(((y + 0.40) % 0.105) - 0.0525) * centro * dl
    ca, _, _ = _caja(p, (0.345, 1.165, 0), (0.046, 0.078, 0.122), 0.042, -10)
    return np.minimum(_une(cu, re, 0.05), ca)


def asiento(M):
    h = 0.012
    lo = np.array([-0.42, 0.20, -0.306])
    n = ((np.array([0.50, 1.32, 0.306]) - lo) / h).astype(int)
    G = np.stack(np.meshgrid(*[lo[i] + h * np.arange(n[i]) for i in range(3)], indexing='ij'), -1).reshape(-1, 3)
    v, f, _, _ = marching_cubes(_asiento(G).reshape(n), 0)
    v = v * h + lo

    def normal(q, e=0.004):
        g = np.stack([_asiento(q + np.eye(3)[i] * e) - _asiento(q - np.eye(3)[i] * e) for i in range(3)], 1) / (2 * e)
        return g
    for _ in range(3):
        g = normal(v)
        v -= g * (_asiento(v) / np.maximum((g ** 2).sum(1), 0.2))[:, None]
    m = mf.Manifold(mf.Mesh(v.astype('f4'), f.astype('u4')))
    if m.volume() < 0:
        m = mf.Manifold(mf.Mesh(v.astype('f4'), f[:, ::-1].astype('u4')))
    m = m.simplify(0.0005)
    # tela clara en la zona donde te apoyas; el corte cae justo en la costura
    zona = Polygon([(-0.5, 0.33), (-0.5, 1.045), (0.315, 1.045), (0.165, 0.46), (0.11, 0.36), (-0.30, 0.345)])
    claro, oscuro = m.split(lado(zona, -0.143, 0.143))
    for pieza, mat in ((claro, 'asiento_claro'), (oscuro, 'asiento')):
        q = pieza.to_mesh()
        P = np.array(q.vert_properties, float)[:, :3][np.array(q.tri_verts, int)]
        fn = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])
        g = normal(P.reshape(-1, 3))
        g = (g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)).reshape(-1, 3, 3)
        fuera = (np.abs(_asiento(P.mean(1))) < 0.004) & ((fn * g.mean(1)).sum(1) > 0)
        M._push('asiento', mat, P[fuera], g[fuera])
    for z in (-0.06, 0.06):
        M.suelta('asiento', mf.Manifold.cylinder(0.12, 0.007, 0.007, 12).rotate((-90, 0, 0)).translate((0.330, 1.03, z)), 'cromo')
    base = Polygon([(-0.30, 0.0), (0.16, 0.0), (0.12, 0.29), (-0.26, 0.29)])
    M.suelta('asiento', lado(rnd(base, 0.02), -0.19, 0.19), 'plastico', 30)
    M.suelta('asiento', caja(0.06, 0.12, 0.38, 0.47, 0.235, 0.262), 'negro')
    M.suelta('asiento', caja(0.065, 0.115, 0.468, 0.476, 0.24, 0.257), 'costura')


def toro(R, r, c, eje):
    m = cs(Point(R, 0).buffer(r, 6)).revolve(56)
    a = np.array(eje, float)
    a /= np.linalg.norm(a)
    u = np.cross([0, 0, 1.0], a)
    u /= np.linalg.norm(u)
    w = np.cross(a, u)
    return m, np.array([[u[0], w[0], a[0], c[0]], [u[1], w[1], a[1], c[1]], [u[2], w[2], a[2], c[2]]])


def construir(M):
    asiento(M)
    c5, c10 = capa(-0.052), capa(-0.105)
    S = 0.40

    # salpicadero de lado a lado
    perfil = rnd(Polygon([(0.05, S), (0.05, 1.18), (0.80, 1.235), (1.28, 1.165), (1.40, 1.115), (1.415, 1.075), (1.345, 0.985), (1.235, 0.86), (1.16, 0.66), (1.06, S)]), 0.018)
    sal = lado(perfil, -1, 1) ^ c5
    M.suelta('cuerpo', sal, 'plastico', 32, 0.12)
    banda = Polygon([(1.417, 1.075), (1.350, 0.985), (1.337, 0.995), (1.404, 1.085)])
    M.suelta('cuerpo', lado(aff_x(banda, 0.004), -0.98, 0.98) ^ c5, 'plastico_claro', 30, 0.12)
    for z in (-0.72, -0.25, 0.22, 0.74):
        v = caja(1.386, 1.424, 1.082, 1.104, z - 0.075, z + 0.075)
        M.suelta('cuerpo', v, 'negro')

    # pantalla central, cuadro y taxímetro
    def panel(z, w, y, h, x, giro, mat, marco):
        a = caja(-0.012, 0.012, -h, h, -w, w)
        b = caja(0.0115, 0.0135, -h + marco, h - marco, -w + marco, w - marco)
        for m, k in ((a, 'brillo'), (b, mat)):
            M.suelta('cuerpo', m.rotate((0, 0, giro)).translate((x, y, z)), k)
    panel(0.0, 0.165, 1.215, 0.075, 1.375, 12, 'pantalla', 0.008)
    panel(0.47, 0.155, 1.215, 0.055, 1.300, 12, 'pantalla', 0.006)
    panel(-0.24, 0.055, 1.185, 0.020, 1.375, 12, 'pantalla', 0.004)
    t = frente(texto('LIBRE', 0.016, (0, 0), True), 0.0135, 0.0145)
    M.suelta('cuerpo', t.rotate((0, 0, 12)).translate((1.375, 1.185, -0.24)), 'verde')
    reloj = shapely.unary_union([Point(z, 0).buffer(0.040, 24).difference(Point(z, 0).buffer(0.0365, 24)) for z in (-0.075, 0.075)])
    M.suelta('cuerpo', frente(reloj, 0.0135, 0.0145).rotate((0, 0, 12)).translate((1.300, 1.215, 0.47)), 'blanco')
    menu = shapely.unary_union([rnd(rect(z - 0.011, y - 0.011, z + 0.011, y + 0.011), 0.004) for z in (-0.11, -0.055, 0, 0.055, 0.11) for y in (-0.028, 0.028)])
    M.suelta('cuerpo', frente(menu, 0.0135, 0.0143).rotate((0, 0, 12)).translate((1.375, 1.215, 0)), 'plastico_claro')

    # consola central
    con = rnd(Polygon([(1.10, S), (1.10, 0.90), (1.27, 0.90), (1.42, 0.74), (1.46, S)]), 0.02)
    M.suelta('cuerpo', lado(con, -0.15, 0.15), 'plastico', 30, 0.1)
    but = lado(aff_x(Polygon([(1.272, 0.90), (1.42, 0.742), (1.415, 0.737), (1.267, 0.895)]), 0.004), -0.12, 0.12)
    M.suelta('cuerpo', but, 'brillo')
    con2 = rnd(rect(1.62, S, 2.22, 0.66), 0.03)
    M.suelta('cuerpo', lado(con2, -0.135, 0.135) - sum_cil([(1.74, -0.055), (1.74, 0.055)], 0.038, 0.60, 0.8), 'plastico', 30, 0.1)
    M.suelta('cuerpo', lado(rnd(rect(1.86, 0.655, 2.22, 0.70), 0.018), -0.125, 0.125), 'cuero', 40)

    # volante y pedales
    m, T = toro(0.186, 0.0155, (1.565, 1.045, 0.47), (0.90, 0.44, 0))
    M.suelta('cuerpo', m.transform(T), 'cuero', 60)
    hub = cs(rnd(rect(-0.062, -0.05, 0.062, 0.05), 0.025)).extrude(0.035).translate((0, 0, -0.03))
    M.suelta('cuerpo', hub.transform(T), 'plastico', 30)
    rad = shapely.unary_union([rect(-0.18, -0.017, 0.18, 0.017), rect(-0.020, -0.18, 0.020, 0)])
    M.suelta('cuerpo', cs(rad).extrude(0.012).translate((0, 0, -0.018)).transform(T), 'metal')
    M.suelta('cuerpo', mf.Manifold.cylinder(0.24, 0.045, 0.035, 20).translate((0, 0, -0.27)).transform(T), 'plastico', 40)
    for z in (0.36, 0.47):
        M.suelta('cuerpo', caja(1.16, 1.18, 0.49, 0.57, z - 0.03, z + 0.03).rotate((0, 0, 0)), 'metal')

    # retrovisor interior
    M.suelta('cuerpo', lado(rnd(rect(1.80, 1.655, 1.825, 1.725), 0.008), -0.12, 0.12), 'negro', 30)
    M.suelta('cuerpo', caja(1.825, 1.827, 1.662, 1.718, -0.11, 0.11), 'espejo')

    # paneles de puerta, reposabrazos y pilar central
    piel = c5 - c10
    for s, l in ((1, 'i'), (-1, 'd')):
        z0, z1 = (0.4, 1.2) if s > 0 else (-1.2, -0.4)
        M.suelta(f'puerta_{l}', piel ^ lado(rnd(rect(1.60, 0.745, 2.24, 0.815), 0.03), z0, z1), 'cuero', 40, 0.1)
        M.suelta(f'corredera_{l}', piel ^ lado(rnd(rect(2.50, 0.745, 3.30, 0.80), 0.026), z0, z1), 'cuero', 40, 0.1)
        fina = c5 - capa(-0.066)
        M.suelta(f'puerta_{l}', fina ^ lado(rnd(rect(1.52, 0.89, 2.26, 0.975), 0.02), z0, z1), 'plastico_claro', 40, 0.1)
        M.suelta(f'corredera_{l}', fina ^ lado(rnd(rect(2.42, 0.89, 3.40, 0.975), 0.02), z0, z1), 'plastico_claro', 40, 0.1)
        M.suelta('cuerpo', (c5 - capa(-0.095)) ^ lado(rect(2.275, S, 2.375, 1.95), z0 * 0.9, z1), 'forro', 40, 0.12)
        # cinturón delantero
        zc = s * 0.80
        M.suelta('cuerpo', caja(2.262, 2.268, 0.55, 1.42, zc - 0.022, zc + 0.022), 'cinta')

    # techo: dos líneas de luz, plafón y aireadores
    te = c5 - capa(-0.058)
    for z in (-0.42, 0.42):
        M.suelta('cuerpo', te ^ planta(rnd(rect(2.55, z - 0.011, 4.55, z + 0.011), 0.01), 1.6, 2.1), 'luz_int', 40, 0.2)
    M.suelta('cuerpo', te ^ planta(rnd(rect(2.20, -0.09, 2.36, 0.09), 0.03), 1.6, 2.1), 'luz_int', 40)
    for x in (2.95, 3.90):
        for z in (-0.56, 0.56):
            M.suelta('cuerpo', te ^ planta(rnd(rect(x - 0.07, z - 0.028, x + 0.07, z + 0.028), 0.012), 1.6, 2.1), 'negro', 40)
    # guías de los asientos
    for z in (-0.72, -0.38, -0.17, 0.17, 0.38, 0.72):
        M.suelta('cuerpo', caja(2.62, 4.40, S, S + 0.006, z - 0.014, z + 0.014), 'metal')


def aff_x(p, d):
    from shapely import affinity
    return affinity.translate(p, d, 0)


def sum_cil(cs_, r, y0, y1):
    m = mf.Manifold()
    for x, z in cs_:
        m += planta(Point(x, z).buffer(r, 24), y0, y1)
    return m
