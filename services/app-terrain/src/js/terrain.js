// Interface Terrain (tablette embarquée) : ordre de mission, acceptation / refus
// sous 10 s, suivi du trajet, fin d'intervention, remontée d'informations au QG.
import { creerCarte, featIncident, featVehicule, featCaserne, featTrajet } from "../commun/js/carte.js";
import { esc, heure, distanceKm, resteKm, toast, LIB_VEHICULE, COUL_GRAVITE, COUL_VEHICULE } from "../commun/js/ui.js";

// Flèches de guidage : angle de la flèche selon le « modifier » de la manœuvre (0 = tout droit).
const ANGLES = { "sharp left": -135, left: -90, "slight left": -45, straight: 0, "slight right": 45, right: 90, "sharp right": 135, uturn: -180 };
const FLECHE = '<path d="M12 21V8M6.5 13 12 7.5l5.5 5.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>';
const DRAPEAU = '<path d="M6 21V4m0 0h11l-2.5 4L17 12H6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>';
const RONDPOINT = '<circle cx="12" cy="14" r="4.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M12 9.5V3M8.5 6 12 2.5 15.5 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>';

function icone(m) {
  if (!m || m.type === "arrive") return `<svg viewBox="0 0 24 24">${DRAPEAU}</svg>`;
  if (m.type === "roundabout" || m.type === "rotary" || m.type === "roundabout turn")
    return `<svg viewBox="0 0 24 24" style="transform:rotate(${ANGLES[m.modifier] ?? 0}deg)">${RONDPOINT}</svg>`;
  return `<svg viewBox="0 0 24 24" style="transform:rotate(${ANGLES[m.modifier] ?? 0}deg)">${FLECHE}</svg>`;
}

const metres = (a, b) => {
  const kx = 111320 * Math.cos((a[1] * Math.PI) / 180);
  return Math.hypot((b[0] - a[0]) * kx, (b[1] - a[1]) * 110540);
};
const distanceTexte = (m) => (m >= 950 ? `${(m / 1000).toFixed(m >= 9950 ? 0 : 1).replace(".", ",")} km` : `${Math.max(10, Math.round(m / 10) * 10)} m`);

/** Prochaine manœuvre et distances restantes, depuis la position du véhicule sur son itinéraire. */
function guidage(v, it) {
  const c = it?.coordinates;
  if (!c || c.length < 2) return null;
  const etape = Math.min(Math.max(v.etape ?? 1, 1), c.length - 1);
  // distance cumulée depuis le véhicule jusqu'à chaque point restant
  const jusqua = new Array(c.length).fill(0);
  jusqua[etape] = metres([v.lng, v.lat], c[etape]);
  for (let k = etape + 1; k < c.length; k++) jusqua[k] = jusqua[k - 1] + metres(c[k - 1], c[k]);
  const reste = jusqua[c.length - 1];
  const suivante = (it.manoeuvres || []).find((m) => m.type !== "depart" && m.point >= etape && !(m.point === etape && jusqua[etape] < 12 && m.type !== "arrive"))
    || { type: "arrive", instruction: "Arrivée", point: c.length - 1 };
  const total = (it.distanceKm || 0) * 1000;
  const dureeS = total > 0 && it.dureeS ? it.dureeS * Math.min(1, reste / total) : null;
  return { m: suivante, avant: jusqua[Math.min(suivante.point, c.length - 1)], reste, dureeS };
}

const MESSAGES_RAPIDES = ["Besoin de renfort", "Victime prise en charge", "Situation maîtrisée", "Accès difficile"];

