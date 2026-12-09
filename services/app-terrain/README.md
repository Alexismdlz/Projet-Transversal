# App Terrain (tablettes des camions) — http://localhost:8082

Application embarquée dans les véhicules. L'accès est réservé par Keycloak au rôle **`equipe_terrain`** (client `sdmis-terrain`).
Le véhicule affiché est celui associé au compte. Avec le mock, ce lien est défini par `TERRAIN_AFFECTATIONS` dans `.env` ; en production, il viendra de la BDD équipe.

## Fonctions

Pensée pour une tablette : gros boutons, et la mise en page s'adapte en mode portrait.

- Véhicule et statut (disponible, sollicité, en route, sur place)
- **Nouvelle mission** : alerte, vibration, ACCEPTER / REFUSER avec un compte à rebours de 10 s (sans réponse, la mission est acceptée ; un refus déclenche une réaffectation automatique)
- En route : distance restante. Sur place : intensité. Éteint : confirmation de fin (clôture automatique après 30 s)
- **Remontée d'informations** : messages rapides ou texte libre, affichés dans le journal du QG

## Fichiers

```
src/
├── index.html
├── css/terrain.css  # styles propres à la tablette
└── js/
    ├── main.js      # lance l'app avec le rôle equipe_terrain
    └── terrain.js   # interface terrain
```
