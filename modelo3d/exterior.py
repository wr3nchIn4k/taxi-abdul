"""Carrocería, cristales, luces, puertas y ruedas."""
import numpy as np
import shapely
from shapely.geometry import Point, Polygon, box as rect
from shapely import affinity as aff
import manifold3d as mf
from carroceria import AXLE_F, AXLE_R, R_WHEEL, capa, sdf
from util import caja, cs, espejo, frente, lado, lados, planta, rnd, texto

SUELO = 0.40

# ---------- dibujos en vista lateral ----------
DLO = rnd(Polygon([(0.95, 1.16), (1.31, 1.43), (1.65, 1.625), (1.95, 1.745), (2.30, 1.797), (3.2, 1.805), (4.66, 1.775), (4.80, 1.70), (4.81, 1.30),
                   (4.77, 1.10), (4.62, 1.03), (3.4, 1.015), (1.60, 1.015), (1.42, 1.03), (1.12, 1.10)]), 0.045)
_v = DLO.buffer(-0.028)
LUNAS = {
    'cuarto': rnd(_v.intersection(rect(0.9, 0.9, 1.385, 2)), 0.02),
    'del': rnd(_v.intersection(rect(1.455, 0.9, 2.275, 2)), 0.03),
    'cor': rnd(_v.intersection(rect(2.375, 0.9, 3.415, 2)), 0.03),
    'tra': rnd(_v.intersection(rect(3.50, 0.9, 4.9, 2)), 0.03),
}
P_DEL = rnd(Polygon([(1.50, 0.335), (1.425, 0.62), (1.42, 1.455), (1.70, 1.628), (1.98, 1.75), (2.30, 1.808), (2.325, 1.809), (2.325, 0.335)]), 0.03)
P_COR = rnd(Polygon([(2.325, 0.335), (2.325, 1.809), (3.2, 1.822), (3.455, 1.819), (3.455, 0.335)]), 0.03)
_c = np.array([[1.46, 1.02], [2.36, 0.36]])
_n = np.array([0.592, 0.806]) * 0.062
FRANJA = Polygon([_c[0] - _n - (0.2, -0.147), _c[0] + _n - (0.2, -0.147), _c[1] + _n + (0.1, -0.073), _c[1] - _n + (0.1, -0.073)]).difference(DLO.buffer(0.004)).intersection(P_DEL.buffer(-0.004))
TIRADORES = [rnd(rect(2.065, 0.915, 2.275, 0.972), 0.026), rnd(rect(2.375, 0.915, 2.585, 0.972), 0.026)]

# ---------- dibujos en vista frontal (z, y) ----------
PARABRISAS = rnd(espejo(Polygon([(-0.01, 1.352), (0.60, 1.345), (0.845, 1.325), (0.80, 1.50), (0.715, 1.745), (0.67, 1.825), (0.40, 1.853), (-0.01, 1.862)])), 0.04)
MARCO_P = espejo(Polygon([(-0.01, 1.30), (0.60, 1.292), (0.885, 1.275), (0.835, 1.50), (0.745, 1.755), (0.69, 1.855), (0.40, 1.885), (-0.01, 1.893)]))
_z = np.linspace(-1.05, 1.05, 60)
TIRA = Polygon(np.vstack([np.c_[_z, 0.948 - 0.05 * _z**2], np.c_[_z, 0.915 - 0.05 * _z**2][::-1]]))
TIRA_LUZ = TIRA.buffer(-0.0125)
FARO = espejo(rnd(Polygon([(0.585, 0.50), (0.60, 0.735), (0.90, 0.715), (0.90, 0.48)]), 0.03))


def ladrillos(zona, w, h, dz, dy):
    x0, y0, x1, y1 = zona.bounds
    out, fila = [], 0
    y = y0 + dy / 2
    while y < y1:
        for k in range(-30, 31):
            z = (k + 0.5 * (fila % 2)) * dz
            out.append(rnd(rect(z - w / 2, y - h / 2, z + w / 2, y + h / 2), h * 0.3))
        y += dy
        fila += 1
    keep = [s for s in out if zona.contains(s)]
    return shapely.unary_union(keep)


REJILLA = shapely.unary_union([
    ladrillos(Polygon([(-0.56, 0.50), (-0.575, 0.80), (0.575, 0.80), (0.56, 0.50)]), 0.074, 0.021, 0.088, 0.0335),
    ladrillos(rect(-0.86, 0.27, 0.86, 0.455), 0.074, 0.021, 0.088, 0.0335),
]).difference(rect(-0.28, 0.345, 0.28, 0.48))

