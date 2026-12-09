// Portail d'entrée unique (http://localhost:8080).
// 1. Connexion via Keycloak (client sdmis-portail, ouvert à tout utilisateur authentifié)
// 2. Lecture des rôles du jeton -> redirection vers l'app correspondante
//    (la session Keycloak est partagée : l'app s'ouvre sans redemander le mot de passe)
// 3. Arrivé sur l'app, c'est Keycloak qui fait barrière (flux acces-qg / acces-terrain).

import { initAuth } from "../commun/js/auth.js";
import { esc, initiales } from "../commun/js/ui.js";
import { themeCourant } from "../commun/js/theme.js";

const cfg = window.MAP_CONFIG;
const APPS = [
  { role: "operateur_qg", url: cfg.apps.qg, nom: "QG / Hotline", icone: "🖥️", desc: "Supervision, validation des interventions, suivi des moyens" },
  { role: "equipe_terrain", url: cfg.apps.terrain, nom: "Terrain", icone: "🚒", desc: "Tablette embarquée : mission, statut, remontée d'informations" },
];
const app = document.getElementById("app");

/** Vue de Lyon (API Static Images de Mapbox), selon le thème. */
function urlFond() {
  if (!cfg.token) return null;
  const style = themeCourant() === "sombre" ? "dark-v11" : "light-v11";
  return `https://api.mapbox.com/styles/v1/mapbox/${style}/static/4.8320,45.7600,13.4,-17.6,50/1280x900?attribution=false&logo=false&access_token=${encodeURIComponent(cfg.token)}`;
}

/** Fond plein écran (vue de Lyon floutée si un token Mapbox est fourni) et contenu en verre dépoli. */
function scene(contenu) {
  const fond = urlFond();
  app.innerHTML = `<div class="scene">${fond ? `<img class="fond-carte" alt="" src="${esc(fond)}">` : ""}${contenu}</div>`;
}

function ecran(titre, texte, actions = "") {
  scene(`<div class="ecran verre epais"><div class="logo grand">SDMIS</div>${titre ? `<h1>${titre}</h1>` : ""}<p class="sous">${texte}</p>${actions}</div>`);
}

async function main() {
  let auth;
  try {
    auth = await initAuth(cfg.keycloak);
  } catch {
    ecran("Keycloak injoignable", "Keycloak met environ 30 s à démarrer.",
      `<div class="actions"><button class="btn btn-primaire" onclick="location.reload()">Réessayer</button></div>`);
    return;
  }

  const autorisees = APPS.filter((a) => auth.aRole(a.role));
  if (autorisees.length === 1) {
    ecran("", `Redirection vers l'app ${esc(autorisees[0].nom)}…`, `<span class="chargement"></span>`);
    location.replace(autorisees[0].url);
    return;
  }

  if (!autorisees.length) {
    ecran("Aucun accès",
      `Le compte <strong>${esc(auth.utilisateur())}</strong> n'a accès à aucune application SDMIS. Contactez un administrateur.`,
      `<div class="actions"><button class="btn btn-primaire" id="deco">Se déconnecter</button></div>`);
  } else {
    scene(`<div class="ecran choix-app verre epais">
        <div class="logo grand">SDMIS</div>
        <h1>Bonjour ${esc(auth.nom())}</h1>
        <p class="sous">Choisissez votre espace de travail</p>
        <div class="tuiles">${autorisees.map((a) => `
          <a class="tuile" href="${esc(a.url)}"><span class="icone">${a.icone}</span>
            <span><strong>${esc(a.nom)}</strong><small>${esc(a.desc)}</small></span><span class="chevron">›</span></a>`).join("")}
        </div>
        <div class="pied"><span class="avatar">${esc(initiales(auth.nom()))}</span><span>${esc(auth.utilisateur())}</span>
          <button class="btn btn-discret" id="deco">Se déconnecter</button></div>
      </div>`);
  }
  app.querySelector("#deco").onclick = auth.deconnexion;
}

main();
