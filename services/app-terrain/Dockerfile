# App Terrain (tablettes). Le socle commun vient du contexte de build « commun » (../commun).
FROM nginx:1.27-alpine

# Adresse du service Décision sur projet_net (mock aujourd'hui, Java demain)
ENV DECISION_UPSTREAM=decision:8080

COPY --from=commun docker/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=commun docker/40-app-config.sh /docker-entrypoint.d/40-app-config.sh
RUN sed -i 's/\r$//' /docker-entrypoint.d/40-app-config.sh \
 && chmod +x /docker-entrypoint.d/40-app-config.sh

COPY --from=commun web/ /usr/share/nginx/html/commun/
COPY src/ /usr/share/nginx/html/

HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD wget -qO- http://127.0.0.1/health || exit 1

EXPOSE 80
