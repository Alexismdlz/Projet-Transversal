# 0005 — Mock du service Décision en attendant le Java

- **Date** : 2026-12-09
- **Statut** : acceptée (provisoire)
- **Décidé par** : Alexis

## Contexte
Le service « Décision » (Java) pilote la pré-affectation, la BDD et les ordres de mission, mais il n'existe pas encore. Les apps doivent pouvoir avancer sans lui.

## Décision
`services/decision-mock` (Node, sans dépendance) implémente **le contrat [`docs/api.md`](../../docs/api.md)** et joue tout le diagramme de séquence : simulation d'incidents, pré-affectation, refus sous 10 s, réaffectation, GPS, extinction, fin. Il porte l'alias réseau **`decision`**.

## Pourquoi
Les apps ne dépendent que du contrat. Le jour où le Java est prêt, on le branche sans toucher aux apps.

## Conséquences
- **Remplacer le mock** : donner l'alias `decision` au conteneur Java, puis retirer `decision-mock` de l'`include` racine.
- Le contrat `docs/api.md` fait foi. Toute évolution de l'API passe d'abord par lui.
- Le mock regroupe aussi « Simulation incidents/véhicules » et « Relais micro:bit ». Ces briques ont déjà leurs routes prévues (`/api/simulation/*`, `/api/radio/*`), aujourd'hui sans jeton : à sécuriser.
- Le lien utilisateur → véhicule est défini par `TERRAIN_AFFECTATIONS` (.env). En production, il viendra de la BDD équipe.
