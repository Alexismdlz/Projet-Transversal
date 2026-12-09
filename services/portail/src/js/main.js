// Portail d'entrée unique (http://localhost:8080).
// 1. Connexion via Keycloak (client sdmis-portail, ouvert à tout utilisateur authentifié)
// 2. Lecture des rôles du jeton -> redirection vers l'app correspondante
//    (la session Keycloak est partagée : l'app s'ouvre sans redemander le mot de passe)
// 3. Arrivé sur l'app, c'est Keycloak qui fait barrière (flux acces-qg / acces-terrain).
import { initAuth } from "../commun/js/auth.js";
import { esc } from "../commun/js/ui.js";

const cfg = window.MAP_CONFIG;
const APPS = [
  { role: "operateur_qg", url: cfg.apps.qg, nom: "QG / Hotline", icone: "🖥️", desc: "Supervision, validation des interventions, suivi des moyens" },
  { role: "equipe_terrain", url: cfg.apps.terrain, nom: "Terrain", icone: "🚒", desc: "Tablette embarquée : mission, statut, remontée d'informations" },
];
const app = document.getElementById("app");

function ecran(contenu) {
  app.innerHTML = `<div class="ecran"><div class="logo grand">SDMIS</div>${contenu}</div>`;
}

async function main() {
  let auth;
  try {
    auth = await initAuth(cfg.keycloak);
  } catch {
    ecran(`<h1>Keycloak injoignable</h1><p class="sous">Keycloak met environ 30 s à démarrer.</p>
      <div class="actions"><button class="btn btn-primaire" onclick="location.reload()">Réessayer</button></div>`);
    return;
  }

  const autorisees = APPS.filter((a) => auth.aRole(a.role));
  if (autorisees.length === 1) {
    ecran(`<p class="sous">Redirection vers l'app ${esc(autorisees[0].nom)}…</p>`);
    location.replace(autorisees[0].url);
    return;
  }

  if (!autorisees.length) {
    ecran(`<h1>Aucun accès</h1>
      <p class="sous">Le compte <strong>${esc(auth.utilisateur())}</strong> n'a accès à aucune application SDMIS. Contactez un administrateur.</p>
      <div class="actions"><button class="btn btn-primaire" id="deco">Se déconnecter</button></div>`);
  } else {
    ecran(`<h1>Bonjour ${esc(auth.nom())}</h1><p class="sous">Choisissez votre application :</p>
      <div class="tuiles">${autorisees.map((a) => `
        <a class="tuile" href="${esc(a.url)}"><span class="icone">${a.icone}</span><strong>${esc(a.nom)}</strong><small>${esc(a.desc)}</small></a>`).join("")}
      </div>
      <button class="btn btn-discret" id="deco">Se déconnecter</button>`);
  }
  app.querySelector("#deco").onclick = auth.deconnexion;
}

main();
