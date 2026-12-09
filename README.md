# Projet transversal — Supervision SDMIS (Lyon)

Stack Docker locale (Docker Desktop) :

| Service | URL | Rôle |
|---|---|---|
| **Portail** | http://localhost:8080 | Entrée unique : connexion Keycloak puis redirection vers l'app de ton rôle |
| **App QG / Hotline** | http://localhost:8083 | Supervision cartographique (rôle `operateur_qg`) |
| **App Terrain** | http://localhost:8082 | Tablettes des camions (rôle `equipe_terrain`) |
| **Keycloak** | http://localhost:8081 | Authentification **et barrière d'accès** aux apps selon le rôle |
| **Décision (mock)** | http://localhost:8090 | Pré-affectation, ordres de mission, simulation, SSE |
| **Portainer** | https://localhost:9443 | Administration des conteneurs |

## Démarrage rapide

```powershell
Copy-Item .env.example .env     # puis renseigner MAPBOX_TOKEN
docker compose up -d --build    # ou : .\scripts\up.ps1
```

Keycloak met environ 30 s à démarrer. Ouvrir ensuite **http://localhost:8080** et se connecter avec l'un de ces comptes (mot de passe = identifiant) :

- `operateur` : redirigé vers l'**app QG**
- `terrain1` (VSAV-CONF), `terrain2` (FPT-CORN) : redirigés vers l'**app Terrain**
- `chef` : les deux rôles, choisit son app

Un utilisateur qui ouvre directement l'app d'un autre rôle est **refusé par Keycloak**.

Pour voir le flux complet, ouvre deux fenêtres : une en `operateur`, une en `terrain1` en navigation privée. Déclare un incident près de la caserne Confluence côté QG, valide-le sur VSAV-CONF, puis réponds sur la tablette.

Arrêt : `docker compose down`, ou `.\scripts\down.ps1`.

## Mémoire partagée : `cerveau/`

Contexte, décisions et leurs raisons, conventions, avancement, questions ouvertes, journal des sessions.
**Toute session de travail (humaine ou assistée) commence par [`cerveau/README.md`](cerveau/README.md) et se termine en le mettant à jour.**

## Documentation

- [Architecture, accès et branchements](docs/architecture.md)
- [Contrat d'API du service Décision](docs/api.md) (pour l'équipe Java)
- Schémas : [fonctionnel](docs/Architecture_SDMIS.png) · [séquence](docs/Sequence_SDMIS.png)
- Services : [portail](services/portail/README.md) · [app QG](services/app-qg/README.md) · [app Terrain](services/app-terrain/README.md) · [Keycloak](infra/keycloak/README.md) · [Portainer](infra/portainer/README.md)
