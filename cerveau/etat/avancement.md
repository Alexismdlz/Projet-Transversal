# Avancement

*Dernière mise à jour : 2026-12-09*

## ✅ Fait
- Stack Docker : Portainer, Keycloak, portail, app QG, app Terrain, mock Décision ([0001](../decisions/0001-docker-une-brique-un-dossier.md))
- Barrière d'accès par rôle dans Keycloak, testée avec les 3 comptes, y compris en SSO ([0003](../decisions/0003-keycloak-barriere.md))
- App QG : supervision, validation en 1 clic, ajout manuel, moyens, journal
- App Terrain : mission, accepter/refuser sous 10 s, distance, fin d'intervention, messages au QG
- Mock Décision : tout le diagramme de séquence, vérifié de bout en bout par l'API
- Contrat d'API pour l'équipe Java : [`docs/api.md`](../../docs/api.md)
- Trajets par la route (Mapbox Directions) dans le mock, avec événement SSE `itineraire`
- Carte 3D (Mapbox Standard), camions de pompier 3D, recherche d'adresse, thème Keycloak `sdmis`

## 🟡 À vérifier
- Rendu des apps dans un **vrai navigateur** : seuls l'API et les connexions ont été testés automatiquement
- Comportement sur une vraie tablette (portrait, vibration)

## ⬜ À faire
- **Service Décision Java**, qui remplace le mock en reprenant l'alias `decision`
- **BDD** (Postgres) : équipes, véhicules, casernes réelles, incidents
- **Simulation** extraite du mock (`services/simulation`)
- **Relais micro:bit** (`services/relais-microbit`) → `POST /api/radio/position`
- Sécuriser les routes machine (`/api/simulation/*`, `/api/radio/*`)
- Vérification de la signature JWT côté Java
- Keycloak en mode production (Postgres, HTTPS) pour une démo hors poste local
- [x] Trafic temps réel (Grand Lyon si compte, sinon Mapbox), itinéraires `driving-traffic`, attribution au plus rapide (Matrix), guidage GPS Terrain
