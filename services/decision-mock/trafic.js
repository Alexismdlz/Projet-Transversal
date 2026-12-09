"use strict";
/**
 * État du trafic temps réel de la Métropole de Lyon (data.grandlyon.com, couche pvo_patrimoine_voirie.pvotrafic).
 *
 * Le service WFS exige un compte data.grandlyon.com (authentification Basic) : GRANDLYON_USER / GRANDLYON_PASSWORD.
 * Les identifiants restent ici, côté serveur ; le navigateur lit GET /api/trafic.
 * Sans identifiants, le module reste inactif et le front affiche la couche trafic de Mapbox à la place.
 */

const env = (k, d) => (process.env[k] ? process.env[k] : d);
const USER = env("GRANDLYON_USER", "");
const PASSWORD = env("GRANDLYON_PASSWORD", "");
const PERIODE_MS = +env("TRAFIC_PERIODE_S", 60) * 1000;
const URL_WFS = "https://download.data.grandlyon.com/wfs/rdata?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature" +
  "&TYPENAMES=metropole-de-lyon:pvo_patrimoine_voirie.pvotrafic&OUTPUTFORMAT=application/json&SRSNAME=EPSG:4326" +
  "&PROPERTYNAME=etat,vitesse,libelle,longueur,est_a_jour,the_geom";

/** Code « etat » du Grand Lyon -> niveau. V(ert) fluide, O(range) dense, R(ouge) saturé, N(oir) bloqué. */
function niveau(etat) {
  const e = String(etat ?? "").trim().toUpperCase();
  if (!e) return "inconnu";
  if (e.startsWith("V") || e.startsWith("F")) return "fluide";
  if (e.startsWith("O") || e.startsWith("D") || e.startsWith("J")) return "dense";
  if (e.startsWith("R") || e.startsWith("S")) return "sature";
  if (e.startsWith("N") || e.startsWith("B") || e.startsWith("C")) return "bloque";
  return "inconnu";
}

// Pénalité ajoutée au temps de trajet (s par mètre parcouru dans le tronçon), en plus du trafic Mapbox.
const PENALITE = { dense: 0.04, sature: 0.12, bloque: 0.35 };

let etat = { type: "FeatureCollection", source: "indisponible", miseAJour: null, features: [] };
let grille = new Map(); // case de ~500 m -> tronçons ralentis qui la traversent
const CASE = 0.005;
const cle = (lng, lat) => `${Math.floor(lng / CASE)}:${Math.floor(lat / CASE)}`;

function indexer(features) {
  const g = new Map();
  for (const f of features) {
    if (!PENALITE[f.properties.niveau]) continue;
    const cases = new Set(f.geometry.coordinates.map(([x, y]) => cle(x, y)));
    for (const c of cases) {
      if (!g.has(c)) g.set(c, []);
      g.get(c).push(f);
    }
  }
  return g;
}

async function rafraichir() {
  try {
    const rep = await fetch(URL_WFS, {
      headers: { Authorization: `Basic ${Buffer.from(`${USER}:${PASSWORD}`).toString("base64")}` },
      signal: AbortSignal.timeout(20000),
    });
    if (!rep.ok) throw new Error(`HTTP ${rep.status}`);
    const d = await rep.json();
    const features = [];
    const codes = new Map();
    for (const f of d.features || []) {
      const p = f.properties || {};
      if (p.est_a_jour === false) continue;
      const lignes = f.geometry?.type === "MultiLineString" ? f.geometry.coordinates
        : f.geometry?.type === "LineString" ? [f.geometry.coordinates] : [];
      const n = niveau(p.etat);
      codes.set(p.etat, (codes.get(p.etat) || 0) + 1);
      for (const coords of lignes) {
        features.push({ type: "Feature", geometry: { type: "LineString", coordinates: coords.map(([x, y]) => [+x.toFixed(5), +y.toFixed(5)]) },
          properties: { niveau: n, vitesse: p.vitesse != null && p.vitesse !== "" ? +p.vitesse : null, libelle: p.libelle || "" } });
      }
    }
    etat = { type: "FeatureCollection", source: "grandlyon", miseAJour: new Date().toISOString(), features };
    grille = indexer(features);
    console.log(`[trafic] ${features.length} tronçons Grand Lyon, codes « etat » : ${JSON.stringify(Object.fromEntries(codes))}`);
  } catch (e) {
    console.warn(`[trafic] Grand Lyon indisponible (${e.message})`);
  }
}

/**
 * Pénalité de trafic (s) et longueur en bouchon (m) le long d'un tracé [[lng, lat]...] :
 * chaque segment du tracé est comparé aux tronçons ralentis de sa case de grille.
 */
function evaluer(coords) {
  if (!grille.size) return { penaliteS: 0, bouchonsM: 0 };
  let penaliteS = 0;
  let bouchonsM = 0;
  for (let k = 1; k < coords.length; k++) {
    const [x1, y1] = coords[k - 1];
    const [x2, y2] = coords[k];
    const kx = 111320 * Math.cos((y1 * Math.PI) / 180);
    const longueur = Math.hypot((x2 - x1) * kx, (y2 - y1) * 110540);
    const milieu = [(x1 + x2) / 2, (y1 + y2) / 2];
    const proches = grille.get(cle(...milieu));
    if (!proches) continue;
    // le segment est « dans » un tronçon ralenti si son milieu est à moins de 25 m de ce tronçon
    let pire = null;
    for (const f of proches) {
      if (pres(milieu, f.geometry.coordinates, 25, kx) && (!pire || PENALITE[f.properties.niveau] > PENALITE[pire])) pire = f.properties.niveau;
    }
    if (pire) {
      penaliteS += longueur * PENALITE[pire];
      bouchonsM += longueur;
    }
  }
  return { penaliteS: Math.round(penaliteS), bouchonsM: Math.round(bouchonsM) };
}

function pres([px, py], ligne, seuilM, kx) {
  for (let k = 1; k < ligne.length; k++) {
    const ax = (ligne[k - 1][0] - px) * kx, ay = (ligne[k - 1][1] - py) * 110540;
    const bx = (ligne[k][0] - px) * kx, by = (ligne[k][1] - py) * 110540;
    const dx = bx - ax, dy = by - ay;
    const l2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2));
    if (Math.hypot(ax + t * dx, ay + t * dy) <= seuilM) return true;
  }
  return false;
}

function demarrer() {
  if (!USER || !PASSWORD) {
    console.log("[trafic] GRANDLYON_USER / GRANDLYON_PASSWORD absents : trafic Grand Lyon désactivé");
    return;
  }
  rafraichir();
  setInterval(rafraichir, PERIODE_MS);
}

module.exports = { demarrer, evaluer, etat: () => etat };
