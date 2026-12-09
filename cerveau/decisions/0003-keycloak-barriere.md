# 0003 — Keycloak, authentificateur et barrière d'accès

- **Date** : 2026-12-09
- **Statut** : acceptée
- **Décidé par** : Alexis

## Contexte
Deux populations, opérateurs du QG et équipes terrain, ne doivent accéder qu'à leur propre application.

## Décision
- **Un seul conteneur Keycloak** (realm `sdmis`), qui authentifie **et** fait barrière.
- Un *client* Keycloak par app : `sdmis-portail` (ouvert à tout utilisateur authentifié), `sdmis-qg`, `sdmis-terrain`.
- `sdmis-qg` et `sdmis-terrain` sont liés aux flux `acces-qg` / `acces-terrain` : identification (SSO ou formulaire), puis **refus** (*Deny access*) si le rôle `operateur_qg` / `equipe_terrain` manque. Aucun jeton n'est alors délivré.
- L'API Décision **revérifie** le rôle du jeton à chaque appel.

## Pourquoi
Avec un simple contrôle dans le JavaScript, la sécurité dépendait du front. Ici, c'est Keycloak qui refuse, et ça vaut même pour un utilisateur déjà connecté en SSO.

## Conséquences
- Tout est dans `infra/keycloak/realm/sdmis-realm.json`. Il n'est importé **qu'au premier démarrage** : après modification, il faut supprimer le volume `keycloak_data` (voir `infra/keycloak/README.md`).
- Une nouvelle app à protéger demande un client, un flux `acces-<app>` (copie de `acces-qg`) et un rôle.
- Le mock **ne vérifie pas la signature** des jetons. Le service Java devra le faire (JWKS : `http://keycloak:8080/realms/sdmis/protocol/openid-connect/certs`).
- Vérifié le 2026-12-09 avec les 3 comptes de démo, y compris en SSO.
