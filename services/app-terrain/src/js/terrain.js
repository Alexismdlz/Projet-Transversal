// Interface Terrain (tablette embarquée) : ordre de mission, acceptation / refus
// sous 10 s, suivi du trajet, fin d'intervention, remontée d'informations au QG.
import { creerCarte, featIncident, featVehicule, featCaserne, seg } from "../commun/js/carte.js";
import { esc, heure, distanceKm, toast, LIB_VEHICULE, COUL_GRAVITE, COUL_VEHICULE } from "../commun/js/ui.js";

const MESSAGES_RAPIDES = ["Besoin de renfort", "Victime prise en charge", "Situation maîtrisée", "Accès difficile"];

export async function demarrerTerrain(vue, { api, store }) {
  const { etat } = store;
  let moi;
  try {
    moi = await api.get("/terrain/moi");
  } catch (e) {
    vue.innerHTML = `<div class="ecran"><h1>Service indisponible</h1><p class="sous">${esc(e.message)}</p></div>`;
    return;
  }
  if (!moi.vehiculeId) {
    vue.innerHTML = `<div class="ecran"><h1>Aucun véhicule associé</h1>
      <p class="sous">Le compte <strong>${esc(moi.utilisateur)}</strong> n'est rattaché à aucun véhicule. Contactez le QG.</p></div>`;
    return;
  }

  vue.innerHTML = `
    <div class="terrain">
      <section class="zone-carte">
        <div id="carte" class="carte"></div>
        <button id="recentrer" class="btn flottant">⌖ Recentrer</button>
      </section>
      <aside class="panneau-terrain">
        <div id="bloc-vehicule" class="bloc-vehicule"></div>
        <div id="bloc-mission"></div>
        <div class="bloc-messages">
          <h3>Remontée d'informations au QG</h3>
          <div class="rapides">${MESSAGES_RAPIDES.map((t) => `<button class="btn" data-rapide="${esc(t)}">${esc(t)}</button>`).join("")}</div>
          <form id="form-msg"><input name="texte" maxlength="300" placeholder="Message libre…" autocomplete="off" />
            <button class="btn btn-primaire">Envoyer</button></form>
        </div>
      </aside>
    </div>`;

  const blocVehicule = vue.querySelector("#bloc-vehicule");
  const blocMission = vue.querySelector("#bloc-mission");
  const carte = creerCarte(vue.querySelector("#carte"));
  let carteOk = false;
  let signature = "";
  let dernierStatut = null;
  let dernierIncident = null;

  const maMission = () => {
    const v = etat.vehicules.get(moi.vehiculeId);
    const i = v?.incidentId ? etat.incidents.get(v.incidentId) : null;
    return { v, i };
  };

  function cadrer() {
    const { v, i } = maMission();
    if (!v || !carteOk) return;
    if (i && v.statut !== "sur_place") {
      const b = new mapboxgl.LngLatBounds([v.lng, v.lat], [v.lng, v.lat]).extend([i.lng, i.lat]);
      carte.map.fitBounds(b, { padding: 90, maxZoom: 15, duration: 800 });
    } else carte.map.easeTo({ center: [v.lng, v.lat], zoom: 14.5, duration: 800 });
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
        <p class="distance">${distanceKm(v, i).toFixed(1)} km restants</p></div>`;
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

    blocVehicule.innerHTML = `<div><strong>${v.id}</strong><small>${v.type} · ${esc(etat.casernes.find((c) => c.id === v.caserneId)?.nom || "")}</small></div>
      <span class="statut-veh" style="background:${COUL_VEHICULE[v.statut]}">${LIB_VEHICULE[v.statut]}</span>`;

    if (v.statut !== dernierStatut || v.incidentId !== dernierIncident) {
      if (v.statut === "sollicite") {
        navigator.vibrate?.([300, 150, 300]);
        toast(`Nouvelle mission : ${i?.id}`, "alerte");
      }
      dernierStatut = v.statut;
      dernierIncident = v.incidentId;
      cadrer();
    }

    const sig = [v.statut, i?.id, i?.statut, i?.gravite, Math.round(i?.intensite || 0),
      v.statut === "en_route" || v.statut === "sollicite" ? distanceKm(v, i).toFixed(1) : "", v.lng, v.lat].join("|");
    if (sig !== signature) {
      signature = sig;
      blocMission.innerHTML = htmlMission(v, i);
      decompter();
    }

    if (carteOk) {
      carte.maj("casernes", etat.casernes.map(featCaserne));
      carte.maj("vehicules", [featVehicule(v, true)]);
      carte.maj("incidents", i && i.statut !== "clos" ? [featIncident(i)] : []);
      carte.maj("missions", i && v.statut !== "sur_place" ? [seg(v, i, { couleur: COUL_VEHICULE[v.statut] })] : []);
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
  vue.querySelector("#recentrer").onclick = cadrer;

  carte.pret.then(() => {
    carteOk = true;
    rendre();
    cadrer();
  });
  store.abonner(rendre);
  rendre();
}
