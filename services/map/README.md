# Web app SDMIS (carte Mapbox) — v2

Une seule web app (nginx + JavaScript natif, sans build) avec **deux interfaces**, choisies selon le rôle présent dans le jeton Keycloak.
La carte est limitée à la Métropole de Lyon.

## Interface QG / Hotline (`#/qg`, rôle `operateur_qg`)

- Carte de supervision en temps réel : incidents (couleur = gravité, halo = intensité), véhicules (couleur = statut), trajets en cours, casernes
- Onglet **À traiter** : pré-affectation proposée (★) et **validation en 1 clic**, ou choix d'un autre véhicule compatible
- Onglet **En cours** : suivi des interventions, distance restante, intensité
- Onglet **Moyens** : véhicules par caserne et par statut
- Onglet **Journal** : événements et **messages terrain**, avec compteur de non-lus
- **＋ Déclarer un incident** : clic sur la carte, puis type, gravité et description

## Interface Terrain (`#/terrain`, rôle `equipe_terrain`)

Pensée pour une tablette : gros boutons, et la mise en page s'adapte en mode portrait.

- Véhicule associé au compte, avec son statut
- **Nouvelle mission** : alerte, vibration, ACCEPTER / REFUSER avec un compte à rebours de 10 s (sans réponse, la mission est acceptée)
- En route : distance restante. Sur place : intensité. Éteint : confirmation de fin (clôture automatique après 30 s)
- **Remontée d'informations** : messages rapides ou texte libre, affichés dans le journal du QG

## Fichiers

```
src/
├── index.html
├── css/style.css
└── js/
    ├── main.js     # connexion Keycloak + choix de l'interface selon le rôle
    ├── auth.js     # keycloak-js (code + PKCE)
    ├── api.js      # REST /api + flux SSE /api/events
    ├── etat.js     # état local alimenté par le SSE
    ├── carte.js    # carte Mapbox commune (limites Lyon, couches)
    ├── qg.js       # interface QG / hotline
    ├── terrain.js  # interface terrain
    └── ui.js       # utilitaires, libellés, couleurs
docker/
├── nginx.conf.template  # proxy /api -> ${DECISION_UPSTREAM}
└── 40-map-config.sh     # génère config.js (token Mapbox, Keycloak) au démarrage
```

## Variables (.env)

`MAPBOX_TOKEN`, `MAP_STYLE`, `KEYCLOAK_URL`, `KEYCLOAK_REALM`, `KEYCLOAK_CLIENT_ID`, `DECISION_UPSTREAM` (par défaut `decision:8080`).
