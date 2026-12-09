#!/bin/sh
# Génère /usr/share/nginx/html/config.js au démarrage du conteneur.
# Le token n'est donc jamais écrit dans l'image ni dans le code source.
set -e

if [ -z "$MAPBOX_TOKEN" ]; then
  echo "[map] ATTENTION : MAPBOX_TOKEN est vide, la carte ne s'affichera pas." >&2
fi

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
    clientId: "${KEYCLOAK_CLIENT_ID:-sdmis-web}"
  }
};
EOF

echo "[map] config.js généré (Keycloak=${KEYCLOAK_URL:-http://localhost:8081}, API=${DECISION_UPSTREAM})"