export async function demarrerTerrain(vue, { api, store }) {
  const { etat } = store;
  let moi;
  try {
    moi = await api.get("/terrain/moi");
  } catch (e) {
    vue.innerHTML = `<div class="ecran verre epais"><h1>Service indisponible</h1><p class="sous">${esc(e.message)}</p></div>`;
    return;
  }
  if (!moi.vehiculeId) {
    vue.innerHTML = `<div class="ecran verre epais"><h1>Aucun véhicule associé</h1>
      <p class="sous">Le compte <strong>${esc(moi.utilisateur)}</strong> n'est rattaché à aucun véhicule. Contactez le QG.</p></div>`;
    return;
  }

  vue.innerHTML = `
    <div class="terrain">
      <section class="zone-carte">
        <div id="carte" class="carte"></div>
        <div id="guidage" class="guidage" hidden></div>
        <button id="recentrer" class="btn flottant recentrer" hidden>⌖ Recentrer</button>
      </section>
      <aside class="panneau-terrain verre massif">
        <div id="bloc-vehicule" class="bloc-vehicule"></div>
        <div id="bloc-mission"></div>
        <div class="bloc-messages">
          <h3>Remontée au QG</h3>
          <div class="rapides">${MESSAGES_RAPIDES.map((t) => `<button class="btn" data-rapide="${esc(t)}">${esc(t)}</button>`).join("")}</div>
          <form id="form-msg"><input name="texte" maxlength="300" placeholder="Message libre…" autocomplete="off" />
            <button class="btn btn-primaire">Envoyer</button></form>
        </div>
      </aside>
    </div>`;

  const blocVehicule = vue.querySelector("#bloc-vehicule");
  const blocMission = vue.querySelector("#bloc-mission");
  const panneau = vue.querySelector(".panneau-terrain");
  const blocGuidage = vue.querySelector("#guidage");
  const boutonRecentrer = vue.querySelector("#recentrer");
  let suiviActif = true;
  const carte = creerCarte(vue.querySelector("#carte"), {
    // en suivi GPS, le camion est placé dans le tiers bas de la zone visible pour voir la route devant lui
    marges: () => {
      const m = innerWidth > 900
        ? { top: 66, left: 10, right: panneau.offsetWidth + 62, bottom: 10 }
        : { top: 66, left: 0, right: 50, bottom: panneau.offsetHeight + 16 };
      if (suiviActif) m.top += Math.round((innerHeight - m.top - m.bottom) * 0.38);
      return m;
    },
    itineraires: () => etat.itineraires,
    trafic: () => api.get("/trafic"),
  });
  let carteOk = false;
  let signature = "";
  let dernierStatut = null;
  let dernierIncident = null;

  const maMission = () => {
    const v = etat.vehicules.get(moi.vehiculeId);
    const i = v?.incidentId ? etat.incidents.get(v.incidentId) : null;
    return { v, i };
  };

  // Suivi GPS permanent : la carte reste centrée sur le camion et tourne avec lui.
  // Un glisser ou une rotation de la carte le suspend ; « Recentrer » le reprend.
  function cadrer() {
    const { v } = maMission();
    if (!v || !carteOk) return;
    carte.suivre(v.id, (actif) => {
      if (actif === suiviActif) return;
      suiviActif = actif;
      boutonRecentrer.hidden = actif;
      carte.appliquerMarges();
    }, v);
  }

  let dernierGuidage = "";
  function rendreGuidage(v, i) {
    const g = v.statut === "en_route" || (v.statut === "disponible" && v.etape != null) ? guidage(v, etat.itineraires.get(v.id)) : null;
    if (!g) {
      blocGuidage.hidden = true;
      dernierGuidage = "";
      return;
    }
    const arrivee = g.dureeS != null ? new Date(Date.now() + g.dureeS * 1000).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : "—";
    const it = etat.itineraires.get(v.id);
    const vers = v.statut === "en_route" ? esc(etat.types[i?.type]?.libelle || "Intervention") : "Retour caserne";
    const html = `<div class="guidage-haut" data-type="${esc(g.m.type)}">
        <span class="guidage-icone">${icone(g.m)}</span>
        <div class="guidage-texte"><strong>${distanceTexte(g.avant)}</strong>
          <span>${esc(g.m.type === "arrive" ? "Arrivée à destination" : g.m.rue || g.m.instruction || "Continuez")}</span></div>
      </div>
      <div class="guidage-bas">
        <span><strong>${arrivee}</strong> arrivée</span>
        <span><strong>${g.dureeS != null ? Math.max(1, Math.round(g.dureeS / 60)) : "—"}</strong> min</span>
        <span><strong>${(g.reste / 1000).toFixed(1).replace(".", ",")}</strong> km</span>
        ${it?.bouchonsM > 50 ? `<span class="bouchon" title="Ralentissements sur le trajet">${distanceTexte(it.bouchonsM)} ralentis</span>` : ""}
        <span class="vers">${vers}</span>
      </div>`;
    if (html !== dernierGuidage) {
      dernierGuidage = html;
      blocGuidage.innerHTML = html;
    }
    blocGuidage.hidden = false;
  }

  function details(i) {
    return `<div class="details">
        <span class="gravite" style="background:${COUL_GRAVITE[i.gravite]}">G${i.gravite}</span>
        <strong>${esc(etat.types[i.type]?.libelle || i.type)}</strong>
        <span class="meta">${i.id} · ${heure(i.heure)}</span>
      </div>${i.description ? `<p class="desc">${esc(i.description)}</p>` : ""}`;
  }

  function htmlMission(v, i) {
    const c = etat.casernes.find((x) => x.id === v.caserneId);
    if (v.statut === "disponible" || !i) {
      const enCaserne = c && v.lng === c.lng && v.lat === c.lat;
      return `<div class="mission vide"><h2>Aucune mission</h2>
        <p>${enCaserne ? `En caserne — ${esc(c.nom)}` : `Retour vers ${esc(c?.nom || "la caserne")}`}</p></div>`;
    }
    if (v.statut === "sollicite")
      return `<div class="mission urgente"><h2>Nouvelle mission</h2>${details(i)}
        <p class="distance">${distanceKm(v, i).toFixed(1)} km</p>
        <div class="choix"><button class="btn btn-ok gros" data-reponse="1">ACCEPTER</button>
          <button class="btn btn-ko gros" data-reponse="0">REFUSER</button></div>
        <p class="compte">Sans réponse dans <strong data-compte="${v.reponseAvant}">10</strong> s, la mission est acceptée.</p></div>`;
    if (v.statut === "en_route")
      return `<div class="mission"><h2>En route</h2>${details(i)}
        <p class="distance">${resteKm(v, etat.itineraires.get(v.id), i).toFixed(1)} km restants</p>
        ${etat.itineraires.get(v.id) ? "" : `<p class="note">Calcul de l'itinéraire…</p>`}</div>`;
    // sur place
    if (i.statut === "eteint")
      return `<div class="mission"><h2>Incident éteint</h2>${details(i)}
        <button class="btn btn-ok gros" data-fin>Confirmer la fin d'intervention</button>
        <p class="compte">Clôture automatique dans <strong data-compte="${v.finAvant}">30</strong> s.</p></div>`;
    return `<div class="mission"><h2>Sur place</h2>${details(i)}
      <div class="jauge grande"><span style="width:${i.intensite}%"></span></div>
      <p class="note">Intensité ${Math.round(i.intensite)} / 100</p>
      <button class="btn gros" data-fin>Fin d'intervention</button></div>`;
  }

  function rendre() {
    const { v, i } = maMission();
    if (!v) return;

    blocVehicule.innerHTML = `<div><small>${v.type} · ${esc(etat.casernes.find((c) => c.id === v.caserneId)?.nom || "")}</small><strong>${v.id}</strong></div>
      <span class="statut-veh" style="--c:${COUL_VEHICULE[v.statut]}">${LIB_VEHICULE[v.statut]}</span>`;

    if (v.statut !== dernierStatut || v.incidentId !== dernierIncident) {
      if (v.statut === "sollicite") {
        navigator.vibrate?.([300, 150, 300]);
        toast(`Nouvelle mission : ${i?.id}`, "alerte");
      }
      dernierStatut = v.statut;
      dernierIncident = v.incidentId;
      if (!suiviActif) cadrer();
    }
    rendreGuidage(v, i);

    const sig = [v.statut, i?.id, i?.statut, i?.gravite, Math.round(i?.intensite || 0),
      v.statut === "en_route" ? resteKm(v, etat.itineraires.get(v.id), i).toFixed(1) : "",
      v.statut === "sollicite" ? distanceKm(v, i).toFixed(1) : "", !!etat.itineraires.get(v.id)].join("|");
    if (sig !== signature) {
      signature = sig;
      blocMission.innerHTML = htmlMission(v, i);
      decompter();
    }

    if (carteOk) {
      carte.maj("casernes", etat.casernes.map(featCaserne));
      carte.maj("vehicules", [featVehicule(v, true)]);
      carte.maj("incidents", i && i.statut !== "clos" ? [featIncident(i)] : []);
      carte.maj("missions", v.statut !== "sur_place" ? [featTrajet(v, etat.itineraires.get(v.id), i, { couleur: COUL_VEHICULE[v.statut] })] : []);
    }
  }

  function decompter() {
    blocMission.querySelectorAll("[data-compte]").forEach((el) => {
      el.textContent = Math.max(0, Math.ceil((Date.parse(el.dataset.compte) - Date.now()) / 1000));
    });
  }
  setInterval(decompter, 250);

  // ------------------------------------------------------------ actions
  blocMission.addEventListener("click", async (e) => {
    const rep = e.target.closest("[data-reponse]");
    const fin = e.target.closest("[data-fin]");
    if (!rep && !fin) return;
    const { i } = maMission();
    if (fin && i?.statut !== "eteint" && !confirm("L'incident n'est pas éteint. Terminer l'intervention quand même ?")) return;
    blocMission.querySelectorAll("button").forEach((b) => (b.disabled = true));
    try {
      if (rep) {
        const accepte = rep.dataset.reponse === "1";
        await api.post("/terrain/reponse", { accepte });
        toast(accepte ? "Mission acceptée" : "Mission refusée — le QG réaffecte", accepte ? "ok" : "info");
      } else {
        await api.post("/terrain/fin");
        toast("Fin d'intervention transmise", "ok");
      }
    } catch (err) {
      toast(err.message, "erreur");
      signature = "";
      rendre();
    }
  });

  async function envoyer(texte) {
    try {
      await api.post("/terrain/messages", { texte });
      toast("Message transmis au QG", "ok");
      return true;
    } catch (err) {
      toast(err.message, "erreur");
      return false;
    }
  }
  vue.querySelectorAll("[data-rapide]").forEach((b) => (b.onclick = () => envoyer(b.dataset.rapide)));
  vue.querySelector("#form-msg").onsubmit = async (e) => {
    e.preventDefault();
    const champ = e.target.texte;
    if (champ.value.trim() && (await envoyer(champ.value.trim()))) champ.value = "";
  };
  boutonRecentrer.onclick = cadrer;

  carte.pret.then(() => {
    carteOk = true;
    rendre();
    cadrer();
  });
  store.abonner(rendre);
  rendre();
}
