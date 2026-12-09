# Architecture

Ce document correspond aux schémas `Architecture_SDMIS.png` (fonctionnel) et `Sequence_SDMIS.png` (séquence).
La zone couverte est la **Métropole de Lyon**.

## Correspondance schéma → conteneurs

| Brique du schéma | Conteneur | État |
|---|---|---|
| App QG : supervision cartographique, ajout manuel, gestion et pré-affectation des incidents (interface) | `app-qg` (:8083) | ✅ |
| App Terrain : tablette / remontée d'informations | `app-terrain` (:8082) | ✅ |
| Opérateurs du QG / équipes terrain : identification | `keycloak` + `portail` (:8080) | ✅ |
| Décision (pré-affectation, BDD, SSE) | `decision-mock`, alias `decision` | 🟡 mock, à remplacer par `decision-java` |
| Simulation incidents | intégrée au mock | 🟡 à extraire dans `services/simulation` |
| Simulation véhicules | intégrée au mock | 🟡 à extraire |
| Relais + micro:bit (émission / réception GPS) | route `/api/radio/position` prévue | ⬜ `services/relais-microbit` |
| Administration Docker | `portainer` | ✅ |

## Vue d'ensemble

```
                               Navigateur
                                   │ 1. http://localhost:8080
                                   ▼
                          ┌─────────────────┐  2. connexion   ┌──────────────────────┐
                          │ portail         │◀──────────────▶│ keycloak (:8081)     │
                          │ lit le rôle     │                 │ realm sdmis          │
                          └────────┬────────┘                 │ = authentification   │
                 3. redirection    │                          │ + BARRIÈRE par rôle  │
            ┌──────────────────────┴───────────────┐          └──────────▲───────────┘
            ▼ operateur_qg                          ▼ equipe_terrain     │ 4. jeton délivré
   ┌─────────────────┐                     ┌─────────────────┐           │    seulement si le
   │ app-qg  (:8083) │                     │ app-terrain     │───────────┘    rôle correspond
   │ PC du QG        │                     │ (:8082) tablette│
   └────────┬────────┘                     └────────┬────────┘
            │ /api/*  (REST + SSE, jeton Bearer)     │
            └──────────────────┬─────────────────────┘
                               ▼
         ┌──────────────────────────────────────────┐ alias réseau « decision »
         │ decision-mock  →  demain decision-java    │◀── simulation      (POST /api/simulation/…)
         │ revérifie le rôle à chaque appel          │◀── relais-microbit (POST /api/radio/…)
         └──────────────────────────────────────────┘──▶ postgres (BDD équipes, véhicules, incidents)
                          réseau partagé : projet_net
```

## Accès : Keycloak, authentificateur et barrière

Il n'y a **qu'un seul conteneur Keycloak**. Chaque application y est déclarée comme un *client*, c'est-à-dire une porte d'entrée enregistrée :

| Client Keycloak | App | Qui peut obtenir un jeton |
|---|---|---|
| `sdmis-portail` | portail (:8080) | tout utilisateur authentifié |
| `sdmis-qg` | app-qg (:8083) | rôle **`operateur_qg`** uniquement |
| `sdmis-terrain` | app-terrain (:8082) | rôle **`equipe_terrain`** uniquement |

La barrière est un flux d'authentification Keycloak (`acces-qg`, `acces-terrain`), défini dans `infra/keycloak/realm/sdmis-realm.json` et rattaché au client :

1. identification : session SSO existante ou formulaire identifiant / mot de passe ;
2. si l'utilisateur **n'a pas** le rôle requis, Keycloak affiche « Accès refusé » et **aucun jeton n'est délivré**.

Le contrôle s'applique aussi à un utilisateur déjà connecté (session SSO). Un membre terrain connecté qui tente d'ouvrir l'app QG est refusé.

Il y a trois niveaux de défense :
1. **Keycloak** : pas de jeton sans le bon rôle ;
2. **l'app** : vérifie le rôle à l'affichage (ceinture de sécurité) ;
3. **l'API Décision** : revérifie le rôle du jeton à chaque appel.

### Comptes de démonstration (mot de passe = identifiant)

| Compte | Rôles | Véhicule (tablette) |
|---|---|---|
| `operateur` | operateur_qg | – |
| `terrain1` | equipe_terrain | VSAV-CONF |
| `terrain2` | equipe_terrain | FPT-CORN |
| `chef` | les deux | VSAV-CORN |

## Code partagé

`services/commun/` n'est pas un conteneur. C'est le socle partagé par le portail et les deux apps (connexion Keycloak, carte Mapbox Lyon, client API/SSE, styles, config nginx). Il est copié dans chaque image au build grâce à `additional_contexts` dans le compose.

## Brancher une nouvelle brique

1. Créer `services/<nom>/` avec son `Dockerfile` et son `docker-compose.yml`, sur le réseau `projet_net`.
2. L'ajouter dans l'`include` du `docker-compose.yml` racine (des emplacements sont déjà prévus en commentaire).
3. Parler au service Décision via `http://decision:8080/api/...` en respectant le contrat **[docs/api.md](api.md)**.
4. **Remplacer le mock par le service Java** : donner au conteneur Java l'alias réseau `decision`, puis retirer `decision-mock` de l'`include`. Les apps ne sont pas modifiées.
5. Une nouvelle app web à protéger demande : un client Keycloak, un flux `acces-<app>` (copier `acces-qg`) et un rôle dédié.

## Conventions

- Une brique = un dossier = un `docker-compose.yml` autonome.
- Labels `projet.role` (`infra` / `app`) et `projet.service` pour filtrer dans Portainer.
- Les secrets restent dans `.env`, jamais commité. `.env.example` ne contient que des valeurs factices.

## Ports

| Service | Port hôte | Port conteneur |
|---|---|---|
| portail | 8080 | 80 |
| keycloak | 8081 | 8080 |
| app-terrain | 8082 | 80 |
| app-qg | 8083 | 80 |
| decision-mock (débogage) | 8090 | 8080 |
| portainer | 9443 | 9443 |
