// Socle commun aux apps QG et Terrain : connexion Keycloak, barre du haut, flux SSE.
//
// La BARRIÈRE d'accès est dans Keycloak : chaque app a son client (sdmis-qg / sdmis-terrain)
// lié à un flux d'authentification qui refuse de délivrer un jeton sans le bon rôle.
// Le contrôle ci-dessous n'est qu'une ceinture de sécurité supplémentaire,
// et l'API revérifie le rôle à chaque appel.
import { initAuth } from "./auth.js";
import { creerApi } from "./api.js";
import { creerEtat } from "./etat.js";
import { esc, initiales } from "./ui.js";
import { basculerTheme } from "./theme.js";
import { creerRecherche } from "./recherche.js";

const ICONE_THEME = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/></svg>';

/**
 * @param role   rôle Keycloak exigé par cette app
 * @param autre  { role, app, nom } : l'autre app, proposée en lien si l'utilisateur y a aussi droit
 */
export async function lancerApp({ role, titre, autre, demarrer }) {
  const app = document.getElementById("app");
  const cfg = window.MAP_CONFIG || {};

  const ecran = (t, texte, actions = []) => {
    app.innerHTML = `<div class="ecran-fond"></div><div class="ecran verre epais">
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
    <main id="vue" class="vue"></main>
    <header class="barre verre">
      <div class="marque"><span class="logo">SDMIS</span><span class="titre">${esc(titre)}</span><span class="zone">Métropole de Lyon</span></div>
      <div class="recherche" id="recherche"></div>
      <div class="droite">
        <span id="flux" class="flux hors">Hors ligne</span>
        ${urlAutre ? `<a class="btn btn-discret" href="${esc(urlAutre)}">App ${esc(autre.nom)} ↗</a>` : ""}
        <button class="btn btn-discret rond" id="theme" aria-label="Basculer clair / sombre" title="Clair / sombre">${ICONE_THEME}</button>
        <span class="utilisateur" title="${esc(auth.utilisateur())}"><span class="avatar">${esc(initiales(auth.nom()))}</span><span>${esc(auth.nom())}</span></span>
        <button class="btn btn-discret" id="deco">Déconnexion</button>
      </div>
    </header>`;
  app.querySelector("#deco").onclick = auth.deconnexion;
  app.querySelector("#theme").onclick = basculerTheme;
  creerRecherche(app.querySelector("#recherche"));

  const api = creerApi(auth);
  const store = creerEtat();
  const indicateur = app.querySelector("#flux");
  api.flux(store.handlers, (ok) => {
    indicateur.className = `flux ${ok ? "ok" : "hors"}`;
    indicateur.textContent = ok ? "Temps réel" : "Reconnexion…";
  });
  demarrer(app.querySelector("#vue"), { api, store });
}
