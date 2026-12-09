# Portainer — v1

Interface web pour gérer les conteneurs, volumes, réseaux et stacks du projet.

## Lancer

Depuis la racine du projet :

```powershell
docker compose up -d portainer
```

Ou seul :

```powershell
docker compose -f infra/portainer/docker-compose.yml up -d
```

Puis ouvrir **https://localhost:9443**. Le navigateur affichera un avertissement, c'est normal : le certificat est auto-signé.

## Premier démarrage

1. Portainer 2.45+ demande un **jeton de configuration** :
   ```powershell
   docker logs portainer 2>&1 | Select-String setup_token
   ```
2. Créer le compte administrateur (mot de passe d'au moins 12 caractères).
3. ⚠️ Si le compte admin n'est pas créé **dans les 5 minutes**, Portainer s'arrête par sécurité. Il faut alors `docker restart portainer`.
4. Choisir l'environnement **local** (socket Docker).

## Choix de la v1

| Choix | Raison |
|---|---|
| `portainer-ce:lts` | Version stable ; on peut la figer via `PORTAINER_VERSION` dans `.env` |
| Port 9443 seulement | HTTPS uniquement. Le port 8000 (Edge Agent) ne sert pas en local |
| Volume nommé `portainer_data` | Le même que l'ancienne config, donc les données sont conservées |
| Réseau `projet_net` | Réseau partagé avec les autres services du projet |
| `restart: unless-stopped` | Ne redémarre pas un conteneur arrêté volontairement |
| `no-new-privileges` | Durcissement de base |

## Pistes v2

- Déployer les stacks du projet depuis le dépôt Git (*Stacks → Add stack → Repository*).
- Créer des comptes utilisateurs ou équipes pour les membres du groupe.
- Mettre en place un reverse proxy (Traefik ou Caddy) avec un nom local (`portainer.localhost`).
