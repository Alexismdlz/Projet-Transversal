# Projet transversal — Supervision SDMIS (Lyon)

Stack Docker locale (Docker Desktop) :

| Service | URL | Rôle |
|---|---|---|
| **Web app** | http://localhost:8080 | Carte Mapbox avec deux interfaces : QG / Hotline et Terrain |
| **Keycloak** | http://localhost:8081 | Identification ; le rôle du jeton choisit l'interface |
| **Décision (mock)** | http://localhost:8090 | Pré-affectation, ordres de mission, simulation, SSE |
| **Portainer** | https://localhost:9443 | Administration des conteneurs |

## Démarrage rapide

```powershell
Copy-Item .env.example .env     # puis renseigner MAPBOX_TOKEN
docker compose up -d --build    # ou : .\scripts\up.ps1
```

Keycloak met environ 30 s à démarrer. Ouvrir ensuite http://localhost:8080 et se connecter avec l'un de ces comptes (mot de passe = identifiant) :

- `operateur` : interface **QG / Hotline**
- `terrain1` : interface **Terrain** (véhicule VSAV-CONF)
- `chef` : les deux interfaces, avec bascule

Pour voir le flux complet, ouvre deux fenêtres : une en `operateur`, une en `terrain1` en navigation privée. Déclare un incident près de la caserne Confluence côté QG, valide-le sur VSAV-CONF, puis réponds sur la tablette.

Arrêt : `docker compose down`, ou `.\scripts\down.ps1`.

## Documentation

- [Architecture et branchements](docs/architecture.md)
- [Contrat d'API du service Décision](docs/api.md) (pour l'équipe Java)
- Schémas : [fonctionnel](docs/Architecture_SDMIS.png) · [séquence](docs/Sequence_SDMIS.png)
- [Web app](services/map/README.md) · [Keycloak](infra/keycloak/README.md) · [Portainer](infra/portainer/README.md)
