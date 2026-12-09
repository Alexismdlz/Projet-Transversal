# Le projet

**Projet transversal** : système de supervision du **SDMIS** (Service Départemental-Métropolitain d'Incendie et de Secours), limité à la **Métropole de Lyon**.

## Objectif

Superviser en temps réel les incidents et les moyens de secours :
- des incidents arrivent, simulés ou déclarés à la main par le QG ;
- le système **propose** un véhicule (pré-affectation : type compatible, distance, disponibilité) ;
- un opérateur du QG **valide en 1 clic** ;
- l'équipe terrain reçoit l'ordre sur sa **tablette**, l'accepte ou le refuse sous 10 s (en cas de refus, réaffectation automatique) ;
- le véhicule remonte sa position GPS par radio (**micro:bit**) jusqu'à la fin d'intervention.

## Références (à lire en premier)

- Schéma fonctionnel : [`docs/Architecture_SDMIS.png`](../../docs/Architecture_SDMIS.png)
- Diagramme de séquence (28 étapes) : [`docs/Sequence_SDMIS.png`](../../docs/Sequence_SDMIS.png)
- Architecture technique : [`docs/architecture.md`](../../docs/architecture.md)
- Contrat d'API du service Décision : [`docs/api.md`](../../docs/api.md)

## Utilisateurs

| Profil | Rôle Keycloak | App |
|---|---|---|
| Opérateur du QG / hotline | `operateur_qg` | app QG, http://localhost:8083 |
| Équipe terrain (dans le camion) | `equipe_terrain` | app Terrain, http://localhost:8082 (tablette) |

Point d'entrée commun : **http://localhost:8080** (portail).
Comptes de démo (mot de passe = identifiant) : `operateur`, `terrain1`, `terrain2`, `chef` (les deux rôles).

## Environnement

- Windows 11 + **Docker Desktop** (moteur WSL2), stack lancée par `docker compose up -d --build` à la racine.
- Dépôt : https://github.com/Alexismdlz/Projet-Transversal (branche `main`).
- Le token Mapbox est dans `.env` (non versionné). Chaque membre crée le sien à partir de `.env.example`.
