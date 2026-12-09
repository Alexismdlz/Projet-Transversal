// Interface QG / hotline : supervision cartographique, ajout manuel d'incidents,
// validation des pré-affectations, suivi des moyens, journal + messages terrain.
import { creerCarte, featIncident, featVehicule, featCaserne, featTrajet } from "../commun/js/carte.js";
import { esc, heure, distanceKm, resteKm, toast, LIB_INCIDENT, LIB_VEHICULE, COUL_GRAVITE, COUL_VEHICULE } from "../commun/js/ui.js";

const A_TRAITER = ["propose", "en_attente_moyen", "nouveau"];
const EN_COURS = ["engage", "en_route", "sur_place", "eteint"];

export function demarrerQG(vue, { api, store }) {
  const { etat } = store;
  vue.innerHTML = `
    <div class="qg">
      <section class="zone-carte">
        <div id="carte" class="carte"></div>
        <button id="btn-ajout" class="btn btn-primaire flottant ajout">＋ Déclarer un incident</button>
        <div id="bandeau" class="bandeau verre" hidden>Cliquez sur la carte pour placer l'incident <button class="lien" id="btn-annuler">Annuler (Échap)</button></div>
        <div class="legende verre">
          <div><strong>Gravité</strong>${[1, 2, 3, 4, 5].map((g) => `<span><i style="background:${COUL_GRAVITE[g]};"></i>${g}</span>`).join("")}</div>
          <div><strong>Moyens</strong>${Object.entries(LIB_VEHICULE).map(([k, l]) => `<span><i class="rond" style="background:${COUL_VEHICULE[k]};"></i>${l}</span>`).join("")}</div>
        </div>
      </section>
      <aside class="panneau verre massif">
        <nav class="onglets" role="tablist">
          <span class="curseur" aria-hidden="true"></span>
          <button data-onglet="traiter" class="actif" role="tab">À traiter <span class="compteur" id="n-traiter">0</span></button>
          <button data-onglet="cours" role="tab">En cours <span class="compteur neutre" id="n-cours">0</span></button>
          <button data-onglet="moyens" role="tab">Moyens</button>
          <button data-onglet="journal" role="tab">Journal <span class="compteur" id="n-msg" hidden>0</span></button>
        </nav>
        <div class="liste" id="liste"></div>
      </aside>
    </div>`;

  const liste = vue.querySelector("#liste");
  const panneau = vue.querySelector(".panneau");
  // Zone de carte masquée par la barre et le panneau : la caméra centre dans l'espace restant.
  const carte = creerCarte(vue.querySelector("#carte"), {
    marges: () => (innerWidth > 900
      ? { top: 66, left: panneau.offsetWidth + 20, right: 52, bottom: 10 }
      : { top: 66, left: 0, right: 50, bottom: panneau.offsetHeight + 16 }),
    itineraires: () => etat.itineraires,
    trafic: () => api.get("/trafic"),
  });
  let onglet = "traiter";
  let signature = "";
  let dernierHtml = "";
  let dernierVu = 0; // dernier id de journal lu
  let placement = false;
  let popup = null;
  let carteOk = false;
  const choix = {}; // incidentId -> véhicule choisi dans la liste déroulante

  // ------------------------------------------------------------ helpers
  const caserne = (id) => etat.casernes.find((c) => c.id === id)?.nom || id;
  const typeLib = (i) => etat.types[i.type]?.libelle || i.type;
  const parStatut = (statuts) =>
    [...etat.incidents.values()].filter((i) => statuts.includes(i.statut)).sort((a, b) => b.gravite - a.gravite || a.heure.localeCompare(b.heure));

  /** Moyens possibles : d'abord le classement par temps de trajet de Décision, puis les autres à vol d'oiseau. */
  function candidats(i) {
    const compatibles = etat.types[i.type]?.vehicules || [];
    const serveur = new Map((i.candidats || []).map((c, rang) => [c.vehiculeId, { ...c, rang }]));
    return [...etat.vehicules.values()]
      .filter((v) => v.statut === "disponible" && compatibles.includes(v.type) && !i.refus.includes(v.id))
      .map((v) => {
        const c = serveur.get(v.id);
        return { v, d: c?.distanceKm ?? distanceKm(v, i), s: c?.dureeS ?? null, rang: c ? c.rang : Infinity };
      })
      .sort((a, b) => a.rang - b.rang || a.d - b.d);
  }
  const duree = (s) => (s == null ? "" : ` · ${Math.max(1, Math.round(s / 60))} min`);

  function entete(i) {
    return `
      <header><span class="gravite" style="background:${COUL_GRAVITE[i.gravite]}">G${i.gravite}</span>
        <strong>${esc(typeLib(i))}</strong><span class="statut s-${i.statut}">${LIB_INCIDENT[i.statut]}</span></header>
      <div class="meta"><span>${i.id}</span><span>${heure(i.heure)}</span><span>${esc(i.source)}</span></div>
      ${i.description ? `<p class="desc">${esc(i.description)}</p>` : ""}
      <div class="jauge" title="Intensité ${Math.round(i.intensite)}/100"><span style="width:${i.intensite}%"></span></div>`;
  }

  // ------------------------------------------------------------ onglets
  function ficheTraiter(i) {
    const cands = candidats(i);
    const sel = cands.some((c) => c.v.id === choix[i.id]) ? choix[i.id] : i.proposition?.vehiculeId;
    const options = cands
      .map(({ v, d, s }) => `<option value="${v.id}" ${v.id === sel ? "selected" : ""}>${v.id}${duree(s)} · ${d.toFixed(1)} km${v.id === i.proposition?.vehiculeId ? " ★ plus rapide" : ""}</option>`)
      .join("");
    const refus = i.refus.length ? `<p class="note">Refus : ${i.refus.join(", ")}</p>` : "";
    return `<article class="fiche" data-incident="${i.id}">
        ${entete(i)}${refus}
        ${cands.length
          ? `<div class="affectation"><select data-choix="${i.id}" aria-label="Véhicule">${options}</select>
               <button class="btn btn-ok" data-valider="${i.id}">Valider</button></div>`
          : `<p class="alerte">Aucun moyen compatible disponible (${(etat.types[i.type]?.vehicules || []).join(" / ")})</p>`}
      </article>`;
  }

  function ficheCours(i) {
    const v = etat.vehicules.get(i.vehiculeId);
    const info = v
      ? `<div class="moyen"><i class="rond" style="background:${COUL_VEHICULE[v.statut]}"></i><strong>${v.id}</strong>
           <span>${LIB_VEHICULE[v.statut]}</span>${v.statut === "en_route" ? `<span>${resteKm(v, etat.itineraires.get(v.id), i).toFixed(1)} km</span>` : ""}</div>`
      : "";
    return `<article class="fiche" data-incident="${i.id}">${entete(i)}${info}</article>`;
  }

  function vueMoyens() {
    const vs = [...etat.vehicules.values()];
    const totaux = Object.keys(LIB_VEHICULE)
      .map((s) => `<span class="chip"><i class="rond" style="background:${COUL_VEHICULE[s]}"></i>${LIB_VEHICULE[s]} <strong>${vs.filter((v) => v.statut === s).length}</strong></span>`)
      .join("");
    const lignes = etat.casernes.map((c) => {
      const lesV = vs.filter((v) => v.caserneId === c.id);
      return `<h4>${esc(c.nom)}</h4>${lesV.map((v) => `
        <div class="ligne-veh" data-vehicule="${v.id}">
          <i class="rond" style="background:${COUL_VEHICULE[v.statut]}"></i><strong>${v.id}</strong>
          <span>${LIB_VEHICULE[v.statut]}</span><span class="droite">${v.incidentId ? `→ ${v.incidentId}` : ""}${v.pilote ? " 📟" : ""}</span>
        </div>`).join("")}`;
    }).join("");
    return `<div class="totaux">${totaux}</div><p class="note">📟 = véhicule équipé d'une tablette terrain</p>${lignes}`;
  }

  function vueJournal() {
    if (!etat.journal.length) return `<p class="vide">Aucun événement.</p>`;
    return etat.journal
      .map((e) => `<div class="j j-${e.niveau}" ${e.incidentId ? `data-incident="${e.incidentId}"` : ""}>
          <time>${heure(e.heure, true)}</time><span>${e.niveau === "terrain" ? "📟 " : ""}${esc(e.texte)}</span></div>`)
      .join("");
  }

  // ------------------------------------------------------------ rendu
  function rendre() {
    const traiter = parStatut(A_TRAITER);
    const cours = parStatut(EN_COURS);
    vue.querySelector("#n-traiter").textContent = traiter.length;
    vue.querySelector("#n-cours").textContent = cours.length;

    if (onglet === "journal") dernierVu = etat.journal[0]?.id || 0;
    const nonLus = etat.journal.filter((e) => e.niveau === "terrain" && e.id > dernierVu).length;
    const nMsg = vue.querySelector("#n-msg");
    nMsg.hidden = !nonLus;
    nMsg.textContent = nonLus;

    // L'onglet « À traiter » contient des listes déroulantes : on ne le redessine
    // que si son contenu change vraiment (pas à chaque mouvement de véhicule).
    let html;
    if (onglet === "traiter") {
      const sig = traiter.map((i) => [i.id, i.statut, i.gravite, i.proposition?.vehiculeId, i.refus, candidats(i).map((c) => `${c.v.id}${c.s ?? ""}`)].join(":")).join("|");
      if (sig === signature) return rendreCarte();
      signature = sig;
      html = traiter.length ? traiter.map(ficheTraiter).join("") : `<p class="vide">Aucun incident en attente de validation.</p>`;
    } else if (onglet === "cours") {
      html = cours.length ? cours.map(ficheCours).join("") : `<p class="vide">Aucune intervention en cours.</p>`;
    } else if (onglet === "moyens") html = vueMoyens();
    else html = vueJournal();

    if (html !== dernierHtml) {
      dernierHtml = html;
      const defil = liste.scrollTop;
      liste.innerHTML = html;
      liste.scrollTop = defil;
    }
    rendreCarte();
  }

  function rendreCarte() {
    if (!carteOk) return;
    const actifs = [...etat.incidents.values()].filter((i) => i.statut !== "clos");
    carte.maj("incidents", actifs.map(featIncident));
    carte.maj("vehicules", [...etat.vehicules.values()].map((v) => featVehicule(v)));
    // itinéraires routiers (vers l'incident ou retour en caserne)
    carte.maj("missions", [...etat.vehicules.values()]
      .filter((v) => v.statut !== "sur_place")
      .map((v) => featTrajet(v, etat.itineraires.get(v.id), etat.incidents.get(v.incidentId), { couleur: COUL_VEHICULE[v.statut] })));
    carte.maj("casernes", etat.casernes.map(featCaserne));
  }

  // ------------------------------------------------------------ carte
  function ouvrirPopup(lngLat, html) {
    popup?.remove();
    popup = new mapboxgl.Popup({ offset: 14, maxWidth: "320px" }).setLngLat(lngLat).setHTML(html).addTo(carte.map);
  }
  const popupIncident = (i) =>
    ouvrirPopup([i.lng, i.lat], `<div class="pop fiche">${entete(i)}
      ${i.vehiculeId ? `<p>Moyen engagé : <strong>${i.vehiculeId}</strong></p>` : ""}
      ${i.proposition ? `<p>Proposition : <strong>${i.proposition.vehiculeId}</strong> (${i.proposition.distanceKm} km${duree(i.proposition.dureeS)})</p>` : ""}</div>`);
  const popupVehicule = (v) =>
    ouvrirPopup([v.lng, v.lat], `<div class="pop"><strong>${v.id}</strong> — ${v.type}<br>${esc(caserne(v.caserneId))}<br>
      <span class="statut">${LIB_VEHICULE[v.statut]}</span>${v.incidentId ? ` → ${v.incidentId}` : ""}</div>`);

  function centrer(o) {
    if (!o) return;
    carte.map.flyTo({ center: [o.lng, o.lat], zoom: Math.max(carte.map.getZoom(), 13.5) });
    if (o.gravite) popupIncident(o);
    else popupVehicule(o);
  }

  carte.pret.then(() => {
    carteOk = true;
    rendreCarte();
    carte.surClic("incidents", (p) => !placement && popupIncident(etat.incidents.get(p.id)));
    carte.surClic("vehicules", (p) => !placement && popupVehicule(etat.vehicules.get(p.id)));
    carte.map.on("click", (e) => placement && formulaireAjout(e.lngLat));
  });

  // ------------------------------------------------------------ ajout manuel d'incident
  function modePlacement(actif) {
    placement = actif;
    vue.querySelector("#bandeau").hidden = !actif;
    vue.querySelector("#btn-ajout").hidden = actif;
    carte.map.getCanvas().style.cursor = actif ? "crosshair" : "";
  }

  // Adresse trouvée par la recherche : proposer d'y déclarer un incident.
  window.addEventListener("adresse", ({ detail: a }) => {
    const div = document.createElement("div");
    div.className = "pop-adresse";
    div.innerHTML = `<strong>${esc(a.nom)}</strong><small>${esc(a.detail)}</small>
      <button class="btn btn-primaire">＋ Déclarer un incident ici</button>`;
    div.querySelector("button").onclick = () => formulaireAjout({ lng: a.lng, lat: a.lat }, `${a.nom}, ${a.detail}`);
    popup?.remove();
    popup = new mapboxgl.Popup({ offset: 40, maxWidth: "300px" }).setLngLat([a.lng, a.lat]).setDOMContent(div).addTo(carte.map);
  });

  function formulaireAjout(lngLat, adresse = "") {
    modePlacement(false);
    const types = Object.entries(etat.types).map(([k, t]) => `<option value="${k}">${esc(t.libelle)}</option>`).join("");
    const form = document.createElement("form");
    form.className = "form-ajout";
    form.innerHTML = `
      <h3>Nouvel incident</h3>
      <label>Type<select name="type">${types}</select></label>
      <label>Gravité<select name="gravite">${[1, 2, 3, 4, 5].map((g) => `<option ${g === 3 ? "selected" : ""}>${g}</option>`).join("")}</select></label>
      <label>Description<textarea name="description" rows="2" maxlength="500" placeholder="Adresse, appelant, détails…">${esc(adresse)}</textarea></label>
      <p class="note">${lngLat.lat.toFixed(5)}, ${lngLat.lng.toFixed(5)}</p>
      <div class="actions"><button type="button" class="btn" data-annuler>Annuler</button><button class="btn btn-primaire">Déclarer</button></div>`;
    popup?.remove();
    popup = new mapboxgl.Popup({ closeOnClick: false, maxWidth: "320px" }).setLngLat(lngLat).setDOMContent(form).addTo(carte.map);
    form.querySelector("[data-annuler]").onclick = () => popup.remove();
    form.onsubmit = async (e) => {
      e.preventDefault();
      const f = new FormData(form);
      form.querySelector(".btn-primaire").disabled = true;
      try {
        const i = await api.post("/incidents", {
          type: f.get("type"), gravite: +f.get("gravite"), description: f.get("description"),
          lng: lngLat.lng, lat: lngLat.lat,
        });
        popup.remove();
        carte.retirerRepere();
        toast(`${i.id} déclaré — ${i.proposition ? `proposition : ${i.proposition.vehiculeId}` : "aucun moyen disponible"}`, "ok");
      } catch (err) {
        toast(err.message, "erreur");
        form.querySelector(".btn-primaire").disabled = false;
      }
    };
  }

  vue.querySelector("#btn-ajout").onclick = () => { popup?.remove(); modePlacement(true); };
  vue.querySelector("#btn-annuler").onclick = () => modePlacement(false);
  document.addEventListener("keydown", (e) => e.key === "Escape" && placement && modePlacement(false));

  // ------------------------------------------------------------ interactions liste
  vue.querySelectorAll("[data-onglet]").forEach((b) =>
    b.addEventListener("click", () => {
      onglet = b.dataset.onglet;
      vue.querySelectorAll("[data-onglet]").forEach((x) => {
        x.classList.toggle("actif", x === b);
        x.setAttribute("aria-selected", x === b);
      });
      placerCurseur();
      signature = "";
      liste.scrollTop = 0;
      rendre();
    }));

  liste.addEventListener("change", (e) => {
    if (e.target.dataset.choix) choix[e.target.dataset.choix] = e.target.value;
  });

  liste.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-valider]");
    if (btn) {
      const id = btn.dataset.valider;
      const vehiculeId = liste.querySelector(`select[data-choix="${id}"]`)?.value;
      btn.disabled = true;
      try {
        await api.post(`/incidents/${id}/valider`, { vehiculeId });
        toast(`Intervention ${id} validée — ordre envoyé à ${vehiculeId}`, "ok");
        delete choix[id];
      } catch (err) {
        toast(err.message, "erreur");
        btn.disabled = false;
      }
      return;
    }
    if (e.target.closest("select")) return;
    const el = e.target.closest("[data-incident],[data-vehicule]");
    if (el) centrer(el.dataset.incident ? etat.incidents.get(el.dataset.incident) : etat.vehicules.get(el.dataset.vehicule));
  });

  // Curseur du contrôle segmenté : glisse sous l'onglet actif.
  const curseur = vue.querySelector(".curseur");
  function placerCurseur() {
    const actif = vue.querySelector("[data-onglet].actif");
    curseur.style.width = `${actif.offsetWidth}px`;
    curseur.style.transform = `translateX(${actif.offsetLeft - 2}px)`;
  }
  new ResizeObserver(placerCurseur).observe(vue.querySelector(".onglets"));

  store.abonner(rendre);
  rendre();
}
