#!/usr/bin/env python3
"""Sube a Google Play: la versión, la ficha y las imágenes. Sin dependencias.

   TOKEN  permiso temporal que da Google a este repositorio (no hay claves guardadas)
   uso    sube.py [--aab f.aab --pista internal --estado draft --notas notas.txt] [--ficha carpeta] [--activa]

Todo va en una sola «edición»: o entra entero o no entra nada."""
import argparse, json, os, sys, urllib.request, urllib.error, glob

P = "com.roblesgg.split"
API = "https://androidpublisher.googleapis.com/%sandroidpublisher/v3/applications/" + P + "/edits"

def pide(metodo, ruta, datos=None, tipo="application/json", sube=False):
    u = API % ("upload/" if sube else "") + ruta
    if datos is not None and tipo == "application/json":
        datos = json.dumps(datos).encode()
    r = urllib.request.Request(u, data=datos, method=metodo, headers={"Authorization": "Bearer " + os.environ["TOKEN"], "Content-Type": tipo})
    try:
        with urllib.request.urlopen(r, timeout=600) as f:
            t = f.read()
            return json.loads(t) if t else {}
    except urllib.error.HTTPError as e:
        print("::error::Google Play dice %s en %s %s: %s" % (e.code, metodo, ruta, e.read().decode()[:900])); sys.exit(1)

a = argparse.ArgumentParser()
a.add_argument("--aab"); a.add_argument("--pista", default="internal"); a.add_argument("--estado", default="draft")
a.add_argument("--notas"); a.add_argument("--nombre", default=""); a.add_argument("--ficha")
a.add_argument("--activa", action="store_true", help="pone en marcha la versión que esté en borrador en la prueba interna")
o = a.parse_args()

e = "/" + pide("POST", "", {})["id"]
if o.aab:
    v = pide("POST", e + "/bundles?uploadType=media", open(o.aab, "rb").read(), "application/octet-stream", True)["versionCode"]
    print("versión subida:", v)
    r = {"versionCodes": [str(v)], "status": o.estado, "name": o.nombre or str(v)}
    if o.notas and os.path.exists(o.notas):
        r["releaseNotes"] = [{"language": "es-ES", "text": open(o.notas, encoding="utf8").read().strip()[:500]}]
    print(json.dumps(pide("PUT", e + "/tracks/" + o.pista, {"track": o.pista, "releases": [r]}), ensure_ascii=False))
if o.ficha:
    f = lambda n: open(os.path.join(o.ficha, n), encoding="utf8").read().strip()
    d = {"language": "es-ES", "title": f("titulo.txt"), "shortDescription": f("corta.txt"), "fullDescription": f("larga.txt")}
    for k, n in (("title", 30), ("shortDescription", 80), ("fullDescription", 4000)):
        if len(d[k]) > n: print("::error::%s pasa de %d letras" % (k, n)); sys.exit(1)
    pide("PUT", e + "/listings/es-ES", d)
    for clase in ("icon", "featureGraphic", "phoneScreenshots"):
        l = sorted(x for x in glob.glob(os.path.join(o.ficha, clase, "*")) if x.endswith((".png", ".jpg")))
        if not l: continue
        pide("DELETE", e + "/listings/es-ES/" + clase)
        for x in l:
            pide("POST", e + "/listings/es-ES/" + clase + "?uploadType=media", open(x, "rb").read(), "image/png" if x.endswith("png") else "image/jpeg", True)
        print(clase, len(l))
if o.activa:
    t = pide("GET", e + "/tracks/internal")
    print("como está:", json.dumps(t, ensure_ascii=False))
    l = [r for r in t.get("releases", []) if r.get("status") == "draft"]
    if not l: print("NADA EN BORRADOR"); sys.exit(0)
    l[0]["status"] = "completed"
    pide("PUT", e + "/tracks/internal", {"track": "internal", "releases": [l[0]]})
pide("POST", e + ":commit")
print("GUARDADO EN GOOGLE PLAY")
