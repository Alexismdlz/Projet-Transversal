"use strict";
/**
 * Mock du service « Décision Java » — v1
 *
 * Rejoue le diagramme docs/Sequence_SDMIS.png de bout en bout :
 *   simulation d'incidents -> pré-affectation -> validation QG -> ordre de mission
 *   -> réponse radio (refus sous 10 s => réaffectation) -> positions GPS
 *   -> sur place -> baisse d'intensité -> fin d'intervention.
 * L'état est diffusé aux web apps en SSE (GET /api/events).
 *
 * Il est remplaçable par le vrai service Java : même contrat (docs/api.md)
 * et même alias réseau « decision » sur projet_net.
 * Aucune dépendance npm.
 */
const http = require("http");
const { ZONE, ZONE_SIMULATION, CASERNES, VEHICULES, TYPES } = require("./data");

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
                    reponseAvant: null, finAvant: null, pilote: PILOTES.has(v.id) }];
  })
);
const incidents = new Map();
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

/** Avance v vers cible de km (ligne droite). Retourne true si arrivé. */
function avancer(v, cible, km) {
  const d = distanceKm(v, cible);
  if (d <= km) { v.lng = cible.lng; v.lat = cible.lat; return true; }
  v.lng += ((cible.lng - v.lng) * km) / d;
  v.lat += ((cible.lat - v.lat) * km) / d;
  return false;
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
    proposition: null, vehiculeId: null, refus: [],
    arriveeA: null, eteintA: null, closA: null,
  };
  incidents.set(i.id, i);
  log("info", `Nouvel incident ${i.id} — ${TYPES[type].libelle} (G${gravite}) [${source}]`, i.id);
  proposer(i); // 3. pré-affectation
  majIncident(i); // 4. SSE incident + proposition
  return i;
}

/** 3. Pré-affectation : véhicule disponible, compatible, le plus proche, n'ayant pas refusé. */
function meilleurVehicule(i) {
  const compatibles = TYPES[i.type].vehicules;
  let meilleur = null;
  for (const v of vehicules.values()) {
    if (v.statut !== "disponible" || !compatibles.includes(v.type) || i.refus.includes(v.id)) continue;
    const d = distanceKm(v, i);
    if (!meilleur || d < meilleur.distanceKm) meilleur = { vehicule: v, distanceKm: d };
  }
  return meilleur;
}

function proposer(i) {
  const m = meilleurVehicule(i);
  i.proposition = m ? { vehiculeId: m.vehicule.id, distanceKm: arrondi(m.distanceKm, 2) } : null;
  i.statut = m ? "propose" : "en_attente_moyen";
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
  i.vehiculeId = v.id; i.proposition = null; i.statut = "engage";
  v.statut = "sollicite"; v.incidentId = i.id;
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
    log("info", `${v.id} accepte ${i.id}${implicite ? ` (sans réponse sous ${DELAI_REFUS_S} s)` : ""}`, i.id);
  } else {
    i.refus.push(v.id); i.vehiculeId = null; liberer(v);
    log("alerte", `${v.id} refuse ${i.id} — réaffectation`, i.id);
    const m = meilleurVehicule(i);
    if (m) engager(i, m.vehicule, "réaffectation automatique");
    else { i.statut = "en_attente_moyen"; log("alerte", `Aucun moyen disponible pour ${i.id}`, i.id); }
  }
  majIncident(i); majVehicule(v);
  return true;
}

function liberer(v) {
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
      // 14-16. positions GPS
      if (avancer(v, i, pas)) {
        // 19-21. arrivé sur place
        v.statut = "sur_place"; i.statut = "sur_place"; i.arriveeA = iso(t);
        log("info", `${v.id} arrivé sur place (${i.id})`, i.id);
        majIncident(i); majVehicule(v);
      } else bouges.push(v);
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
      if (v.lng !== c.lng || v.lat !== c.lat) { avancer(v, c, pas); bouges.push(v); } // retour caserne
    }
  }

  for (const i of incidents.values()) {
    if (["propose", "en_attente_moyen", "engage", "en_route"].includes(i.statut) && Math.random() < 0.004)
      aggraver(i, "évolution simulée");
    if (i.statut === "propose" && vehicules.get(i.proposition?.vehiculeId)?.statut !== "disponible") {
      proposer(i); majIncident(i); // le véhicule proposé a été pris ailleurs
    } else if (i.statut === "en_attente_moyen") {
      proposer(i);
      if (i.statut === "propose") {
        log("info", `Moyen disponible pour ${i.id} : ${i.proposition.vehiculeId}`, i.id);
        majIncident(i);
      }
    } else if (i.statut === "clos" && t - Date.parse(i.closA) > 10 * 60000) {
      incidents.delete(i.id);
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
    v.lng = +body.lng; v.lat = +body.lat;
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
if (INCIDENT_TOUTES_S > 0) {
  setTimeout(incidentAleatoire, 2000);
  setTimeout(incidentAleatoire, 5000);
  setInterval(incidentAleatoire, INCIDENT_TOUTES_S * 1000);
}
