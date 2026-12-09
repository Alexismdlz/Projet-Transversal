"use strict";
/**
 * Mock du service « Décision Java » — v1
 *
 * Rejoue le diagramme docs/Sequence_SDMIS.png de bout en bout :
 *   simulation d'incidents -> pré-affectation -> validation QG -> ordre de mission
 *   -> réponse radio (refus sous 10 s => réaffectation) -> positions GPS
 *   -> sur place -> baisse d'intensité -> fin d'intervention.
 * Les véhicules roulent sur de vrais itinéraires routiers (API Directions de Mapbox, trafic en direct),
 * départagés par l'état du trafic de la Métropole de Lyon (trafic.js), ou en ligne droite sans token.
 * Le moyen proposé est le plus rapide en temps de trajet (API Matrix de Mapbox), pas le plus proche.
 * L'état est diffusé aux web apps en SSE (GET /api/events).
 *
 * Il est remplaçable par le vrai service Java : même contrat (docs/api.md)
 * et même alias réseau « decision » sur projet_net.
 * Aucune dépendance npm.
 */
const http = require("http");
const { ZONE, ZONE_SIMULATION, CASERNES, VEHICULES, TYPES } = require("./data");
const trafic = require("./trafic");

const env = (k, d) => (process.env[k] ? process.env[k] : d);
const PORT = +env("PORT", 8080);
const TICK_MS = +env("TICK_MS", 1000);
const INCIDENT_TOUTES_S = +env("INCIDENT_TOUTES_S", 40);
const MAX_INCIDENTS_ACTIFS = +env("MAX_INCIDENTS_ACTIFS", 8);
const VITESSE_KMH = +env("VITESSE_KMH", 60);
const FACTEUR_SIM = +env("FACTEUR_SIM", 4); // accélère les trajets
const DELAI_REFUS_S = +env("DELAI_REFUS_S", 10);
const DELAI_FIN_AUTO_S = +env("DELAI_FIN_AUTO_S", 30);
const AUTH_REQUISE = env("AUTH_REQUISE", "true") !== "false";
const MAPBOX_TOKEN = env("MAPBOX_TOKEN", ""); // itinéraires routiers et temps de trajet ; vide => ligne droite
const MAX_CANDIDATS = 9; // l'API Matrix « driving-traffic » accepte 10 points : 9 véhicules + l'incident
// utilisateur Keycloak -> véhicule qu'il équipe (en prod : lecture BDD « équipe »)
const AFFECTATIONS = Object.fromEntries(
  env("TERRAIN_AFFECTATIONS", "terrain1:VSAV-CONF,terrain2:FPT-CORN,chef:VSAV-CORN")
    .split(",")
    .map((s) => s.split(":").map((x) => x.trim()))
    .filter((p) => p.length === 2 && p[0] && p[1])
);
const ROLE_QG = "operateur_qg";
const ROLE_TERRAIN = "equipe_terrain";
const PILOTES = new Set(Object.values(AFFECTATIONS)); // véhicules pilotés par une tablette humaine

// ----------------------------------------------------------------- état
const casernes = new Map(CASERNES.map((c) => [c.id, c]));
const vehicules = new Map(
  VEHICULES.map((v) => {
    const c = casernes.get(v.caserneId);
    return [v.id, { ...v, lng: c.lng, lat: c.lat, statut: "disponible", incidentId: null,
                    reponseAvant: null, finAvant: null, pilote: PILOTES.has(v.id), cap: 0, etape: null }];
  })
);
const incidents = new Map();
const itineraires = new Map(); // vehiculeId -> { vehiculeId, vers, coordinates, distanceKm, dureeS }
const calculs = new Map(); // vehiculeId -> n° du calcul d'itinéraire en cours (ignore les réponses périmées)
let seqCalcul = 0;
const journal = [];
let seqIncident = 0;
let seqJournal = 0;

