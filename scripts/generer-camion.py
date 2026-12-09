"""Génère le modèle 3D du camion de pompier (glTF binaire) affiché sur les cartes.

    python scripts/generer-camion.py

Écrit services/commun/web/modeles/camion-pompier.glb. Pas de dépendance : uniquement la bibliothèque standard.
Repère glTF : X = largeur (droite), Y = haut, Z = avant du véhicule. Unités : mètres.
"""
import json
import math
import struct
from pathlib import Path

SORTIE = Path(__file__).resolve().parent.parent / "services/commun/web/modeles/camion-pompier.glb"


def lineaire(hexa):
    """Couleur sRGB '#rrggbb' -> facteurs linéaires attendus par glTF."""
    def c(v):
        v /= 255
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return [round(c(int(hexa[i:i + 2], 16)), 4) for i in (1, 3, 5)] + [1.0]


MATIERES = {
    "rouge": dict(couleur="#d0141c", metal=0.1, rugosite=0.45),
    "blanc": dict(couleur="#f4f4f2", metal=0.0, rugosite=0.5),
    "vitre": dict(couleur="#1b2633", metal=0.4, rugosite=0.12),
    "alu": dict(couleur="#a9aeb6", metal=0.7, rugosite=0.35),
    "noir": dict(couleur="#1c1c1e", metal=0.0, rugosite=0.85),
    "phare": dict(couleur="#fff6d8", metal=0.0, rugosite=0.2),
    "bleu": dict(couleur="#1f6fff", metal=0.0, rugosite=0.3),
}

pieces = {nom: {"pos": [], "nor": [], "idx": []} for nom in MATIERES}


def ajouter_face(m, coins, normale):
    p = pieces[m]
    base = len(p["pos"])
    p["pos"] += coins
    p["nor"] += [normale] * 4
    p["idx"] += [base, base + 1, base + 2, base, base + 2, base + 3]


