# 0004 — Deux apps séparées + portail d'entrée

- **Date** : 2026-12-09
- **Statut** : acceptée (remplace la web app unique `services/map` à deux interfaces)
- **Décidé par** : Alexis

## Contexte
La v1 était une seule web app qui affichait l'interface QG ou Terrain selon le rôle.

## Décision
- **`app-qg`** (:8083) pour les PC du QG, **`app-terrain`** (:8082) pour les tablettes des camions : deux conteneurs distincts.
- **`portail`** (:8080), point d'entrée unique : connexion Keycloak, puis redirection vers l'app du rôle (choix de l'app si l'utilisateur a les deux rôles).

## Pourquoi
Les usages sont différents (poste fixe ou tablette embarquée) et doivent pouvoir évoluer et se déployer séparément. Keycloak ne sait pas rediriger vers une app différente selon le rôle : le portail ne fait que ça.

## Conséquences
- Les URL publiques sont dans `.env` (`PORTAIL_URL`, `QG_URL`, `TERRAIN_URL`) **et** dans les `redirectUris` du realm Keycloak : les changer aux deux endroits.
- Le code commun est dans `services/commun` (voir [0007](0007-front-sans-build.md)).