// ----------------------------------------------------------------- utilitaires
const maintenant = () => Date.now();
const iso = (t) => new Date(t).toISOString();
const arrondi = (x, n = 5) => +x.toFixed(n);
const erreur = (status, message) => Object.assign(new Error(message), { status });

function distanceKm(a, b) {
  const rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** Cap de a vers b en degrés (0 = nord, sens horaire). */
function cap(a, b) {
  const rad = (x) => (x * Math.PI) / 180;
  const y = Math.sin(rad(b.lng - a.lng)) * Math.cos(rad(b.lat));
  const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lng - a.lng));
  return Math.round(((Math.atan2(y, x) * 180) / Math.PI + 360) % 360);
}

// ----------------------------------------------------------------- itinéraires
const cacheRoutes = new Map();

/** Index du point de coords le plus proche de pos, en cherchant à partir de debut. */
function indexProche(coords, pos, debut) {
  let meilleur = debut;
  let dmin = Infinity;
  for (let k = debut; k < coords.length; k++) {
    const d = distanceKm({ lng: coords[k][0], lat: coords[k][1] }, { lng: pos[0], lat: pos[1] });
    if (d < dmin) { dmin = d; meilleur = k; }
  }
  return meilleur;
}

/** Manœuvres de guidage d'une route Directions, rattachées à un index du tracé. */
function manoeuvres(route, coords) {
  const liste = [];
  let debut = 0;
  for (const st of route.legs?.[0]?.steps || []) {
    const m = st.maneuver || {};
    if (!m.location) continue;
    debut = indexProche(coords, m.location, debut);
    liste.push({ point: debut, type: m.type, modifier: m.modifier || null, instruction: m.instruction || "", rue: st.name || "" });
  }
  return liste;
}

/**
 * Trajet routier de a vers b : profil « driving-traffic » (trafic en direct de Mapbox) avec alternatives,
 * départagées par les bouchons relevés par la Métropole de Lyon. Ligne droite en secours.
 */
async function trajet(a, b) {
  const cle = [a.lng, a.lat, b.lng, b.lat].map((x) => x.toFixed(4)).join(",");
  const cache = cacheRoutes.get(cle);
  if (cache && Date.now() - cache.t < 120000) return cache.r; // le trafic change : cache court
  let r = null;
  if (MAPBOX_TOKEN) {
    try {
      const url = `https://api.mapbox.com/directions/v5/mapbox/driving-traffic/${a.lng},${a.lat};${b.lng},${b.lat}` +
        `?geometries=geojson&overview=full&alternatives=true&steps=true&language=fr&access_token=${MAPBOX_TOKEN}`;
      const rep = await fetch(url, { signal: AbortSignal.timeout(6000) });
      const routes = rep.ok ? (await rep.json()).routes || [] : [];
      if (!routes.length) console.warn(`Directions : réponse ${rep.status}, ligne droite utilisée`);
      for (const route of routes) {
        const coords = route.geometry.coordinates.map(([x, y]) => [arrondi(x), arrondi(y)]);
        const t = trafic.evaluer(coords);
        const candidat = {
          coordinates: coords, distanceKm: arrondi(route.distance / 1000, 2),
          dureeS: Math.round(route.duration + t.penaliteS), bouchonsM: t.bouchonsM, manoeuvres: manoeuvres(route, coords),
        };
        if (!r || candidat.dureeS < r.dureeS) r = candidat;
      }
      if (routes.length > 1) console.log(`Itinéraire : ${routes.length} variantes, retenue ${Math.round(r.dureeS / 60)} min (${r.bouchonsM} m de bouchons)`);
    } catch (e) {
      console.warn(`Directions indisponible (${e.message}), ligne droite utilisée`);
    }
  }
  if (!r) r = { coordinates: [], distanceKm: arrondi(distanceKm(a, b), 2), dureeS: Math.round((distanceKm(a, b) / VITESSE_KMH) * 3600), bouchonsM: 0, manoeuvres: [] };
  // le tracé part exactement du véhicule et finit exactement sur la cible (les index de manœuvre suivent)
  r.coordinates = [[a.lng, a.lat], ...r.coordinates, [b.lng, b.lat]];
  r.manoeuvres = r.manoeuvres.map((m) => ({ ...m, point: m.point + 1 }));
  if (cacheRoutes.size > 500) cacheRoutes.clear();
  cacheRoutes.set(cle, { t: Date.now(), r });
  return r;
}

