"""Herramientas: prismas, piezas con materiales, oclusión ambiental y escritura de GLB."""
import json
import struct
import numpy as np
import manifold3d as mf
import shapely
from shapely.geometry import MultiPolygon, Polygon, box as rect
from shapely import affinity as aff
from carroceria import grad, sdf

GRADO = 4.0  # suavizado de aristas en piezas sueltas


def rnd(poly, r):
    """Redondea esquinas."""
    return poly.buffer(-r, 12).buffer(2 * r, 12).buffer(-r, 12)


def cs(poly):
    geoms = [g for g in (poly.geoms if hasattr(poly, 'geoms') else [poly]) if isinstance(g, Polygon) and g.area > 1e-8]
    rings = []
    for g in geoms:
        g = shapely.geometry.polygon.orient(g)
        rings.append(np.array(g.exterior.coords)[:-1])
        rings += [np.array(i.coords)[:-1] for i in g.interiors]
    return mf.CrossSection(rings)


def lado(poly, z0, z1):
    """Dibujo en vista lateral (x, y), extruido a lo ancho."""
    return cs(poly).extrude(z1 - z0).translate((0, 0, z0))


def lados(poly, z0=0.45, z1=1.2):
    return lado(poly, z0, z1) + lado(poly, -z1, -z0)


def frente(poly, x0, x1):
    """Dibujo en vista frontal (z, y), extruido a lo largo."""
    m = cs(poly).extrude(x1 - x0)
    return m.transform(np.array([[0, 0, 1, x0], [0, 1, 0, 0], [1, 0, 0, 0]], float))


def planta(poly, y0, y1):
    """Dibujo en planta (x, z), extruido en alto."""
    m = cs(poly).extrude(y1 - y0)
    return m.transform(np.array([[1, 0, 0, 0], [0, 0, 1, y0], [0, 1, 0, 0]], float))


def caja(x0, x1, y0, y1, z0, z1):
    return mf.Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def espejo(poly):
    return shapely.unary_union([poly, aff.scale(poly, -1, 1, origin=(0, 0))])


def tri(m):
    q = m.to_mesh()
    return np.array(q.vert_properties, float)[:, :3], np.array(q.tri_verts, int)


def corta(P, N, y):
    """Parte triángulos sueltos por el plano horizontal y. Devuelve (arriba, abajo)."""
    salida = []
    for s in (1, -1):
        d = s * (P[:, :, 1] - y)
        dentro = (d >= 0).all(1)
        op, on = [P[dentro]], [N[dentro]]
        for i in np.flatnonzero((d > 0).any(1) & ~dentro):
            pp, nn = [], []
            for a in range(3):
                b = (a + 1) % 3
                if d[i, a] >= 0:
                    pp.append(P[i, a]); nn.append(N[i, a])
                if d[i, a] * d[i, b] < 0:
                    t = d[i, a] / (d[i, a] - d[i, b])
                    pp.append(P[i, a] + t * (P[i, b] - P[i, a])); nn.append(N[i, a] + t * (N[i, b] - N[i, a]))
            for k in range(1, len(pp) - 1):
                op.append(np.array([[pp[0], pp[k], pp[k + 1]]])); on.append(np.array([[nn[0], nn[k], nn[k + 1]]]))
        salida.append((np.concatenate(op), np.concatenate(on)))
    return salida


