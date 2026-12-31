#!/bin/sh
# Regenera el modelo y lo deja comprimido en src/van3d/furgo.bin (GLB con meshopt y gzip).
set -e
cd "$(dirname "$0")"
"${PYTHON:-python3}" generar.py v.glb
npx --yes "${GLTF:-@gltf-transform/cli}" optimize v.glb v.min.glb --compress meshopt --simplify false --join false --flatten false --instance false --palette false --texture-compress false
gzip -9 -n -c v.min.glb > ../src/van3d/furgo.bin
