"""python modelo3d/generar.py salida.glb"""
import sys
import time
import numpy as np
from carroceria import AXLE_F, AXLE_R
from util import Modelo, glb, oclusion
import exterior
import interior

t = time.time()
M = Modelo()
exterior.construir(M)
interior.construir(M)
partes = M.juntar()
CRISTAL = {'luna', 'parabrisas', 'lente'}
# color distinto por material: si no, gltf-transform los funde en uno
mats = {m: [round(0.2 + 0.015 * i, 3), 0.5, 0.5, 1] for i, m in enumerate(dict.fromkeys(m for (_, m) in partes))}
# la rueda se calcula aparte, en el origen
veh = {k: v for k, v in partes.items() if k[0] not in ('rueda', 'asiento')}
rue = {k: (p + [0, 2, 0], n) for k, (p, n) in partes.items() if k[0] == 'rueda'}
# los asientos dan sombra en el habitáculo aunque se guarden una sola vez
for i, (x, z) in enumerate(interior.ASIENTOS):
    for (n, m), (p, nor) in partes.items():
        if n == 'asiento':
            veh[(f'_as{i}', m)] = (p + [x, 0.40, z], nor)
ao = oclusion(veh, CRISTAL)
mats_as = [m for (n, m) in partes if n == 'asiento']
for m in mats_as:  # media de las ocho plazas
    ao[('asiento', m)] = np.mean([ao.pop((f'_as{i}', m)) for i in range(len(interior.ASIENTOS))], axis=0)
ao.update(oclusion(rue, CRISTAL, alcance=0.25))
nodos = {n: np.zeros(3) for (n, _) in partes}
nodos['puerta_i'] = np.array([1.43, 0.9, 0.95])
nodos['puerta_d'] = np.array([1.43, 0.9, -0.95])
nodos['porton'] = np.array([5.0, 1.86, 0.0])
centro = np.array([(AXLE_F + AXLE_R) / 2, 0, 0])
glb(sys.argv[1], partes, ao, mats, nodos, centro)
nt = {k: len(p) // 3 for k, (p, _) in partes.items()}
print(sum(nt.values()), 'triángulos', round(time.time() - t, 1), 's')
if '-v' in sys.argv:
    print(sorted(nt.items(), key=lambda i: -i[1])[:14])
