# Contrat d'API — service « Décision »

Ce contrat est implémenté aujourd'hui par `services/decision-mock` (Node).
Le **service Décision Java** doit respecter le même contrat pour remplacer le mock sans toucher à la web app.

- Base : `http://decision:8080/api` sur le réseau `projet_net`. Le navigateur y accède via `/api` sur chaque app : `http://localhost:8083/api` (QG) et `http://localhost:8082/api` (Terrain), grâce au proxy nginx.
- Format : JSON UTF-8. En cas d'erreur, la réponse est `{ "erreur": "message lisible" }` avec un code 4xx/5xx.
- Les numéros entre parenthèses renvoient aux étapes de `docs/Sequence_SDMIS.png`.

## Authentification

Chaque appel venant de la web app porte un jeton Keycloak : `Authorization: Bearer <jwt>`.
Pour le flux SSE, le jeton passe dans `?access_token=<jwt>`, car `EventSource` ne permet pas d'envoyer des en-têtes.

| | |
|---|---|
| Émetteur (`iss`) | `http://localhost:8081/realms/sdmis` |
| Clés publiques (JWKS) | `http://keycloak:8080/realms/sdmis/protocol/openid-connect/certs` (depuis projet_net) |
| Rôles | `realm_access.roles` contient `operateur_qg` et/ou `equipe_terrain` |
| Clients (`azp`) | `sdmis-qg` (app QG) ou `sdmis-terrain` (app Terrain). Keycloak ne délivre ces jetons qu'aux utilisateurs ayant le rôle correspondant |
| Identité | `preferred_username` |

> ⚠️ Le mock **ne vérifie pas la signature** du jeton. Le service Java **doit** la vérifier, par exemple avec Spring Security et `oauth2ResourceServer().jwt()`, en utilisant le `jwk-set-uri` ci-dessus.

## Modèle

```jsonc
// Incident
{ "id": "INC-0007", "type": "secours_personne", "gravite": 1, "intensite": 20,
  "lng": 4.8195, "lat": 45.7415, "description": "", "source": "simulation | manuel (user)",
  "heure": "ISO-8601",
  "statut": "nouveau | propose | en_attente_moyen | engage | en_route | sur_place | eteint | clos",
  "proposition": { "vehiculeId": "VSAV-CONF", "distanceKm": 0.16, "dureeS": 95 | null } | null,
  // Moyens compatibles et disponibles, du plus rapide au plus lent (temps de trajet routier avec trafic).
  // dureeS est null tant que le calcul n'a pas abouti : le classement est alors à vol d'oiseau.
  "candidats": [{ "vehiculeId": "VSAV-CONF", "distanceKm": 0.4, "dureeS": 95 | null }],
  "vehiculeId": "VSAV-GERL" | null, "refus": ["VSAV-CONF"],
  "arriveeA": "ISO|null", "eteintA": "ISO|null", "closA": "ISO|null" }

// Véhicule
{ "id": "VSAV-CONF", "type": "VSAV | FPT | EPA", "caserneId": "CONF", "lng": 4.818, "lat": 45.7405,
  "statut": "disponible | sollicite | en_route | sur_place", "incidentId": "INC-0007" | null,
  "reponseAvant": "ISO|null",   // échéance des 10 s pour accepter ou refuser
  "finAvant": "ISO|null",       // clôture automatique après extinction
  "pilote": true,               // équipé d'une tablette terrain
  "cap": 135,                   // direction en degrés (0 = nord, sens horaire), pour orienter l'icône
  "etape": 12 | null }          // index du prochain point de son itinéraire (null sans itinéraire)

// Itinéraire (trajet par la route, calculé par Décision au départ du véhicule)
{ "vehiculeId": "VSAV-CONF", "vers": "incident | caserne",
  "coordinates": [[4.818, 45.7405], [4.8191, 45.7412]] | null,   // null : itinéraire terminé ou annulé
  "distanceKm": 3.4, "dureeS": 420,          // durée avec trafic, pénalités des bouchons comprises
  "bouchonsM": 350,                           // longueur de l'itinéraire en trafic dense, saturé ou bloqué
  // Guidage : point = index dans coordinates où a lieu la manœuvre
  "manoeuvres": [{ "point": 14, "type": "turn | depart | arrive | roundabout | …", "modifier": "left | right | …",
                   "instruction": "Tournez à droite sur Rue Garibaldi", "rue": "Rue Garibaldi" }] }

// Tronçon de trafic (GET /api/trafic, GeoJSON) : source Métropole de Lyon (pvo_patrimoine_voirie.pvotrafic)
{ "type": "Feature", "geometry": { "type": "LineString", "coordinates": [[4.83, 45.75], [4.84, 45.75]] },
  "properties": { "niveau": "fluide | dense | sature | bloque | inconnu", "vitesse": 23, "libelle": "…" } }
```

