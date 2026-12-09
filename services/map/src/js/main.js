// Point d'entrée : connexion Keycloak, puis choix de l'interface selon le rôle du jeton.
//   operateur_qg   -> #/qg       (supervision, validation des interventions)
//   equipe_terrain -> #/terrain  (tablette embarquée)
// Un compte qui a les deux rôles choisit son interface et peut basculer.
import { initAuth } from "./auth.js";
import { creerApi } from "./api.js";
import { creerEtat } from "./etat.js";
import { demarrerQG } from "./qg.js";
import { demarrerTerrain } from "./terrain.js";
import { esc } from "./ui.js";

const INTERFACES = {
  qg: { role: "operateur_qg", titre: "Supervision QG — Hotline", court: "QG / Hotline", icone: "🖥️",
        desc: "Carte de supervision, validation des interventions, suivi des moyens" },
  terrain: { role: "equipe_terrain", titre: "Application Terrain", court: "Terrain", icone: "🚒",
             desc: "Ordre de mission, statut du véhicule, remontée d'informations" },
};

const app = document.getElementById("app");

function ecran(titre, texte, actions = []) {
  app.innerHTML = `<div class="ecran">
      <div class="logo grand">SDMIS</div>
      <h1>${esc(titre)}</h1><p class="sous">${texte}</p>
      <div class="actions">${actions.map((a, n) => `<button class="btn ${n ? "" : "btn-primaire"}" data-n="${n}">${esc(a.label)}</button>`).join("")}</div>
    </div>`;
  app.querySelectorAll("[data-n]").forEach((b) => (b.onclick = actions[+b.dataset.n].fn));
}

function ecranChoix(auth, dispo) {
  app.innerHTML = `<div class="ecran">
      <div class="logo grand">SDMIS</div>
      <h1>Bonjour ${esc(auth.nom())}</h1>
      <p class="sous">Votre compte donne accès à deux interfaces :</p>
      <div class="tuiles">${dispo.map((k) => {
        const it = INTERFACES[k];
        return `<a class="tuile" href="#/${k}"><span class="icone">${it.icone}</span><strong>${it.court}</strong><small>${it.desc}</small></a>`;
      }).join("")}</div>
      <button class="btn btn-discret" id="deco">Se déconnecter</button>
    </div>`;
  app.querySelector("#deco").onclick = auth.deconnexion;
}

function lancer(mode, auth, dispo) {
  const it = INTERFACES[mode];
  const autre = dispo.find((k) => k !== mode);
  document.body.dataset.mode = mode;
  document.title = `SDMIS — ${it.court}`;
  app.innerHTML = `
    <header class="barre">
      <div class="marque"><span class="logo">SDMIS</span><span class="titre">${it.titre}</span><span class="zone">Lyon</span></div>
      <div class="droite">
        <span id="flux" class="flux hors">Hors ligne</span>
        ${autre ? `<a class="btn btn-discret" href="#/${autre}">↔ ${INTERFACES[autre].court}</a>` : ""}
        <span class="utilisateur" title="${esc(auth.utilisateur())}">${esc(auth.nom())}</span>
        <button class="btn btn-discret" id="deco">Déconnexion</button>
      </div>
    </header>
    <main id="vue" class="vue"></main>`;
  app.querySelector("#deco").onclick = auth.deconnexion;

  const api = creerApi(auth);
  const store = creerEtat();
  const indicateur = app.querySelector("#flux");
  api.flux(store.handlers, (ok) => {
    indicateur.className = `flux ${ok ? "ok" : "hors"}`;
    indicateur.textContent = ok ? "Temps réel" : "Reconnexion…";
  });
  (mode === "qg" ? demarrerQG : demarrerTerrain)(app.querySelector("#vue"), { api, store });
}

async function main() {
  const cfg = window.MAP_CONFIG || {};
  if (!cfg.token) return ecran("Configuration incomplète", "MAPBOX_TOKEN manquant : renseigne-le dans <code>.env</code> puis relance le conteneur <code>map</code>.");

  let auth;
  try {
    auth = await initAuth(cfg.keycloak);
  } catch (e) {
    return ecran("Keycloak injoignable",
      `Impossible de joindre <code>${esc(cfg.keycloak.url)}</code>. Keycloak met environ 30 s à démarrer.`,
      [{ label: "Réessayer", fn: () => location.reload() }]);
  }

  const dispo = Object.keys(INTERFACES).filter((k) => auth.aRole(INTERFACES[k].role));
  if (!dispo.length)
    return ecran("Accès refusé",
      `Le compte <strong>${esc(auth.utilisateur())}</strong> n'a ni le rôle <code>operateur_qg</code> ni <code>equipe_terrain</code>.`,
      [{ label: "Se déconnecter", fn: auth.deconnexion }]);

  window.addEventListener("hashchange", () => location.reload());
  const demande = location.hash.replace(/^#\/?/, "");
  const mode = dispo.includes(demande) ? demande : dispo.length === 1 ? dispo[0] : null;
  if (!mode) return ecranChoix(auth, dispo);
  if (demande !== mode) history.replaceState(null, "", `#/${mode}`);
  lancer(mode, auth, dispo);
}

main();