/** Temps de trajet routier (trafic en direct) de chaque véhicule vers la cible : Map id -> { dureeS, distanceKm }. */
async function tempsDeTrajet(vs, cible) {
  const res = new Map();
  if (!MAPBOX_TOKEN || !vs.length) return res;
  try {
    const coords = [...vs, cible].map((o) => `${o.lng},${o.lat}`).join(";");
    const url = `https://api.mapbox.com/directions-matrix/v1/mapbox/driving-traffic/${coords}` +
      `?sources=${vs.map((_, k) => k).join(";")}&destinations=${vs.length}&annotations=duration,distance&access_token=${MAPBOX_TOKEN}`;
    const rep = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!rep.ok) throw new Error(`HTTP ${rep.status}`);
    const d = await rep.json();
    vs.forEach((v, k) => {
      const duree = d.durations?.[k]?.[0];
      if (duree != null) res.set(v.id, { dureeS: Math.round(duree), distanceKm: arrondi((d.distances?.[k]?.[0] ?? 0) / 1000, 2) });
    });
  } catch (e) {
    console.warn(`Matrix indisponible (${e.message}) : classement à vol d'oiseau`);
  }
  return res;
}

/** Lance le calcul de l'itinéraire de v vers cible ; le véhicule attend sur place pendant le calcul. */
function planifier(v, cible, vers) {
  const n = ++seqCalcul;
  calculs.set(v.id, n);
  trajet(v, cible).then((r) => {
    if (calculs.get(v.id) !== n) return; // mission changée entre-temps
    calculs.delete(v.id);
    const it = { vehiculeId: v.id, vers, ...r, coordinates: r.coordinates.map((c) => [...c]) };
    it.coordinates[0] = [v.lng, v.lat];
    itineraires.set(v.id, it);
    v.etape = 1;
    diffuser("itineraire", it);
    majVehicule(v);
  });
}

function effacerItineraire(v) {
  calculs.delete(v.id);
  v.etape = null;
  if (itineraires.delete(v.id)) diffuser("itineraire", { vehiculeId: v.id, vers: null, coordinates: null, distanceKm: 0, dureeS: 0 });
}

/**
 * Fait rouler v vers cible le long de son itinéraire (km parcourus à ce tick).
 * Retourne true à l'arrivée. Sans itinéraire prêt, lance son calcul et attend.
 */
function rouler(v, cible, vers, km) {
  const it = itineraires.get(v.id);
  if (!it || it.vers !== vers) {
    if (!calculs.has(v.id)) { effacerItineraire(v); planifier(v, cible, vers); }
    return false;
  }
  const pts = it.coordinates;
  while (km > 0 && v.etape < pts.length) {
    const [lng, lat] = pts[v.etape];
    const d = distanceKm(v, { lng, lat });
    if (d > 0.0005) v.cap = cap(v, { lng, lat });
    if (d <= km) { v.lng = lng; v.lat = lat; km -= d; v.etape++; }
    else { v.lng += ((lng - v.lng) * km) / d; v.lat += ((lat - v.lat) * km) / d; km = 0; }
  }
  if (v.etape < pts.length) return false;
  v.lng = cible.lng; v.lat = cible.lat;
  effacerItineraire(v);
  return true;
}

