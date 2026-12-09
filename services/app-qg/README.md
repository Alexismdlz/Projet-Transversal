# App QG / Hotline — http://localhost:8083

Application des opérateurs du QG. L'accès est réservé par Keycloak au rôle **`operateur_qg`** (client `sdmis-qg`).
On y arrive normalement via le portail (http://localhost:8080).

## Fonctions

- **Carte de supervision** en temps réel, limitée à la Métropole de Lyon : incidents (couleur = gravité, halo = intensité), véhicules (couleur = statut), trajets en cours, casernes
- Onglet **À traiter** : pré-affectation proposée (★), **validation en 1 clic** ou choix d'un autre véhicule compatible
- Onglet **En cours** : suivi des interventions, distance restante, intensité
- Onglet **Moyens** : véhicules par caserne et par statut (📟 = équipé d'une tablette)
- Onglet **Journal** : événements et **messages des équipes terrain**, avec compteur de non-lus
- **＋ Déclarer un incident** : clic sur la carte, puis type, gravité et description

## Fichiers

```
src/
├── index.html
├── css/qg.css      # styles propres au QG (le socle est dans services/commun)
└── js/
    ├── main.js     # lance l'app avec le rôle operateur_qg
    └── qg.js       # interface QG
```

Le socle partagé (connexion, carte, API, nginx) est dans `services/commun`.
