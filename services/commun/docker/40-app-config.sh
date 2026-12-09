#!/bin/sh
# Génère /usr/share/nginx/html/config.js au démarrage du conteneur (portail, app QG ou app Terrain).
# Aucun secret ni URL n'est donc écrit dans l'image ou le code source.
set -e

cat > /usr/share/nginx/html/config.js <<EOF
window.MAP_CONFIG = {
  token: "${MAPBOX_TOKEN}",
  style: "${MAP_STYLE:-mapbox://styles/mapbox/light-v11}",
  center: [4.8357, 45.7578],
  zoom: 12,
  bounds: [[4.60, 45.55], [5.15, 45.95]],
  keycloak: {
    url: "${KEYCLOAK_URL:-http://localhost:8081}",
    realm: "${KEYCLOAK_REALM:-sdmis}",
    clientId: "${KEYCLOAK_CLIENT_ID}"
  },
  // URL publiques : portail d'entrée et apps (redirections selon le rôle)
  portail: "${PORTAIL_URL:-http://localhost:8080}",
  apps: { qg: "${QG_URL:-http://localhost:8083}", terrain: "${TERRAIN_URL:-http://localhost:8082}" }
};
EOF

echo "[app] config.js généré (client Keycloak=${KEYCLOAK_CLIENT_ID})"