## Flux temps réel — `GET /api/events` (SSE, tout rôle)

| Événement | Données | Quand |
|---|---|---|
| `snapshot` | `{ types, casernes, incidents[], vehicules[], itineraires[], journal[] }` | à la connexion |
| `incident` | Incident | création ou changement (4, 16, 21, 24, 28) |
| `incident_supprime` | `{ id }` | purge d'un incident clos |
| `vehicule` | Véhicule | changement de statut |
| `vehicules` | Véhicule[] | lot de positions GPS (16) |
| `itineraire` | Itinéraire | départ vers un incident ou retour en caserne ; `coordinates: null` à l'arrivée |
| `journal` | `{ id, heure, niveau: info\|alerte\|terrain, texte, incidentId }` | événement à afficher, message terrain |

## Routes QG / hotline — rôle `operateur_qg`

| Méthode | Route | Corps | Effet |
|---|---|---|---|
| POST | `/api/incidents` | `{ type, gravite, lng, lat, description? }` | Ajout manuel d'incident, suivi de la pré-affectation (3) |
| POST | `/api/incidents/{id}/valider` | `{ vehiculeId? }` | Validation en 1 clic, ou avec un autre véhicule (7). Le véhicule passe « occupé » et l'ordre de mission part (8-9) |

## Routes Terrain — rôle `equipe_terrain`

| Méthode | Route | Corps | Effet |
|---|---|---|---|
| GET | `/api/terrain/moi` | – | `{ utilisateur, vehiculeId }` : véhicule équipé par ce compte (lecture BDD équipe) |
| POST | `/api/terrain/reponse` | `{ accepte: bool }` | Acceptation ou refus sous 10 s (11-13). Un refus déclenche une réaffectation automatique |
| POST | `/api/terrain/fin` | – | Fin d'intervention (25-27) |
| POST | `/api/terrain/messages` | `{ texte }` | Remontée d'informations, envoyée au journal du QG |

## Route commune — tout utilisateur connecté

| Méthode | Route | Effet |
|---|---|---|
| GET | `/api/trafic` | État du trafic : `{ type: "FeatureCollection", source: "grandlyon" \| "indisponible", miseAJour: ISO\|null, features: Tronçon[] }`. Rafraîchi chaque minute côté serveur ; les identifiants data.grandlyon.com restent côté serveur |

## Routes machine — conteneurs Simulation et Relais micro:bit (réseau interne)

| Méthode | Route | Corps | Effet |
|---|---|---|---|
| POST | `/api/simulation/incidents` | `{ type, gravite, lng, lat }` | Déclaration d'un incident simulé (1) |
| POST | `/api/simulation/incidents/{id}/aggravation` | – | Aggravation (18) |
| POST | `/api/radio/position` | `{ vehiculeId, lng, lat }` | Position GPS relayée par micro:bit (14-15) |

> Ces routes sont aujourd'hui accessibles sans jeton. En v2, il faudra les protéger (jeton *client credentials* Keycloak, ou les rendre accessibles uniquement depuis projet_net en les excluant du proxy nginx).
