# 0001 — Docker Desktop, une brique = un dossier

- **Date** : 2026-12-09
- **Statut** : acceptée
- **Décidé par** : Alexis

## Contexte
Plusieurs briques (apps, Keycloak, service Décision, simulation, relais radio, BDD) sont développées par des personnes différentes, sur Windows avec Docker Desktop. Portainer sert à les administrer.

## Décision
- Chaque brique a **son dossier** (`infra/<nom>` ou `services/<nom>`) avec son `Dockerfile` et son `docker-compose.yml`.
- Le `docker-compose.yml` racine les assemble par `include`.
- Toutes les briques partagent le réseau **`projet_net`**.

## Pourquoi
Chaque équipe travaille sur sa brique sans toucher aux autres, et peut la lancer seule. `include` (Compose ≥ 2.20) évite un compose géant.

## Conséquences
- Ajouter une brique = créer son dossier + l'ajouter dans l'`include` (des emplacements sont prévus en commentaire).
- Labels `projet.role` / `projet.service` pour filtrer dans Portainer.
- Le volume `portainer_data` garde ce nom, pour conserver les données de Portainer.