def boite(m, x0, x1, y0, y1, z0, z1):
    """Pavé aligné sur les axes (faces orientées vers l'extérieur, sens trigonométrique)."""
    ajouter_face(m, [(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)], (1, 0, 0))
    ajouter_face(m, [(x0, y0, z1), (x0, y1, z1), (x0, y1, z0), (x0, y0, z0)], (-1, 0, 0))
    ajouter_face(m, [(x0, y1, z0), (x0, y1, z1), (x1, y1, z1), (x1, y1, z0)], (0, 1, 0))
    ajouter_face(m, [(x0, y0, z1), (x0, y0, z0), (x1, y0, z0), (x1, y0, z1)], (0, -1, 0))
    ajouter_face(m, [(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], (0, 0, 1))
    ajouter_face(m, [(x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0)], (0, 0, -1))


def roue(m, cx, cy, cz, rayon, largeur, cotes=14):
    """Cylindre d'axe X."""
    p = pieces[m]
    x0, x1 = cx - largeur / 2, cx + largeur / 2
    angles = [2 * math.pi * k / cotes for k in range(cotes)]
    pts = [(cy + rayon * math.cos(a), cz + rayon * math.sin(a)) for a in angles]
    for k in range(cotes):
        (ya, za), (yb, zb) = pts[k], pts[(k + 1) % cotes]
        am = (angles[k] + angles[(k + 1) % cotes] + (2 * math.pi if k == cotes - 1 else 0)) / 2
        n = (0, math.cos(am), math.sin(am))
        ajouter_face(m, [(x0, ya, za), (x0, yb, zb), (x1, yb, zb), (x1, ya, za)], n)
    for x, n, sens in ((x0, (-1, 0, 0), -1), (x1, (1, 0, 0), 1)):
        base = len(p["pos"])
        p["pos"].append((x, cy, cz))
        p["nor"].append(n)
        for y, z in pts:
            p["pos"].append((x, y, z))
            p["nor"].append(n)
        for k in range(cotes):
            a, b = base + 1 + k, base + 1 + (k + 1) % cotes
            p["idx"] += [base, a, b] if sens > 0 else [base, b, a]


# ------------------------------------------------------------------ le camion (≈ 8,6 m × 2,5 m)
L = 1.25
boite("noir", -1.0, 1.0, 0.35, 0.78, -4.1, 3.9)            # châssis
boite("rouge", -L, L, 0.75, 3.0, -4.2, 1.55)               # caisse
boite("rouge", -L, L, 0.75, 3.1, 1.6, 4.0)                 # cabine
boite("blanc", -1.2, 1.2, 3.1, 3.16, 1.65, 3.95)           # toit de cabine
boite("noir", -L, L, 0.75, 3.0, 1.55, 1.6)                 # jointure cabine / caisse
boite("blanc", -L - 0.02, L + 0.02, 1.32, 1.52, -4.2, 4.0)  # bande latérale
boite("alu", -L - 0.02, L + 0.02, 1.62, 2.88, -3.95, 1.35)  # rideaux des coffres
for z in (-2.55, -1.2):                                     # séparations des coffres
    boite("rouge", -L - 0.03, L + 0.03, 1.62, 2.88, z - 0.05, z + 0.05)
boite("vitre", -1.12, 1.12, 2.0, 2.95, 3.99, 4.04)          # pare-brise
boite("vitre", -L - 0.02, L + 0.02, 2.05, 2.9, 2.45, 3.7)   # vitres latérales
boite("alu", -L, L, 0.5, 0.82, 4.0, 4.22)                   # pare-chocs
boite("phare", 0.78, 1.08, 1.0, 1.25, 4.0, 4.06)           # phares
boite("phare", -1.08, -0.78, 1.0, 1.25, 4.0, 4.06)
boite("bleu", -0.9, 0.9, 3.16, 3.32, 3.25, 3.6)            # gyrophare
# échelle sur le toit
for x in (-0.7, 0.6):
    boite("alu", x, x + 0.1, 3.02, 3.18, -4.45, 3.1)
z = -4.3
while z < 3.0:
    boite("alu", -0.6, 0.6, 3.08, 3.13, z - 0.03, z + 0.03)
    z += 0.42
# roues
for zr in (2.75, -1.55, -2.85):
    for s in (-1, 1):
        roue("noir", s * 1.08, 0.5, zr, 0.5, 0.42)


# ------------------------------------------------------------------ écriture glTF binaire
# Une seule primitive (couleurs par sommet, un seul matériau) : un appel de dessin par camion au lieu
# d'un par matériau. C'est ce qui coûte le plus quand Mapbox affiche des dizaines de modèles.
binaire = bytearray()
vues, accesseurs = [], []


def bloc(donnees, cible):
    while len(binaire) % 4:
        binaire.append(0)
    vues.append({"buffer": 0, "byteOffset": len(binaire), "byteLength": len(donnees), "target": cible})
    binaire.extend(donnees)
    return len(vues) - 1


tout_pos, tout_nor, tout_coul, tout_idx = [], [], [], []
for nom, p in pieces.items():
    base = len(tout_pos)
    coul = lineaire(MATIERES[nom]["couleur"])
    tout_pos += p["pos"]
    tout_nor += p["nor"]
    tout_coul += [coul] * len(p["pos"])
    tout_idx += [base + i for i in p["idx"]]

pos = b"".join(struct.pack("<3f", *v) for v in tout_pos)
nor = b"".join(struct.pack("<3f", *n) for n in tout_nor)
coul = b"".join(struct.pack("<4f", *c) for c in tout_coul)
idx = b"".join(struct.pack("<H", i) for i in tout_idx)
mins = [min(v[k] for v in tout_pos) for k in range(3)]
maxs = [max(v[k] for v in tout_pos) for k in range(3)]
accesseurs.append({"bufferView": bloc(pos, 34962), "componentType": 5126, "count": len(tout_pos), "type": "VEC3", "min": mins, "max": maxs})
accesseurs.append({"bufferView": bloc(nor, 34962), "componentType": 5126, "count": len(tout_nor), "type": "VEC3"})
accesseurs.append({"bufferView": bloc(coul, 34962), "componentType": 5126, "count": len(tout_coul), "type": "VEC4"})
accesseurs.append({"bufferView": bloc(idx, 34963), "componentType": 5123, "count": len(tout_idx), "type": "SCALAR"})
primitives = [{"attributes": {"POSITION": 0, "NORMAL": 1, "COLOR_0": 2}, "indices": 3, "material": 0}]
materiaux = [{"name": "camion", "pbrMetallicRoughness": {"baseColorFactor": [1, 1, 1, 1], "metallicFactor": 0.15, "roughnessFactor": 0.5}}]

while len(binaire) % 4:
    binaire.append(0)
gltf = {
    "asset": {"version": "2.0", "generator": "SDMIS scripts/generer-camion.py"},
    "scene": 0, "scenes": [{"nodes": [0]}],
    "nodes": [{"name": "camion-pompier", "mesh": 0}],
    "meshes": [{"name": "camion-pompier", "primitives": primitives}],
    "materials": materiaux, "accessors": accesseurs, "bufferViews": vues,
    "buffers": [{"byteLength": len(binaire)}],
}
texte = json.dumps(gltf, separators=(",", ":")).encode()
texte += b" " * (-len(texte) % 4)
glb = struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(texte) + 8 + len(binaire))
glb += struct.pack("<II", len(texte), 0x4E4F534A) + texte
glb += struct.pack("<II", len(binaire), 0x004E4942) + bytes(binaire)
SORTIE.parent.mkdir(parents=True, exist_ok=True)
SORTIE.write_bytes(glb)
print(f"{SORTIE} : {len(glb) / 1024:.1f} Ko, {sum(len(p['idx']) // 3 for p in pieces.values())} triangles")
