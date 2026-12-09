# Keycloak — v1 (mode dev)

- Console : http://localhost:8081/admin (`admin` / `admin`, modifiable dans `.env`)
- Realm : `sdmis`, importé depuis `realm/sdmis-realm.json` au **premier** démarrage
- Client : `sdmis-web` (public, code + PKCE, redirection `http://localhost:8080/*`)
- Rôles : `operateur_qg` (QG / hotline) et `equipe_terrain` (tablette terrain)

## Réimporter le realm après modification du JSON

L'import est ignoré si le realm existe déjà. Il faut supprimer le volume :

```powershell
docker compose rm -sf keycloak
docker volume rm keycloak_data
docker compose up -d keycloak
```

## Ajouter un membre terrain

1. Dans la console : *Users → Add user*, puis *Credentials* et *Role mapping* → `equipe_terrain`.
2. L'associer à un véhicule. Avec le mock, il suffit d'ajouter `utilisateur:VEHICULE` dans `TERRAIN_AFFECTATIONS` (.env) puis de faire `docker compose up -d decision-mock`. En production, c'est la BDD équipe qui fera ce lien.

## Pistes v2

- Mode `start` (prod) avec PostgreSQL au lieu de H2
- Client *confidential* pour les services machine (simulation, relais) en *client credentials*
- Groupes par caserne
