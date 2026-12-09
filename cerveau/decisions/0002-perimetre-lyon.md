# 0002 — Périmètre limité à la Métropole de Lyon

- **Date** : 2026-12-09
- **Statut** : acceptée
- **Décidé par** : Alexis

## Contexte
Une première version de la carte couvrait toute la France.

## Décision
L'outil ne sert **que sur Lyon** :
- carte bloquée sur la Métropole (`bounds` [[4.60, 45.55], [5.15, 45.95]], centre [4.8357, 45.7578], zoom 12) ;
- l'API refuse un incident hors zone (lng 4.68–5.07, lat 45.62–45.92).

## Pourquoi
Le SDMIS couvre le Rhône et la Métropole de Lyon. Un périmètre resserré rend la carte lisible et les données de démo crédibles.

## Conséquences
- Les limites sont dans `services/commun/docker/40-app-config.sh` (carte) et `services/decision-mock/data.js` (API).
- Les casernes de démo (9) ont des positions **approximatives** et sont fictives. Les vraies données viendront de la BDD.
