# 0007 — Front sans build, code commun partagé

- **Date** : 2026-12-09
- **Statut** : acceptée
- **Décidé par** : Alexis

## Contexte
Trois fronts (portail, QG, Terrain) partagent la connexion Keycloak, la carte, le client API et les styles.

## Décision
- JavaScript natif en **modules ES**, servi tel quel par **nginx**. Pas de npm, pas de bundler.
- Bibliothèques par CDN, versions figées : Mapbox GL JS **v3.9.0**, keycloak-js **26.2.5**.
- Code partagé dans **`services/commun/`** (`web/` = JS et CSS, `docker/` = config nginx et script de config). Il est copié dans chaque image via `additional_contexts: commun: ../commun` et servi sous `/commun/`.
- `config.js` est généré au démarrage du conteneur (`40-app-config.sh`) à partir de l'environnement : token Mapbox, URL Keycloak, client, URL des apps.

## Pourquoi
Pas de chaîne de build à installer sur les postes Windows, et une modification se voit après un simple `docker compose up -d --build`. Le code commun n'est pas dupliqué.

## Conséquences
- Modifier `services/commun` impose de **reconstruire les 3 images**.
- Si le front grossit (formulaires complexes, tests), on pourra passer à Vite. Ce serait une nouvelle décision.
