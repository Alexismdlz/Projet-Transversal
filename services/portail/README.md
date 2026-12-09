# Portail d'entrée — http://localhost:8080

Point d'entrée unique du système :

1. l'utilisateur se connecte via Keycloak (client `sdmis-portail`) ;
2. le portail lit les rôles du jeton et **redirige** :
   - `operateur_qg` → app QG (http://localhost:8083)
   - `equipe_terrain` → app Terrain (http://localhost:8082)
   - les deux rôles → choix de l'app
   - aucun rôle → « Aucun accès »
3. la session Keycloak est partagée : l'app s'ouvre sans redemander le mot de passe, et **Keycloak revérifie le rôle** à l'entrée de l'app.

Keycloak ne sait pas rediriger vers une app différente selon le rôle. C'est le seul rôle de ce portail. La sécurité, elle, reste assurée par Keycloak.
