"""Forma de la carrocería como función de distancia (SDF).

Ejes en metros: x = del morro (0) a la zaga (5,25), y = alto, z = ancho (+z, lado del conductor).
La forma es la intersección redondeada de tres siluetas: perfil, planta y frente.
"""
import numpy as np
import shapely
from scipy.interpolate import splev, splprep
from scipy.ndimage import map_coordinates
from shapely.geometry import Polygon
from skimage.measure import marching_cubes
import manifold3d as mf

L, W, H = 5.253, 1.997, 1.99
AXLE_F, AXLE_R, R_WHEEL = 0.955, 4.228, 0.358


def spline(pts, n=240, s=0.0):
    p = np.array(pts, float)
    tck, _ = splprep(p.T, s=s, k=3)
    return np.array(splev(np.linspace(0, 1, n), tck)).T


# Perfil: una sola curva del parachoques al techo.
_top = spline([(0.055, 0.30), (0.012, 0.45), (0.0, 0.62), (0.025, 0.80), (0.10, 0.955), (0.27, 1.075), (0.55, 1.19),
               (0.87, 1.325), (1.25, 1.52), (1.65, 1.715), (2.02, 1.86), (2.45, 1.945), (3.0, 1.982), (3.7, 1.985),
               (4.4, 1.965), (4.95, 1.925), (5.06, 1.90)])
_back = spline([(5.06, 1.90), (5.115, 1.80), (5.165, 1.55), (5.205, 1.25), (5.235, 0.95), (5.25, 0.70), (5.245, 0.45), (5.19, 0.27)], 120)
PERFIL = Polygon(np.vstack([_top, _back, [(5.12, 0.215), (0.12, 0.205)]])).buffer(0)

_p = spline([(0.0, 0.0), (0.012, 0.25), (0.05, 0.47), (0.13, 0.66), (0.28, 0.82), (0.52, 0.925), (0.85, 0.978), (1.4, 0.996),
             (2.6, 0.9985), (3.9, 0.997), (4.6, 0.982), (4.95, 0.952), (5.12, 0.90), (5.205, 0.80), (5.24, 0.60), (5.252, 0.3), (5.253, 0.0)], 300)
PLANTA = Polygon(np.vstack([_p, _p[::-1] * [1, -1]])).buffer(0)

_f = spline([(0.90, 0.20), (0.945, 0.32), (0.985, 0.55), (0.9985, 0.78), (0.990, 1.0), (0.960, 1.25), (0.905, 1.52), (0.835, 1.78), (0.785, 1.93), (0.75, 2.06)], 160)
FRENTE = Polygon(np.vstack([_f, _f[::-1] * [-1, 1]])).buffer(0)

RES = 0.01


def _grid(poly, lo, hi):
    xs = np.arange(lo[0], hi[0], RES)
    ys = np.arange(lo[1], hi[1], RES)
    X, Y = np.meshgrid(xs, ys, indexing='ij')
    pts = shapely.points(X.ravel(), Y.ravel())
    ring = poly.exterior
    shapely.prepare(poly)
    d = shapely.distance(pts, ring)
    d[shapely.contains(poly, pts)] *= -1
    return d.reshape(X.shape), np.array(lo)


_G = [_grid(PERFIL, (-0.25, -0.05), (5.5, 2.25)), _grid(PLANTA, (-0.25, -1.25), (5.5, 1.25)), _grid(FRENTE, (-1.25, -0.05), (1.25, 2.25))]


def _s(k, a, b):
    g, lo = _G[k]
    return map_coordinates(g, [(a - lo[0]) / RES, (b - lo[1]) / RES], order=1, mode='nearest')


def sdf(p):
    """Distancia con signo a la carrocería. p: (n, 3)."""
    x, y, z = p.T
    a, b, c = _s(0, x, y), _s(1, x, z), _s(2, z, y)
    # radio de redondeo: más generoso en el morro, más vivo en la zaga
    r = 0.085 + 0.055 * np.clip(1 - x / 1.0, 0, 1)
    q = np.stack([a, b, c]) + r
    return np.minimum(q.max(0), 0) + np.sqrt((np.maximum(q, 0) ** 2).sum(0)) - r


def grad(p, e=0.012):
    g = np.stack([sdf(p + np.eye(3)[i] * e) - sdf(p - np.eye(3)[i] * e) for i in range(3)], 1)
    return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)


_vol = None


def capa(off, tol=0.0006):
    """Sólido {sdf < off} como malla cerrada."""
    global _vol
    h = 0.025
    lo = np.array([-0.15, 0.05, -1.15])
    n = (np.array([5.45, 2.15, 1.15]) - lo) / h
    n = n.astype(int)
    if _vol is None:
        ax = [lo[i] + h * np.arange(n[i]) for i in range(3)]
        G = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3)
        _vol = sdf(G).reshape(n)
    v, f, _, _ = marching_cubes(_vol, off)
    v = v * h + lo
    for _ in range(4):
        v -= grad(v) * (sdf(v) - off)[:, None]
    m = mf.Manifold(mf.Mesh(v.astype('f4'), f.astype('u4')))
    if m.volume() < 0:
        m = mf.Manifold(mf.Mesh(v.astype('f4'), f[:, ::-1].astype('u4')))
    return m.simplify(tol)
