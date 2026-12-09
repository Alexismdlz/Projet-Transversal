// Socle commun aux apps QG et Terrain : connexion Keycloak, barre du haut, flux SSE.
//
// La BARRIÈRE d'accès est dans Keycloak : chaque app a son client (sdmis-qg / sdmis-terrain)
// lié à un flux d'authentification qui refuse de délivrer un jeton sans le bon rôle.
// Le contrôle ci-dessous n'est qu'une ceinture de sécurité supplémentaire,
// et l'API revérifie le rôle à chaque appel.
import { initAuth } from "./auth.js";
import { creerApi } from "./api.js";
import { creerEtat } from "./etat.js";
import { esc } from "./ui.js";

/**
 * @param role   rôle Keycloak exigé par cette app
 * @param autre  { role, app, nom } : l'autre app, proposée en lien si l'utilisateur y a aussi droit
 */
export async function lancerApp({ role, titre, autre, demarrer }) {
  const app = document.getElementById("app");
  const cfg = window.MAP_CONFIG || {};

  const ecran = (t, texte, actions = []) => {
    app.innerHTML = `<div class="ecran">
        <div class="logo grand">SDMIS</div>
        <h1>${esc(t)}</h1><p class="sous">${texte}</p>
        <div class="actions">${actions.map((a, n) => `<button class="btn ${n ? "" : "btn-primaire"}" data-n="${n}">${esc(a.label)}</button>`).join("")}</div>
      </div>`;
    app.querySelectorAll("[data-n]").forEach((b) => (b.onclick = actions[+b.dataset.n].fn));
  };

  if (!cfg.token)
    return ecran("Configuration incomplète", "MAPBOX_TOKEN manquant : renseigne-le dans <code>.env</code> puis relance le conteneur.");

  let auth;
  try {
    auth = await initAuth(cfg.keycloak);
  } catch {
    return ecran("Keycloak injoignable",
      `Impossible de joindre <code>${esc(cfg.keycloak?.url)}</code>. Keycloak met environ 30 s à démarrer.`,
      [{ label: "Réessayer", fn: () => location.reload() }]);
  }

  if (!auth.aRole(role))
    return ecran("Accès refusé", `Le compte <strong>${esc(auth.utilisateur())}</strong> n'a pas le rôle <code>${esc(role)}</code>.`,
      [{ label: "Retour à l'accueil", fn: () => (location.href = cfg.portail) }, { label: "Se déconnecter", fn: auth.deconnexion }]);

  const urlAutre = autre && auth.aRole(autre.role) ? cfg.apps?.[autre.app] : null;
  document.title = `SDMIS — ${titre}`;
  app.innerHTML = `
    <header class="barre">
      <div class="marque"><span class="logo">SDMIS</span><span class="titre">${esc(titre)}</span><span class="zone">Lyon</span></div>
      <div class="droite">
        <span id="flux" class="flux hors">Hors ligne</span>
        ${urlAutre ? `<a class="btn btn-discret" href="${esc(urlAutre)}">↗ App ${esc(autre.nom)}</a>` : ""}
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
  demarrer(app.querySelector("#vue"), { api, store });
}