class Modelo:
    """Acumula triángulos por nodo y material."""

    def __init__(self):
        self.data = {}

    def _push(self, nodo, mat, P, N):
        if len(P):
            self.data.setdefault((nodo, mat), []).append((P.reshape(-1, 3), N.reshape(-1, 3)))

    def piel(self, nodo, m, fuera, canto='goma', dentro='forro', fondo='negro', largo=0.11, suelo=None):
        """Pieza sacada de la carrocería: la normal sale de la SDF, no de los triángulos."""
        if m.is_empty():
            return
        v, f = tri(m.refine_to_length(largo))
        P = v[f]
        n = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])
        a = np.linalg.norm(n, axis=1)
        ok = a > 1e-12
        P, n = P[ok], n[ok] / a[ok, None]
        d = sdf(P.reshape(-1, 3)).reshape(-1, 3)
        c = P.mean(1)
        g = grad(c, 0.02)
        al = (n * g).sum(1)
        plano = np.ptp(d, axis=1) < 0.004
        dm = d.mean(1)
        fue = plano & (al > 0.75)
        den = plano & (al < -0.75)
        N = np.repeat(n[:, None], 3, 1)
        G = grad(P.reshape(-1, 3), 0.02).reshape(-1, 3, 3)
        N[fue] = G[fue]
        N[den] = -G[den]
        hondo = fue & (dm < -0.012)
        up = (n[:, 1] > 0.95) & (c[:, 1] < 0.5) if suelo else np.zeros(len(P), bool)
        for sel, mat in ((fue & ~hondo & ~up, fuera), (hondo & ~up, fondo), (den & ~up, dentro), (~fue & ~den & ~up, canto), (up, suelo)):
            if mat == 'forro':  # tapizado oscuro por debajo de las ventanillas
                a, b = corta(P[sel], N[sel], 0.985)
                self._push(nodo, 'forro', *a)
                self._push(nodo, 'panel', *b)
            elif mat:
                self._push(nodo, mat, P[sel], N[sel])

    def suelta(self, nodo, m, mat, angulo=35, largo=None):
        """Pieza normal: suaviza entre caras que formen poco ángulo."""
        if isinstance(m, mf.Manifold):
            if m.is_empty():
                return
            if largo:
                m = m.refine_to_length(largo)
            v, f = tri(m)
        else:
            v, f = m
        P = v[f]
        n = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])
        a = np.linalg.norm(n, axis=1)
        ok = a > 1e-13
        P, n, a = P[ok], n[ok], a[ok]
        u = n / a[:, None]
        key = np.unique(np.round(P.reshape(-1, 3), 5), axis=0, return_inverse=True)[1].reshape(-1)
        order = np.argsort(key, kind='stable')
        cara = order // 3
        ini = np.flatnonzero(np.r_[True, np.diff(key[order]) > 0])
        fin = np.r_[ini[1:], len(order)]
        N = np.empty((len(order), 3))
        cos = np.cos(np.radians(angulo))
        for i, j in zip(ini, fin):
            c = cara[i:j]
            w = (u[c] @ u[c].T > cos) @ n[c]
            N[order[i:j]] = w / np.maximum(np.linalg.norm(w, axis=1, keepdims=True), 1e-12)
        self._push(nodo, mat, P, N)

    def juntar(self):
        return {k: (np.concatenate([p for p, _ in v]), np.concatenate([n for _, n in v])) for k, v in self.data.items()}


def oclusion(partes, sin, rayos=56, alcance=0.9):
    """AO por vértice con rayos (embree). `sin`: materiales que no dan sombra."""
    import trimesh
    from trimesh.ray.ray_pyembree import RayMeshIntersector
    P = np.concatenate([p for (n, m), (p, _) in partes.items() if m not in sin])
    suelo = np.array([[-3, 0, -4], [9, 0, 4], [9, 0, -4], [-3, 0, -4], [-3, 0, 4], [9, 0, 4]], float)
    P = np.concatenate([P, suelo])
    rt = RayMeshIntersector(trimesh.Trimesh(P, np.arange(len(P)).reshape(-1, 3), process=False))
    i = np.arange(rayos) + 0.5
    r, t = np.sqrt(i / rayos), i * 2.399963
    D = np.stack([r * np.cos(t), r * np.sin(t), np.sqrt(1 - i / rayos)], 1)
    out = {}
    for k, (p, n) in partes.items():
        q, inv = np.unique(np.round(np.hstack([p, n]), 3), axis=0, return_inverse=True)
        p0, n0 = q[:, :3], q[:, 3:] / np.maximum(np.linalg.norm(q[:, 3:], axis=1, keepdims=True), 1e-9)
        h = np.where(np.abs(n0[:, :1]) > 0.8, [[0, 1, 0]], [[1, 0, 0]])
        tx = np.cross(h, n0); tx /= np.linalg.norm(tx, axis=1, keepdims=True)
        ty = np.cross(n0, tx)
        acc = np.zeros(len(p0))
        for d in D:
            dirs = tx * d[0] + ty * d[1] + n0 * d[2]
            loc = p0 + n0 * 0.006
            hit, ray = rt.intersects_location(loc, dirs, multiple_hits=False)[:2]
            dist = np.full(len(p0), 1e9)
            dist[ray] = np.linalg.norm(hit - loc[ray], axis=1)
            acc += np.clip(dist / alcance, 0, 1) ** 0.6
        out[k] = (acc / rayos)[inv.reshape(-1)]
    return out