// ----------------------------------------------------------------- diffusion SSE
const clients = new Set();
const envoyer = (res, ev, data) => res.write(`event: ${ev}\ndata: ${JSON.stringify(data)}\n\n`);
const diffuser = (ev, data) => clients.forEach((c) => envoyer(c, ev, data));
const vueVehicule = (v) => ({ ...v, lng: arrondi(v.lng), lat: arrondi(v.lat) });
const majIncident = (i) => diffuser("incident", i);
const majVehicule = (v) => diffuser("vehicule", vueVehicule(v));

function log(niveau, texte, incidentId = null) {
  const e = { id: ++seqJournal, heure: iso(maintenant()), niveau, texte, incidentId };
  journal.unshift(e);
  if (journal.length > 200) journal.pop();
  diffuser("journal", e);
  console.log(`[${niveau}] ${texte}`);
}

const snapshot = () => ({
  types: TYPES,
  casernes: CASERNES,
  incidents: [...incidents.values()],
  vehicules: [...vehicules.values()].map(vueVehicule),
  itineraires: [...itineraires.values()],
  journal: journal.slice(0, 100),
});

// ----------------------------------------------------------------- métier
function creerIncident({ type, gravite, lng, lat, description = "", source }) {
  if (!TYPES[type]) throw erreur(400, `type d'incident inconnu : ${type}`);
  lng = +lng; lat = +lat;
  if (!(lng >= ZONE.minLng && lng <= ZONE.maxLng && lat >= ZONE.minLat && lat <= ZONE.maxLat))
    throw erreur(400, "coordonnées hors de la zone couverte (Métropole de Lyon)");
  gravite = Math.min(5, Math.max(1, Math.round(+gravite || 1)));
  const i = {
    id: `INC-${String(++seqIncident).padStart(4, "0")}`,
    type, gravite, intensite: gravite * 20, lng, lat,
    description: String(description || "").slice(0, 500),
    source, heure: iso(maintenant()), statut: "nouveau",
    proposition: null, candidats: [], vehiculeId: null, refus: [],
    arriveeA: null, eteintA: null, closA: null,
  };
  incidents.set(i.id, i);
  log("info", `Nouvel incident ${i.id} — ${TYPES[type].libelle} (G${gravite}) [${source}]`, i.id);
  proposer(i); // 3. pré-affectation
  majIncident(i); // 4. SSE incident + proposition
  return i;
}

// ----------------------------------------------------------------- 3. pré-affectation par temps de trajet
const classements = new Map(); // incidentId -> { cle, durees: Map(vehiculeId -> { dureeS, distanceKm }) }
const enClassement = new Set();

