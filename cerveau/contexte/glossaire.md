# Glossaire

## Métier

| Terme | Sens |
|---|---|
| **SDMIS** | Service Départemental-Métropolitain d'Incendie et de Secours (Rhône / Métropole de Lyon) |
| **QG / hotline** | Centre qui reçoit les alertes, supervise et engage les moyens |
| **Équipe terrain** | Équipage d'un véhicule ; utilise la tablette embarquée |
| **Caserne** | Point de départ et de retour des véhicules |
| **VSAV** | Véhicule de Secours et d'Assistance aux Victimes (secours à personne) |
| **FPT** | Fourgon Pompe-Tonne (incendie) |
| **EPA** | Échelle Pivotante Automatique (feux d'immeuble, hauteur) |
| **Gravité** | 1 à 5 ; peut augmenter (aggravation) |
| **Intensité** | 0 à 100 ; baisse une fois les secours sur place, 0 = éteint |
| **Pré-affectation** | Proposition automatique du meilleur véhicule : type compatible, le plus proche, disponible, n'ayant pas déjà refusé |
| **Ordre de mission** | Envoi de l'affectation validée au véhicule (radio) |
| **Réaffectation** | Nouvelle proposition automatique après un refus ou une absence de moyen |

## Statuts

- **Incident** : `nouveau` → `propose` (ou `en_attente_moyen`) → `engage` → `en_route` → `sur_place` → `eteint` → `clos`
- **Véhicule** : `disponible` → `sollicite` (10 s pour répondre) → `en_route` → `sur_place` → `disponible`

## Technique

| Terme | Sens ici |
|---|---|
| **Client Keycloak** | Une application déclarée dans l'unique Keycloak (`sdmis-portail`, `sdmis-qg`, `sdmis-terrain`). Ce n'est **pas** un conteneur |
| **Realm** | Espace Keycloak du projet : `sdmis` |
| **Flux `acces-*`** | Flux d'authentification Keycloak qui refuse le jeton sans le bon rôle |
| **SSE** | Server-Sent Events : flux temps réel serveur → navigateur (`/api/events`) |
| **Mock Décision** | Faux service Décision (Node) qui joue tout le scénario en attendant le service Java |
| **`decision`** | Alias réseau Docker du service Décision ; les apps l'appellent via `/api` |
| **`projet_net`** | Réseau Docker partagé par toutes les briques |
| **micro:bit** | Carte radio qui émet et reçoit les positions GPS et les messages véhicule ↔ QG |
