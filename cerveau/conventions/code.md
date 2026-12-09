# Conventions de code et Docker

## Langue
- Identifiants, commentaires, docs et messages d'interface **en français** (`creerIncident`, `vehicules`, `statut`).
- Les statuts sont des chaînes en `snake_case` français : `en_route`, `sur_place`, `en_attente_moyen`.

## Structure
- `infra/` : outillage (Keycloak, Portainer, plus tard Postgres).
- `services/` : briques applicatives. `services/commun` n'est pas un conteneur, c'est le socle front partagé.
- `docs/` : documentation de référence (architecture, contrat d'API, schémas).
- `cerveau/` : mémoire partagée (ce dossier).

## Docker
- Une brique = un dossier avec `Dockerfile` + `docker-compose.yml`, ajoutée dans l'`include` racine.
- Réseau `projet_net` obligatoire ; appeler les autres services **par leur nom** (`http://decision:8080`, `http://keycloak:8080`).
- Labels : `projet.role` (`infra` | `app`) et `projet.service`.
- Configuration par variables d'environnement, avec une valeur par défaut dans le compose et une entrée documentée dans `.env.example`.
- Un `HEALTHCHECK` par image dès que possible.

## Ports réservés

| Port | Service |
|---|---|
| 8080 | portail |
| 8081 | keycloak |
| 8082 | app-terrain |
| 8083 | app-qg |
| 8090 | decision-mock (débogage) |
| 9443 | portainer |

Nouvelle brique : prendre le premier port libre à partir de **8084**, puis mettre à jour ce tableau et `docs/architecture.md`.

## API
- Le contrat [`docs/api.md`](../../docs/api.md) **fait foi** : on le modifie d'abord, on code ensuite.
- Erreurs au format `{ "erreur": "message lisible" }` avec un code HTTP 4xx/5xx.

## Sécurité
- Toute route utilisateur exige un jeton Keycloak, et le rôle est vérifié **côté serveur**.
- Échapper toute donnée affichée en HTML (`esc()` dans `commun/web/js/ui.js`).