/** Moyens disponibles, compatibles, n'ayant pas refusé : les plus proches à vol d'oiseau. */
function candidatsDe(i) {
  const compatibles = TYPES[i.type].vehicules;
  return [...vehicules.values()]
    .filter((v) => v.statut === "disponible" && compatibles.includes(v.type) && !i.refus.includes(v.id))
    .map((v) => ({ v, d: distanceKm(v, i) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, MAX_CANDIDATS);
}

/**
 * Propose le moyen le plus rapide. Le classement par temps de trajet est calculé une fois par ensemble
 * de candidats (API Matrix) ; en attendant, ou sans token, on classe à vol d'oiseau.
 */
function proposer(i) {
  const cands = candidatsDe(i);
  const cle = cands.map((c) => c.v.id).sort().join(",");
  const c = classements.get(i.id);
  const connu = c && c.cle === cle;
  i.candidats = cands
    .map(({ v, d }) => ({ vehiculeId: v.id, distanceKm: arrondi(connu ? c.durees.get(v.id)?.distanceKm ?? d : d, 2),
      dureeS: connu ? c.durees.get(v.id)?.dureeS ?? null : null }))
    .sort((a, b) => (a.dureeS ?? Infinity) - (b.dureeS ?? Infinity) || a.distanceKm - b.distanceKm);
  i.proposition = i.candidats[0] ? { ...i.candidats[0] } : null;
  i.statut = i.proposition ? "propose" : "en_attente_moyen";
  if (cands.length && !connu && !enClassement.has(i.id)) classer(i, cands.map((x) => x.v), cle);
}

async function classer(i, vs, cle) {
  enClassement.add(i.id);
  try {
    classements.set(i.id, { cle, durees: await tempsDeTrajet(vs, i) });
  } finally {
    enClassement.delete(i.id);
  }
  if (incidents.has(i.id) && ["propose", "en_attente_moyen"].includes(i.statut)) {
    const avant = i.proposition?.vehiculeId;
    proposer(i);
    if (i.proposition && i.proposition.vehiculeId !== avant)
      log("info", `${i.id} : ${i.proposition.vehiculeId} est le plus rapide (${Math.round(i.proposition.dureeS / 60)} min)`, i.id);
    majIncident(i);
  }
}

/** Réaffectation automatique au moyen le plus rapide, une fois le classement à jour. */
async function reaffecter(i) {
  const cands = candidatsDe(i);
  if (!cands.length) {
    i.statut = "en_attente_moyen";
    log("alerte", `Aucun moyen disponible pour ${i.id}`, i.id);
    return majIncident(i);
  }
  const cle = cands.map((c) => c.v.id).sort().join(",");
  if (classements.get(i.id)?.cle !== cle) classements.set(i.id, { cle, durees: await tempsDeTrajet(cands.map((c) => c.v), i) });
  if (!incidents.has(i.id) || i.vehiculeId) return;
  proposer(i);
  const v = i.proposition && vehicules.get(i.proposition.vehiculeId);
  if (v?.statut === "disponible") engager(i, v, "réaffectation automatique au plus rapide");
  else majIncident(i);
}

/** 7. Validation QG (en 1 clic, ou avec un autre véhicule). */
function valider(i, vehiculeId) {
  if (!["propose", "en_attente_moyen"].includes(i.statut))
    throw erreur(409, `${i.id} est déjà pris en charge (${i.statut})`);
  const v = vehicules.get(vehiculeId || i.proposition?.vehiculeId);
  if (!v) throw erreur(400, "aucun véhicule sélectionné");
  if (v.statut !== "disponible") throw erreur(409, `${v.id} n'est plus disponible`);
  engager(i, v, "validé par le QG");
}

/** 8-10. Véhicule « occupé » + ordre de mission radio. */
function engager(i, v, motif) {
  i.vehiculeId = v.id; i.proposition = null; i.candidats = []; i.statut = "engage";
  classements.delete(i.id);
  v.statut = "sollicite"; v.incidentId = i.id;
  effacerItineraire(v); // il pouvait être sur le retour en caserne
  v.reponseAvant = iso(maintenant() + DELAI_REFUS_S * 1000);
  log("info", `Ordre de mission ${v.id} → ${i.id} (${motif})`, i.id);
  majIncident(i); majVehicule(v);
  if (!v.pilote) {
    // véhicule simulé : refuse 1 fois sur 10
    const refuse = Math.random() < 0.1;
    setTimeout(() => repondre(v, !refuse), 1500 + Math.random() * 3000);
  }
}

/** 11-13. Réponse radio : acceptation, ou refus => réaffectation automatique. */
function repondre(v, accepte, implicite = false) {
  if (v.statut !== "sollicite") return false;
  const i = incidents.get(v.incidentId);
  v.reponseAvant = null;
  if (accepte) {
    v.statut = "en_route"; i.statut = "en_route";
    planifier(v, i, "incident");
    log("info", `${v.id} accepte ${i.id}${implicite ? ` (sans réponse sous ${DELAI_REFUS_S} s)` : ""}`, i.id);
  } else {
    i.refus.push(v.id); i.vehiculeId = null; liberer(v);
    i.statut = "en_attente_moyen";
    log("alerte", `${v.id} refuse ${i.id} — réaffectation`, i.id);
    reaffecter(i);
  }
  majIncident(i); majVehicule(v);
  return true;
}

function liberer(v) {
  effacerItineraire(v);
  Object.assign(v, { statut: "disponible", incidentId: null, reponseAvant: null, finAvant: null });
}

/** 18. Aggravation (simulation). */
function aggraver(i, motif) {
  if (i.gravite >= 5 || ["eteint", "clos"].includes(i.statut)) return;
  i.gravite += 1;
  i.intensite = Math.min(100, i.intensite + 20);
  log("alerte", `Aggravation de ${i.id} → G${i.gravite} (${motif})`, i.id);
  majIncident(i);
}

/** 25-28. Fin d'intervention : incident clos, véhicule disponible. */
function terminer(v, motif) {
  const i = incidents.get(v.incidentId);
  if (!i) return false;
  Object.assign(i, { statut: "clos", closA: iso(maintenant()), intensite: 0 });
  liberer(v);
  log("info", `Fin d'intervention ${v.id} sur ${i.id} (${motif}) — ${v.id} disponible`, i.id);
  majIncident(i); majVehicule(v);
  return true;
}

// ----------------------------------------------------------------- boucle de simulation
function tick() {
  const t = maintenant();
  const pas = (VITESSE_KMH * FACTEUR_SIM * TICK_MS) / 3600000;
  const bouges = [];

  for (const v of vehicules.values()) {
    const i = v.incidentId ? incidents.get(v.incidentId) : null;
    if (v.statut === "sollicite") {
      if (t >= Date.parse(v.reponseAvant)) repondre(v, true, true);
    } else if (v.statut === "en_route" && i) {
      // 14-16. positions GPS, le long de l'itinéraire routier
      if (rouler(v, i, "incident", pas)) {
        // 19-21. arrivé sur place
        v.statut = "sur_place"; i.statut = "sur_place"; i.arriveeA = iso(t);
        log("info", `${v.id} arrivé sur place (${i.id})`, i.id);
        majIncident(i); majVehicule(v);
      } else if (v.etape !== null) bouges.push(v);
    } else if (v.statut === "sur_place" && i) {
      if (i.statut === "sur_place") {
        // 23-24. intensité en baisse
        i.intensite = Math.max(0, arrondi(i.intensite - 4 / i.gravite, 1));
        if (i.intensite === 0) {
          i.statut = "eteint"; i.eteintA = iso(t);
          log("info", `Incident ${i.id} éteint`, i.id);
          if (v.pilote) { v.finAvant = iso(t + DELAI_FIN_AUTO_S * 1000); majVehicule(v); }
          else { terminer(v, "automatique"); continue; }
        }
        majIncident(i);
      } else if (i.statut === "eteint" && v.finAvant && t >= Date.parse(v.finAvant)) {
        terminer(v, `sans confirmation sous ${DELAI_FIN_AUTO_S} s`);
      }
    } else if (v.statut === "disponible") {
      const c = casernes.get(v.caserneId);
      if (v.lng !== c.lng || v.lat !== c.lat) { // retour caserne
        if (rouler(v, c, "caserne", pas)) majVehicule(v);
        else if (v.etape !== null) bouges.push(v);
      }
    }
  }

  for (const i of incidents.values()) {
    if (["propose", "en_attente_moyen", "engage", "en_route"].includes(i.statut) && Math.random() < 0.004)
      aggraver(i, "évolution simulée");
    if (i.statut === "propose") {
      // moyen proposé pris ailleurs, ou nouveaux moyens libérés : on reclasse
      const avant = i.candidats.map((c) => `${c.vehiculeId}:${c.dureeS}`).join();
      proposer(i);
      if (i.candidats.map((c) => `${c.vehiculeId}:${c.dureeS}`).join() !== avant) majIncident(i);
    } else if (i.statut === "en_attente_moyen") {
      proposer(i);
      if (i.statut === "propose") {
        log("info", `Moyen disponible pour ${i.id} : ${i.proposition.vehiculeId}`, i.id);
        majIncident(i);
      }
    } else if (i.statut === "clos" && t - Date.parse(i.closA) > 10 * 60000) {
      incidents.delete(i.id);
      classements.delete(i.id);
      diffuser("incident_supprime", { id: i.id });
    }
  }

  if (bouges.length) diffuser("vehicules", bouges.map(vueVehicule));
}

function incidentAleatoire() {
  const actifs = [...incidents.values()].filter((i) => i.statut !== "clos").length;
  if (actifs >= MAX_INCIDENTS_ACTIFS) return;
  const total = Object.values(TYPES).reduce((s, t) => s + t.poids, 0);
  let r = Math.random() * total;
  const type = Object.keys(TYPES).find((k) => (r -= TYPES[k].poids) < 0);
  const z = ZONE_SIMULATION;
  creerIncident({
    type,
    gravite: 1 + Math.floor(Math.random() * 4),
    lng: z.minLng + Math.random() * (z.maxLng - z.minLng),
    lat: z.minLat + Math.random() * (z.maxLat - z.minLat),
    source: "simulation",
  });
}

// ----------------------------------------------------------------- authentification
/** Lit le JWT Keycloak. MOCK : la signature n'est PAS vérifiée (le service Java devra le faire). */
function identifier(req, url) {
  const h = req.headers.authorization || "";
  const jeton = h.startsWith("Bearer ") ? h.slice(7) : url.searchParams.get("access_token");
  if (!jeton) return null;
  try {
    const p = JSON.parse(Buffer.from(jeton.split(".")[1], "base64url").toString("utf8"));
    if (p.exp && p.exp * 1000 < Date.now()) return null;
    return { user: p.preferred_username || p.sub, roles: p.realm_access?.roles || [] };
  } catch {
    return null;
  }
}

function autoriser(req, url, role) {
  if (role === null) return { user: "systeme", roles: [] }; // routes machine (simulation, relais radio)
  if (!AUTH_REQUISE) return { user: url.searchParams.get("user") || "terrain1", roles: [ROLE_QG, ROLE_TERRAIN] };
  const id = identifier(req, url);
  if (!id) throw erreur(401, "jeton absent, invalide ou expiré");
  if (role !== "*" && !id.roles.includes(role)) throw erreur(403, `rôle « ${role} » requis`);
  return id;
}

function monVehicule(id) {
  const v = vehicules.get(AFFECTATIONS[id.user]);
  if (!v) throw erreur(403, `aucun véhicule associé à ${id.user}`);
  return v;
}

function trouver(id) {
  const i = incidents.get(id);
  if (!i) throw erreur(404, `incident ${id} introuvable`);
  return i;
}

// ----------------------------------------------------------------- routes
// [méthode, chemin, rôle requis (null = machine, "*" = tout utilisateur connecté), action]
const routes = [
  ["GET", /^\/api\/health$/, null, () => ({ ok: true })],
  ["GET", /^\/api\/etat$/, "*", () => snapshot()],
  ["GET", /^\/api\/trafic$/, "*", () => trafic.etat()],

  // --- QG / hotline
  ["POST", /^\/api\/incidents$/, ROLE_QG, ({ id, body }) => [201, creerIncident({ ...body, source: `manuel (${id.user})` })]],
  ["POST", /^\/api\/incidents\/([\w-]+)\/valider$/, ROLE_QG, ({ params, body }) => {
    const i = trouver(params[0]);
    valider(i, body.vehiculeId);
    return i;
  }],

  // --- Terrain (tablette)
  ["GET", /^\/api\/terrain\/moi$/, ROLE_TERRAIN, ({ id }) => ({ utilisateur: id.user, vehiculeId: AFFECTATIONS[id.user] || null })],
  ["POST", /^\/api\/terrain\/reponse$/, ROLE_TERRAIN, ({ id, body }) => {
    const v = monVehicule(id);
    if (!repondre(v, !!body.accepte)) throw erreur(409, "aucune mission en attente de réponse");
    return vueVehicule(v);
  }],
  ["POST", /^\/api\/terrain\/fin$/, ROLE_TERRAIN, ({ id }) => {
    const v = monVehicule(id);
    if (v.statut !== "sur_place") throw erreur(409, "le véhicule n'est pas sur place");
    terminer(v, `confirmée par ${id.user}`);
    return vueVehicule(v);
  }],
  ["POST", /^\/api\/terrain\/messages$/, ROLE_TERRAIN, ({ id, body }) => {
    const v = monVehicule(id);
    const texte = String(body.texte || "").trim().slice(0, 300);
    if (!texte) throw erreur(400, "message vide");
    log("terrain", `${v.id} (${id.user}) : ${texte}`, v.incidentId);
    return [201, { ok: true }];
  }],

  // --- Branchements machine : conteneurs Simulation et Relais micro:bit
  ["POST", /^\/api\/simulation\/incidents$/, null, ({ body }) => [201, creerIncident({ ...body, source: "simulation" })]],
  ["POST", /^\/api\/simulation\/incidents\/([\w-]+)\/aggravation$/, null, ({ params }) => {
    const i = trouver(params[0]);
    aggraver(i, "API simulation");
    return i;
  }],
  ["POST", /^\/api\/radio\/position$/, null, ({ body }) => {
    const v = vehicules.get(body.vehiculeId);
    if (!v) throw erreur(404, `véhicule ${body.vehiculeId} inconnu`);
    const pos = { lng: +body.lng, lat: +body.lat };
    if (distanceKm(v, pos) > 0.005) v.cap = cap(v, pos);
    v.lng = pos.lng; v.lat = pos.lat;
    diffuser("vehicules", [vueVehicule(v)]);
    return vueVehicule(v);
  }],
];

function lireCorps(req) {
  return new Promise((ok, ko) => {
    let s = "";
    req.on("data", (c) => { s += c; if (s.length > 1e6) req.destroy(); });
    req.on("end", () => {
      if (!s) return ok({});
      try { ok(JSON.parse(s)); } catch { ko(erreur(400, "JSON invalide")); }
    });
    req.on("error", ko);
  });
}

function json(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

function ouvrirFlux(req, res, url) {
  autoriser(req, url, "*");
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  res.write("retry: 3000\n\n");
  envoyer(res, "snapshot", snapshot());
  clients.add(res);
  const ping = setInterval(() => res.write(": ping\n\n"), 15000);
  req.on("close", () => { clients.delete(res); clearInterval(ping); });
}

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    try {
      if (req.method === "GET" && url.pathname === "/api/events") return ouvrirFlux(req, res, url);
      for (const [methode, motif, role, action] of routes) {
        if (methode !== req.method) continue;
        const m = url.pathname.match(motif);
        if (!m) continue;
        const id = autoriser(req, url, role);
        const body = req.method === "POST" ? await lireCorps(req) : {};
        let r = await action({ id, body, params: m.slice(1) });
        let status = 200;
        if (Array.isArray(r)) [status, r] = r;
        return json(res, status, r);
      }
      json(res, 404, { erreur: "route inconnue" });
    } catch (e) {
      if (!e.status) console.error(e);
      json(res, e.status || 500, { erreur: e.message });
    }
  })
  .listen(PORT, () => {
    console.log(`decision-mock en écoute sur :${PORT} (auth ${AUTH_REQUISE ? "requise" : "désactivée"})`);
    console.log(`Affectations terrain : ${JSON.stringify(AFFECTATIONS)}`);
  });

setInterval(tick, TICK_MS);
trafic.demarrer();
if (INCIDENT_TOUTES_S > 0) {
  setTimeout(incidentAleatoire, 2000);
  setTimeout(incidentAleatoire, 5000);
  setInterval(incidentAleatoire, INCIDENT_TOUTES_S * 1000);
}
