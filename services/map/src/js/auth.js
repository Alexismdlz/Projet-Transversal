// Authentification Keycloak (OIDC, code + PKCE).
// Le rôle présent dans le jeton décide de l'interface : operateur_qg ou equipe_terrain.
import Keycloak from "https://cdn.jsdelivr.net/npm/keycloak-js@26.2.5/+esm";

export async function initAuth({ url, realm, clientId }) {
  // Vérifie d'abord que Keycloak répond, pour afficher un message clair sinon
  await fetch(`${url}/realms/${realm}/.well-known/openid-configuration`, { mode: "no-cors" });

  const kc = new Keycloak({ url, realm, clientId });
  await kc.init({
    onLoad: "login-required",
    pkceMethod: "S256",
    checkLoginIframe: false,
    responseMode: "query", // le fragment (#/qg, #/terrain) sert au routage
  });

  // Rafraîchit le jeton avant expiration
  setInterval(() => kc.updateToken(60).catch(() => kc.login()), 30000);

  const p = () => kc.tokenParsed || {};
  return {
    token: () => kc.token,
    rafraichir: () => kc.updateToken(30).catch(() => kc.login()),
    aRole: (r) => kc.hasRealmRole(r),
    utilisateur: () => p().preferred_username,
    nom: () => [p().given_name, p().family_name].filter(Boolean).join(" ") || p().preferred_username,
    deconnexion: () => kc.logout({ redirectUri: `${location.origin}/` }),
  };
}