LUNETA = rnd(espejo(Polygon([(-0.01, 1.13), (0.735, 1.13), (0.70, 1.52), (0.645, 1.755), (-0.01, 1.775)])), 0.04)
MARCO_L = espejo(Polygon([(-0.01, 1.075), (0.783, 1.075), (0.778, 1.2), (0.735, 1.55), (0.69, 1.80), (-0.01, 1.83)]))
PORTON = rnd(espejo(Polygon([(-0.01, 0.50), (0.785, 0.50), (0.785, 1.15), (0.738, 1.55), (0.69, 1.80), (0.66, 1.845), (-0.01, 1.87)])), 0.03)
PILOTO = espejo(rnd(Polygon([(0.800, 0.76), (0.800, 1.15), (0.752, 1.55), (0.712, 1.755), (1.0, 1.755), (1.0, 0.76)]), 0.012))


def cilindros(r, z0, z1, xs=(AXLE_F, AXLE_R)):
    m = mf.Manifold()
    for x in xs:
        m += lados(Point(x, R_WHEEL).buffer(r, 48), z0, z1)
    return m


def construir(M):
    c0, c5 = capa(0), capa(-0.05)
    hueco = c5 ^ caja(-1, 6, SUELO, 3, -2, 2)
    hueco -= cilindros(0.455, 0.60, 1.3)
    cuerpo = c0 - hueco - cilindros(0.412, 0.655, 1.3)

    lunas = lados(shapely.unary_union(list(LUNAS.values())))
    par = frente(PARABRISAS, 0.4, 2.35)
    lun = frente(LUNETA, 4.8, 5.6)
    cuerpo = cuerpo - lunas - par - lun
    v = capa(-0.007) - capa(-0.012)
    vidrio_l, vidrio_p, vidrio_t = v ^ lunas, v ^ par, v ^ lun

    # rebajes poco profundos
    s25, s40 = capa(-0.022), capa(-0.042)
    cuerpo -= frente(REJILLA, -0.3, 0.7) - s25
    cuerpo -= frente(FARO, -0.3, 0.62) - s40
    cuerpo -= lados(shapely.unary_union([t.buffer(0.012) for t in TIRADORES])) - s25
    piloto_z = frente(PILOTO, 5.05, 5.6)
    tira_z = frente(TIRA, -0.3, 0.66)

    pin = {
        'puerta_i': lado(P_DEL.buffer(-0.0025), 0.5, 1.3), 'puerta_d': lado(P_DEL.buffer(-0.0025), -1.3, -0.5),
        'corredera_i': lado(P_COR.buffer(-0.0025), 0.5, 1.3), 'corredera_d': lado(P_COR.buffer(-0.0025), -1.3, -0.5),
        'porton': frente(PORTON.buffer(-0.003), 4.95, 5.6),
    }
    ranuras = lados(shapely.unary_union([P_DEL, P_COR]), 0.5, 1.3) + frente(PORTON, 4.95, 5.6)
    resto = cuerpo - ranuras
    # canal negro detrás de cada junta, para que no se vea a través
    piezas = {'cuerpo': resto}
    for k, p in pin.items():
        piezas[k] = cuerpo ^ p

    dlo = lados(DLO)
    negro = dlo + frente(MARCO_P, 0.4, 2.35) + frente(MARCO_L, 4.95, 5.6)
    franja = lados(FRANJA)
    # el 4 de la franja, legible desde cada lado
    n4 = lado(texto('4', 0.085, (1.915, 0.690)), 0.5, 1.3) + lado(texto('4', 0.085, (1.915, 0.690), True), -1.3, -0.5)
    for k, m in piezas.items():
        dentro = 'forro'
        a, m = m.split(negro)
        M.piel(k, a, 'brillo', dentro=dentro)
        if k.startswith('puerta'):
            a, m = m.split(franja)
            n, a = a.split(n4)
            M.piel(k, a, 'franja', dentro=dentro)
            M.piel(k, n, 'negro', dentro=dentro)
        if k == 'cuerpo':
            a, m = m.split(piloto_z)
            M.piel(k, a, 'piloto', canto='piloto', dentro=dentro)
            a, m = m.split(tira_z)
            M.piel(k, a, 'brillo', dentro=dentro)
        M.piel(k, m, 'pintura', dentro=dentro, suelo='moqueta')
        M.piel(k, vidrio_l ^ (pin[k] if k != 'cuerpo' else lados(shapely.unary_union([LUNAS['cuarto'], LUNAS['tra']]))), 'luna', canto='luna', dentro='luna')
    M.piel('cuerpo', vidrio_p, 'parabrisas', canto='parabrisas', dentro='parabrisas', largo=0.2)
    M.piel('porton', vidrio_t, 'luna', canto='luna', dentro='luna')

    # luces
    sup = capa(0.005) - capa(-0.004)
    M.piel('cuerpo', sup ^ frente(TIRA_LUZ, -0.3, 0.6), 'led', canto='led', dentro=None)
    lente = capa(-0.002) - capa(-0.006)
    M.piel('cuerpo', lente ^ frente(FARO.buffer(-0.001), -0.3, 0.62), 'lente', canto='lente', dentro=None)
    cubos = shapely.unary_union([rect(z, y, z + 0.052, y + 0.052).buffer(-0.004) for z in np.arange(0.625, 0.84, 0.058) for y in (0.525, 0.583, 0.641)])
    M.piel('cuerpo', (capa(-0.018) - capa(-0.044)) ^ frente(espejo(cubos.intersection(FARO.buffer(-0.012))), -0.3, 0.6), 'faro', canto='cromo', dentro=None, fondo='faro')
    pix = []
    for y in np.arange(0.79, 1.73, 0.026):
        # las columnas siguen la inclinación del costado
        d = 0.998 - np.interp(y, [0.76, 1.15, 1.55, 1.755], [0.998, 0.972, 0.897, 0.842])
        for z in np.arange(0.70, 1.02, 0.026):
            pix.append(rect(z - d, y, z - d + 0.019, y + 0.019))
    pix = shapely.unary_union(pix).intersection(PILOTO.buffer(-0.012))
    rojo = pix.intersection(rect(0, 0, 2, 1.36))
    claro = pix.difference(rect(0, 0, 2, 1.36))
    M.piel('cuerpo', sup ^ frente(espejo(rojo), 5.075, 5.6), 'pixel', canto='pixel', dentro=None, largo=1)
    M.piel('cuerpo', sup ^ frente(espejo(claro), 5.075, 5.6), 'pixelb', canto='pixelb', dentro=None, largo=1)

    # tiradores
    barra = capa(0.010) - capa(-0.006)
    M.piel('puerta_i', barra ^ lado(TIRADORES[0].buffer(-0.004), 0.5, 1.3), 'pintura', canto='pintura', dentro='negro')
    M.piel('puerta_d', barra ^ lado(TIRADORES[0].buffer(-0.004), -1.3, -0.5), 'pintura', canto='pintura', dentro='negro')
    M.piel('corredera_i', barra ^ lado(TIRADORES[1].buffer(-0.004), 0.5, 1.3), 'pintura', canto='pintura', dentro='negro')
    M.piel('corredera_d', barra ^ lado(TIRADORES[1].buffer(-0.004), -1.3, -0.5), 'pintura', canto='pintura', dentro='negro')
    # carril de la corredera y tapa del depósito
    riel = capa(0.001) - capa(-0.004)
    M.piel('cuerpo', riel ^ lados(rnd(rect(3.50, 0.952, 4.58, 0.968), 0.007)), 'negro', canto='negro', dentro=None)
    tapa = rnd(rect(4.40, 0.72, 4.60, 0.90), 0.035)
    M.piel('cuerpo', riel ^ lado(tapa.buffer(0.003).difference(tapa), 0.5, 1.3), 'negro', canto='negro', dentro=None)

    # retrovisores
    for s, k in ((1, 'puerta_i'), (-1, 'puerta_d')):
        e = mf.Manifold.sphere(1, 40).scale((0.105, 0.105, 0.135)).translate((1.50, 1.135, s * 1.115))
        e ^= caja(1.2, 1.555, 1.045, 1.4, -2, 2)
        abajo, arriba = e.split_by_plane((0, -1, 0), -1.082)
        M.suelta(k, arriba, 'pintura', 40, 0.05)
        M.suelta(k, abajo, 'brillo', 40)
        M.suelta(k, (e ^ caja(1.552, 1.6, 1.0, 1.4, -2, 2)).scale((1, 0.9, 0.9)).translate((0.0035, 0.1135, s * 0.1115)), 'espejo')
        pie = mf.Manifold.hull_points(np.array([[1.44, 1.03, s * .955], [1.60, 1.03, s * .955], [1.44, 1.075, s * .955], [1.60, 1.075, s * .955],
                                                [1.46, 1.05, s * 1.06], [1.54, 1.05, s * 1.06], [1.46, 1.075, s * 1.06], [1.54, 1.075, s * 1.06]], 'f4'))
        M.suelta(k, pie, 'negro')

    # alerón
    al = Polygon([(4.96, 1.925), (5.10, 1.918), (5.245, 1.868), (5.25, 1.853), (5.19, 1.838), (5.04, 1.86)])
    al = lado(al, -0.70, 0.70) ^ planta(rnd(Polygon([(4.9, -0.70), (5.16, -0.70), (5.26, -0.5), (5.26, 0.5), (5.16, 0.70), (4.9, 0.70)]), 0.05), 1, 3)
    M.suelta('porton', al, 'brillo', 30)

    # placas, sin matrícula real
    xd = -0.004
    M.suelta('cuerpo', caja(0.026 + xd, 0.05, 0.355, 0.465, -0.26, 0.26), 'placa')
    zt = 5.18
    while sdf(np.array([[zt, 0.95, 0.0]]))[0] < 0.002:
        zt += 0.001
    M.suelta('porton', caja(zt - 0.03, zt + 0.008, 0.90, 1.01, -0.26, 0.26), 'placa_taxi')
    M.suelta('porton', frente(texto('TAXI 4', 0.062, (0, 0.955), True), zt, zt + 0.0095), 'blanco')
    M.suelta('porton', caja(zt - 0.03, zt + 0.02, 1.03, 1.06, -0.32, 0.32), 'brillo')

    # rótulo del techo
    y0 = 1.955
    base = rnd(Polygon([(1.98, y0 - 0.05), (1.98, y0 + 0.02), (2.005, y0 + 0.13), (2.055, y0 + 0.145), (2.105, y0 + 0.13), (2.13, y0 + 0.02), (2.13, y0 - 0.05)]), 0.012)
    M.suelta('cuerpo', lado(base, -0.125, 0.125), 'negro', 30)
    M.suelta('cuerpo', lado(base.buffer(0.004), 0.125, 0.235) + lado(base.buffer(0.004), -0.235, -0.125), 'verde', 30)
    for x, esp in ((1.984, False), (2.116, True)):
        t = texto('TAXI', 0.062, (0, 0), esp)
        m = frente(t, 0, 0.02).rotate((0, 0, -12.8 if not esp else 12.8)).translate((x - 0.0 if not esp else x - 0.008, y0 + 0.068, 0))
        M.suelta('cuerpo', m, 'ambar')
    ruedas(M)


