# Keycloak — authentification et barrière d'accès

- Console : http://localhost:8081/admin (`admin` / `admin`, modifiable dans `.env`)
- Realm : `sdmis`, importé depuis `realm/sdmis-realm.json` au **premier** démarrage
- Rôles : `operateur_qg` (QG / hotline) et `equipe_terrain` (tablettes terrain)

## Clients (une app = une porte déclarée dans ce Keycloak)

| Client | URL | Flux de connexion | Accès |
|---|---|---|---|
| `sdmis-portail` | http://localhost:8080 | navigateur standard | tout utilisateur authentifié |
| `sdmis-qg` | http://localhost:8083 | `acces-qg` | rôle `operateur_qg` uniquement |
| `sdmis-terrain` | http://localhost:8082 | `acces-terrain` | rôle `equipe_terrain` uniquement |

Les flux `acces-*` (console : *Authentication*) enchaînent deux étapes :
1. identification : session SSO **ou** formulaire ;
2. *Condition – user role* (inversée) suivie de *Deny access* : sans le rôle, Keycloak refuse et ne délivre aucun jeton.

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

## Pistes

- Mode `start` (prod) avec PostgreSQL au lieu de H2
- Client *confidential* pour les services machine (simulation, relais) en *client credentials*
- Groupes par caserne
