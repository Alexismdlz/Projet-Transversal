FROM nginx:1.27-alpine

# Adresse du service Décision sur projet_net (mock aujourd'hui, Java demain)
ENV DECISION_UPSTREAM=decision:8080

# Template nginx : rendu au démarrage par l'entrypoint officiel (envsubst)
COPY docker/nginx.conf.template /etc/nginx/templates/default.conf.template

# Génère config.js (token Mapbox, Keycloak) au démarrage
COPY docker/40-map-config.sh /docker-entrypoint.d/40-map-config.sh
RUN sed -i 's/\r$//' /docker-entrypoint.d/40-map-config.sh \
 && chmod +x /docker-entrypoint.d/40-map-config.sh

COPY src/ /usr/share/nginx/html/

HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD wget -qO- http://127.0.0.1/health || exit 1

EXPOSE 80