def ruedas(M):
    """Una rueda en el origen, cara exterior hacia +z; la web la repite cuatro veces."""
    R = R_WHEEL
    perf = Polygon([(0.232, -0.105), (0.30, -0.117), (R - 0.018, -0.108), (R, -0.085), (R, 0.085), (R - 0.018, 0.108), (0.30, 0.117), (0.232, 0.105)])
    surcos = shapely.unary_union([rect(R - 0.007, z - 0.004, R + 0.01, z + 0.004) for z in (-0.055, -0.018, 0.018, 0.055)])
    M.suelta('rueda', cs(perf.difference(surcos)).revolve(72), 'neumatico', 28)
    aro = Polygon([(0.212, -0.10), (0.236, -0.10), (0.236, 0.108), (0.222, 0.108), (0.212, 0.09)])
    M.suelta('rueda', cs(aro).revolve(72), 'llanta', 30)
    # disco y cubo
    M.suelta('rueda', cs(Point(0, 0).buffer(0.165, 32)).extrude(0.02).translate((0, 0, -0.01)), 'metal', 30)
    # llanta de seis puntas: placas pulidas entre una estrella oscura
    disco = Point(0, 0).buffer(0.214, 48)
    def cono(x, y):
        return 0.098 - 0.028 * (1 - np.clip(np.hypot(x, y) / 0.21, 0, 1)) ** 1.5
    huecos, estrella = [], []
    for i in range(6):
        a = 60 * i
        punta = Polygon([(0.0, -0.062), (0.10, -0.052), (0.216, -0.020), (0.216, 0.020), (0.10, 0.052), (0.0, 0.062)])
        estrella.append(aff.rotate(punta, a, origin=(0, 0)))
        h = rnd(Polygon([(0.118, -0.024), (0.198, -0.012), (0.198, 0.012), (0.118, 0.024)]), 0.006)
        huecos.append(aff.rotate(h, a, origin=(0, 0)))
    estrella = shapely.unary_union(estrella + [Point(0, 0).buffer(0.082, 32)])
    huecos = shapely.unary_union(huecos)
    def placa(poly, dz, g):
        m = cs(poly).extrude(g).refine_to_length(0.03)
        return m.warp_batch(lambda p: np.c_[p[:, :2], p[:, 2] + cono(p[:, 0], p[:, 1]) - g + dz])
    M.suelta('rueda', placa(rnd(disco.difference(estrella.buffer(0.003)), 0.004), 0, 0.03), 'llanta', 30)
    M.suelta('rueda', placa(estrella.intersection(disco).difference(huecos), -0.010, 0.026), 'llanta_osc', 30)
    M.suelta('rueda', cs(Point(0, 0).buffer(0.030, 24)).extrude(0.012).translate((0, 0, 0.060)), 'metal', 30)
    tu = shapely.unary_union([Point(0.056 * np.cos(t), 0.056 * np.sin(t)).buffer(0.009) for t in np.radians(np.arange(6) * 60 + 30)])
    M.suelta('rueda', cs(tu).extrude(0.014).translate((0, 0, 0.056)), 'metal', 30)
