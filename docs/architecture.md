# Architecture — v2

Ce document correspond aux schémas `Architecture_SDMIS.png` (fonctionnel) et `Sequence_SDMIS.png` (séquence).
La zone couverte est la **Métropole de Lyon**.

## Correspondance schéma → conteneurs

| Brique du schéma | Conteneur | État |
|---|---|---|
| App QG : supervision cartographique, ajout manuel, gestion et pré-affectation des incidents (interface) | `map`, interface **QG / Hotline** | ✅ v2 |
| App Terrain : tablette / remontée d'informations | `map`, interface **Terrain** | ✅ v2 |
| Décision (pré-affectation, BDD, SSE) | `decision-mock`, alias `decision` | 🟡 mock, à remplacer par `decision-java` |
| Simulation incidents | intégrée au mock | 🟡 à extraire dans `services/simulation` |
| Simulation véhicules | intégrée au mock | 🟡 à extraire |
| Relais + micro:bit (émission / réception GPS) | route `/api/radio/position` prévue | ⬜ `services/relais-microbit` |
| Identification QG / terrain | `keycloak` (realm `sdmis`) | ✅ v2 |
| Administration Docker | `portainer` | ✅ |

## Vue d'ensemble

```
                          Navigateur (PC QG / tablette terrain)
              ┌──────────────────────┬───────────────────────┬─────────────────────┐
              │ http://localhost:8080│ http://localhost:8081 │ https://localhost:9443
              ▼                      ▼                       ▼
     ┌─────────────────┐    ┌─────────────────┐     ┌─────────────────┐
     │ map (nginx)     │    │ keycloak        │     │ portainer       │
     │ #/qg  #/terrain │    │ realm sdmis     │     └─────────────────┘
     └────────┬────────┘    └────────▲────────┘
              │ /api/*  (REST + SSE)  │ JWKS (vérif. des jetons)
              ▼                       │
     ┌──────────────────────────────────────┐  alias réseau « decision »
     │ decision-mock  →  demain decision-java│◀──── simulation      (POST /api/simulation/…)
     │ pré-affectation · ordres · SSE        │◀──── relais-microbit (POST /api/radio/…)
     └──────────────────────────────────────┘────▶ postgres (BDD équipes, véhicules, incidents)
                        réseau partagé : projet_net
```

## Choix de l'interface selon le jeton Keycloak

1. La web app redirige vers Keycloak (client public `sdmis-web`, code + PKCE).
2. Elle lit `realm_access.roles` dans le jeton :
   - `operateur_qg` → `#/qg` (supervision, validation des interventions)
   - `equipe_terrain` → `#/terrain` (mission du véhicule associé au compte)
   - les deux rôles → écran de choix, avec bascule dans la barre du haut
   - aucun des deux → accès refusé
3. **Le serveur revérifie le rôle à chaque appel.** Le front ne fait qu'afficher, ce n'est pas lui qui sécurise.

Comptes de démonstration (mot de passe = identifiant) :

| Compte | Rôles | Véhicule |
|---|---|---|
| `operateur` | operateur_qg | – |
| `terrain1` | equipe_terrain | VSAV-CONF |
| `terrain2` | equipe_terrain | FPT-CORN |
| `chef` | les deux | VSAV-CORN |

## Brancher une nouvelle brique

1. Créer `services/<nom>/` avec son `Dockerfile` et son `docker-compose.yml`, sur le réseau `projet_net`.
2. L'ajouter dans l'`include` du `docker-compose.yml` racine (des emplacements sont déjà prévus en commentaire).
3. Parler au service Décision via `http://decision:8080/api/...` en respectant le contrat **[docs/api.md](api.md)**.
4. **Remplacer le mock par le service Java** : donner au conteneur Java l'alias réseau `decision`, puis retirer `decision-mock` de l'`include`. La web app n'est pas modifiée.

## Conventions

- Une brique = un dossier = un `docker-compose.yml` autonome.
- Labels `projet.role` (`infra` / `app`) et `projet.service` pour filtrer dans Portainer.
- Les secrets restent dans `.env`, jamais commité. `.env.example` ne contient que des valeurs factices.

## Ports

| Service | Port hôte | Port conteneur |
|---|---|---|
| map (web app) | 8080 | 80 |
| keycloak | 8081 | 8080 |
| decision-mock (débogage) | 8090 | 8080 |
| portainer | 9443 | 9443 |