def glb(ruta, partes, ao, mats, nodos, centro):
    """Escribe un GLB indexado. nodos: {nombre: origen}."""
    bin_, views, acc, meshes, nn = bytearray(), [], [], [], []

    def add(arr, target, typ, ct, norm=False, mm=False):
        while len(bin_) % 4:
            bin_.append(0)
        views.append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': arr.nbytes, 'target': target})
        bin_.extend(arr.tobytes())
        a = {'bufferView': len(views) - 1, 'componentType': ct, 'count': len(arr), 'type': typ}
        if norm:
            a['normalized'] = True
        if mm:
            a['min'], a['max'] = arr.min(0).tolist(), arr.max(0).tolist()
        acc.append(a)
        return len(acc) - 1

    names = list(mats)
    for nodo, org in nodos.items():
        prims = []
        for (n, m), (p, nor) in partes.items():
            if n != nodo:
                continue
            tab = np.hstack([np.round(p - org, 5), np.round(nor, 3), np.round(ao[(n, m)][:, None], 2)])
            u, idx = np.unique(tab, axis=0, return_inverse=True)
            c = np.repeat((np.clip(u[:, 6:7], 0, 1) * 255).astype('u1'), 4, 1)
            c[:, 3] = 255
            nrm = u[:, 3:6] / np.maximum(np.linalg.norm(u[:, 3:6], axis=1, keepdims=True), 1e-9)
            prims.append({'attributes': {'POSITION': add(u[:, :3].astype('f4'), 34962, 'VEC3', 5126, mm=True),
                                         'NORMAL': add(nrm.astype('f4'), 34962, 'VEC3', 5126),
                                         'COLOR_0': add(c, 34962, 'VEC4', 5121, norm=True)},
                          'indices': add(idx.reshape(-1).astype('u4'), 34963, 'SCALAR', 5125), 'material': names.index(m)})
        meshes.append({'name': nodo, 'primitives': prims})
        nn.append({'name': nodo, 'mesh': len(meshes) - 1, 'translation': [0, 0, 0] if nodo in ('rueda', 'asiento') else (np.array(org) - centro).tolist()})
    js = {'asset': {'version': '2.0', 'generator': 'taxi-abdul/modelo3d'}, 'scene': 0, 'scenes': [{'nodes': list(range(len(nn)))}],
          'nodes': nn, 'meshes': meshes, 'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': len(bin_)}],
          'materials': [{'name': k, 'pbrMetallicRoughness': {'baseColorFactor': v, 'metallicFactor': 0, 'roughnessFactor': 0.5}} for k, v in mats.items()]}
    j = json.dumps(js).encode()
    j += b' ' * (-len(j) % 4)
    bin_.extend(b'\0' * (-len(bin_) % 4))
    with open(ruta, 'wb') as fh:
        fh.write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(bin_)))
        fh.write(struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(bin_), b'BIN\0') + bin_)


def texto(s, alto, centro, espejado=False):
    from matplotlib.font_manager import FontProperties
    from matplotlib.textpath import TextPath
    tp = TextPath((0, 0), s, size=1, prop=FontProperties(family='DejaVu Sans', weight='bold'))
    g = Polygon()
    for r in tp.to_polygons():
        if len(r) > 3:
            g = g.symmetric_difference(Polygon(r).buffer(0))
    x0, y0, x1, y1 = g.bounds
    k = alto / (y1 - y0)
    g = aff.translate(g, -(x0 + x1) / 2, -(y0 + y1) / 2)
    return aff.translate(aff.scale(g, -k if espejado else k, k, origin=(0, 0)), *centro)
