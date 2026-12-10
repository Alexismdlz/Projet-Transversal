*Document de travail d'équipe, version 0 (base de la SFD du 24/11). Les références entre parenthèses renvoient au cahier des charges (CDC) et au document de module (Module) par des liens vers la note « Présentation entière (prof) ». Les éléments marqués **\[Hypothèse\]** sont des choix que nous proposons, pas des exigences du sujet.*

## 1. Ce que l'on veut

Un **Système Intégré de Gestion et Suivi des Incidents** pour le SDMIS Lyon/Villeurbanne [[Présentation entière (prof)#1 Contexte et objectifs du projet|(CDC 1)]], qui permet :

- le **suivi en temps « réel »** des incidents et des interventions [[Présentation entière (prof)#1 Contexte et objectifs du projet|(CDC 1)]] [[Présentation entière (prof)#2.1.1 Supervision des interventions|(CDC 2.1.1)]] ;
- une **aide à la décision** pour coordonner équipes et véhicules : le système propose, l'humain décide [[Présentation entière (prof)#1 Contexte et objectifs du projet|(CDC 1)]] [[Présentation entière (prof)#2.1.2 Gestion des ressources et interventions|(CDC 2.1.2)]] ;
- un **outil de simulation** qui joue tout ce qui est extérieur au système, afin de le tester et le valider [[Présentation entière (prof)#2.3 Simulation d’incidents|(CDC 2.3)]].

Livrable final : un produit fonctionnel, cohérent et documenté, qui montre la compréhension des interactions entre couches logicielles, système et matérielles [[Présentation entière (prof)#2. Moyens objectifs concrets|(Module 2)]].

## 2. Vue d'ensemble : une application côté utilisateur, plusieurs services derrière

Pour l'utilisateur, c'est **une seule application avec plusieurs interfaces**. Techniquement, elle est découpée en services distincts [[Présentation entière (prof)#4.1 Architecture système|(CDC 4.1)]] [[Présentation entière (prof)#4.4 Technologies à utiliser|(CDC 4.4)]] :

| Composant                                              | Rôle                                                                    | Techno                                                    | Référence                                                                   |                                                                         |             |
| ------------------------------------------------------ | ----------------------------------------------------------------------- | --------------------------------------------------------- | --------------------------------------------------------------------------- | ----------------------------------------------------------------------- | --------------- |
| **Service Décision/Gestion** (cœur de l'App QG)        | Création d'interventions, pré-affectation des ressources, règles métier | Java, service distinct                                    | [[Présentation entière (prof)#2.1.2 Gestion des ressources et interventions | \|(CDC 2.1.2)]] [[Présentation entière (prof)#4.4 Technologies à utiliser | \|(CDC 4.4)]] |
| **Service Simulation**                                 | Incidents et véhicules simulés                                          | Java, service distinct                                    | [[Présentation entière (prof)#2.3 Simulation d’incidents                    | \|(CDC 2.3)]] [[Présentation entière (prof)#4.4 Technologies à utiliser   | \|(CDC 4.4)]]                      |
| **Web app** (interfaces Opérateur, Admin, Intervenant) | Carte, formulaires, supervision                                         | Web, Leaflet pour la carte **[Hypothèse : PHP ou Flask]** | [[Présentation entière (prof)#2.1.1 Supervision des interventions           | \|(CDC 2.1.1)]] [[Présentation entière (prof)#4.4 Technologies à utiliser | \|(CDC 4.4)]]           |
| **Chaîne radio** : émetteur + passerelle (microbits)   | Transport des messages terrain                                          | Radiofréquence                                            | [[Présentation entière (prof)#4.2 IoT et simulation radiofréquence          | \|(CDC 4.2)]]                                                             |                      |
| **Keycloak**                                           | Authentification et rôles                                               | Keycloak                                                  | [[Présentation entière (prof)#5.2 Sécurité informatique \|(CDC 5.2)]]                    | (CDC 5.2)]]                                                             |             |
| **BDD**                                                | Stockage des incidents, interventions, ressources, types                | **[Hypothèse : SQL]**                                     | [[Présentation entière (prof)#4.1 Architecture système                      | \|(CDC 4.1)]]                                                             |                                  |


Points non négociables :

- La simulation et la partie décision/gestion sont en **Java**, en services **distincts de la web app**, sans dépendre d'un appel HTTP pour fonctionner [[Présentation entière (prof)#4.4 Technologies à utiliser|(CDC 4.4)]].
- L'architecture est **modulaire et découplée**, en particulier pour la **bascule simulation ↔ réalité** [[Présentation entière (prof)#4.1 Architecture système|(CDC 4.1)]].
- Les types d'incidents et de véhicules sont **extensibles** [[Présentation entière (prof)#3.2 Nature des incidents|(CDC 3.2)]].

## 3. Les acteurs et leurs interfaces

### 3.1 Opérateur (QG)

- **Suivre les ressources et les incidents** sur une carte interactive et dynamique [[Présentation entière (prof)#2.1.1 Supervision des interventions|(CDC 2.1.1)]] :
  - localisation, survenance et évolution des incidents ;
  - localisation, **état** (véhicule abîmé, pompier fatigué, carburant) et **disponibilité** de chaque ressource, avec l'indication « en intervention ou non » [[Présentation entière (prof)#2.1.1 Supervision des interventions|(CDC 2.1.1)]] [[Présentation entière (prof)#2.1.2 Gestion des ressources et interventions|(CDC 2.1.2)]] (le sujet parle de « statut opérationnel, état fonctionnel, jauges de ressources ») ;
  - pour chaque intervention, **qui est affecté** [[Présentation entière (prof)#2.1.1 Supervision des interventions|(CDC 2.1.1)]].
- **Déclarer un incident** soi-même [[Présentation entière (prof)#2.1.2 Gestion des ressources et interventions|(CDC 2.1.2)]].
- **Déclencher une intervention** et **affecter des ressources** manuellement [[Présentation entière (prof)#2.1.2 Gestion des ressources et interventions|(CDC 2.1.2)]].
- **Valider une intervention proposée automatiquement** : dès qu'un incident survient, le système propose la création de l'intervention en un clic avec pré-affectation ; l'opérateur garde la décision finale [[Présentation entière (prof)#2.1.2 Gestion des ressources et interventions|(CDC 2.1.2)]].
- Rafraîchissement adapté au temps réel, même en polling [[Présentation entière (prof)#2.1.1 Supervision des interventions|(CDC 2.1.1)]].

### 3.2 Intervenant (terrain, « App Terrain »)

- Être **localisable à tout instant** : suivi GPS par défaut [[Présentation entière (prof)#2.2 Équipes sur le terrain|(CDC 2.2)]].
- **Recevoir une intervention** : acceptation automatique, avec **refus possible sous 10 secondes** **[Hypothèse : ajout de l'équipe, non imposé par le CDC, mais compatible avec « toute autre information que vous jugerez pertinente »]** [[Présentation entière (prof)#2.2 Équipes sur le terrain|(CDC 2.2)]].
- **Signaler la fin d'intervention**, ce qui libère les ressources et déclenche leur retour [[Présentation entière (prof)#2.2 Équipes sur le terrain|(CDC 2.2)]].
- Remonter toute autre information pertinente, par exemple une aggravation ou un besoin de renfort **[Hypothèse]** [[Présentation entière (prof)#2.2 Équipes sur le terrain|(CDC 2.2)]].
- Matériel : un dispositif de saisie et de transmission par radiofréquence, relié à l'émetteur du véhicule [[Présentation entière (prof)#2.2 Équipes sur le terrain|(CDC 2.2)]] [[Présentation entière (prof)#4.2.1 Infrastructure du réseau|(CDC 4.2.1)]].

### 3.3 Administrateur

- **Éditer la BDD** : ajouter et supprimer des types d'incidents, des types de véhicules, des casernes, des véhicules (extensibilité) [[Présentation entière (prof)#3.2 Nature des incidents|(CDC 3.2)]].
- **Gérer les comptes** via Keycloak [[Présentation entière (prof)#5.2 Sécurité informatique|(CDC 5.2)]].
- **[Hypothèse]** Rôles Keycloak : `operateur`, `intervenant`, `admin`.

### 3.4 Simulation (acteur externe)

Elle représente tout ce qui est hors du système : les incidents du monde réel et les véhicules avec leur terminal [[Présentation entière (prof)#2.3 Simulation d’incidents|(CDC 2.3)]].

- **Règle centrale** : la simulation n'utilise **que les cas d'usage normaux** des systèmes. Les choix de simulation n'ont **aucun impact** sur le développement de l'App QG [[Présentation entière (prof)#3.1 Remontée d’un nouvel incident|(CDC 3.1)]].
  - Incident : elle passe par le **même point d'entrée que la saisie opérateur**, jamais directement par la BDD.
  - Véhicules : elle alimente l'**émetteur radio**, comme le ferait un vrai véhicule.
- Elle porte l'**état interne du monde** (gravité réelle, progression d'un feu, position réelle des camions). Le QG ne le connaît que par ce qui est remonté par les messages.
- Elle peut proposer une interface de saisie pour un testeur humain, en plus de la génération automatique [[Présentation entière (prof)#2.3 Simulation d’incidents|(CDC 2.3)]].
- En simulation, il y a **un seul émetteur** (qui peut émettre pour plusieurs camions) et **une seule passerelle** [[Présentation entière (prof)#4.2.1 Infrastructure du réseau|(CDC 4.2.1)]].

## 4. Scénario de simulation, étape par étape

*Reprend nos notes, remises en conformité avec le CDC.*

**Départ : un incident se déclare dans le monde simulé.**

1. **La simulation génère un incident** : type, gravité, coordonnées, heure [[Présentation entière (prof)#2.3 Simulation d’incidents|(CDC 2.3)]].
2. **Elle le soumet au QG par le cas d'usage « saisie d'incident »**, le même que celui de l'opérateur [[Présentation entière (prof)#3.1 Remontée d’un nouvel incident|(CDC 3.1)]].
3. **Le QG enregistre l'incident** et l'affiche sur la carte [[Présentation entière (prof)#2.1.1 Supervision des interventions|(CDC 2.1.1)]].
4. **Le service Décision propose une intervention** avec pré-affectation selon le **type d'incident**, la **distance** et le **statut opérationnel** [[Présentation entière (prof)#2.1.2 Gestion des ressources et interventions|(CDC 2.1.2)]].
5. **L'opérateur valide, modifie ou refuse** la proposition [[Présentation entière (prof)#2.1.2 Gestion des ressources et interventions|(CDC 2.1.2)]]. C'est ici qu'a lieu la validation humaine.
6. **Le QG notifie les véhicules retenus** : type, gravité, coordonnées, heure. Le message descend par la passerelle puis l'émetteur [[Présentation entière (prof)#4.2.2 Protocole et sécurité des communications|(CDC 4.2.2)]].
7. **Le véhicule accepte automatiquement**, avec refus possible sous 10 s. En cas de refus ou de silence, une réaffectation est proposée et l'opérateur est alerté **[Hypothèse]**.
8. **Le QG passe le véhicule à « occupé »** [[Présentation entière (prof)#2.2 Équipes sur le terrain|(CDC 2.2)]].
9. **Le véhicule se déplace** et émet sa position périodiquement [[Présentation entière (prof)#2.2 Équipes sur le terrain|(CDC 2.2)]] [[Présentation entière (prof)#4.2.2 Protocole et sécurité des communications|(CDC 4.2.2)]].
10. **Tant qu'il n'est pas arrivé**, la simulation fait augmenter la probabilité d'aggravation de l'incident. Si l'incident s'aggrave, l'équipe peut signaler une évolution et le QG propose un renfort **[Hypothèse]** [[Présentation entière (prof)#2.3 Simulation d’incidents|(CDC 2.3)]] (« faire évoluer ces incidents »).
11. **Arrivée sur place** : le véhicule envoie un message d'arrivée au QG, et l'intervention passe à « sur place » **[Hypothèse]**.
12. **Résolution** : toutes les *x* secondes, la gravité réelle diminue dans la simulation, à une vitesse qui dépend des moyens présents **[Hypothèse]**. Ce pourcentage reste **interne à la simulation**, le QG ne le voit pas.
13. **L'équipe signale la fin d'intervention** (message à la demande) [[Présentation entière (prof)#2.2 Équipes sur le terrain|(CDC 2.2)]] [[Présentation entière (prof)#4.2.2 Protocole et sécurité des communications|(CDC 4.2.2)]].
14. **Retour** : le véhicule rentre à la caserne, puis redevient libre **[Hypothèse]** [[Présentation entière (prof)#2.2 Équipes sur le terrain|(CDC 2.2)]] (« libération et retour des équipes et ressources »).

**Fin : l'incident est résolu dans la simulation.**

**États d'un véhicule [Hypothèse]** : libre → affecté → en route → sur place → retour → libre. Cet état est visible côté opérateur, avec en complément l'état fonctionnel (carburant, fatigue, panne).

## 5. Les données et leur nature

- **Incident** : type, gravité, coordonnées, heure, statut [[Présentation entière (prof)#2.3 Simulation d’incidents|(CDC 2.3)]].
- **Intervention** : incident lié, ressources affectées, état [[Présentation entière (prof)#2.1.1 Supervision des interventions|(CDC 2.1.1)]].
- **Ressource** : véhicule (type, position, disponibilité, état, carburant) et personnel (disponibilité, fatigue) [[Présentation entière (prof)#2.1.1 Supervision des interventions|(CDC 2.1.1)]] [[Présentation entière (prof)#2.1.2 Gestion des ressources et interventions|(CDC 2.1.2)]].
- **Type d'incident** et **type de véhicule** : stockés comme **données** éditables par l'admin, avec la correspondance « type d'incident → types de véhicules adaptés ». Le système est ainsi **ouvert à l'évolution** [[Présentation entière (prof)#3.2 Nature des incidents|(CDC 3.2)]].
- **Historique des incidents** : utile pour analyse a posteriori [[Présentation entière (prof)#2.4 Intégration de données externes|(CDC 2.4)]] (optionnel).

## 6. Plan réseau (à finaliser pour valider l'architecture)

Objectif : dimensionner le projet en précisant **qui initie, avec quel protocole, sur quel port** [[Présentation entière (prof)#4.1 Architecture système|(CDC 4.1)]] [[Présentation entière (prof)#4. Jalons du projet|(Module 4)]]. Les protocoles et ports sont des **[Hypothèses]** à trancher.

| De | Vers | Type de communication | Initiateur | Référence |
| --- | --- | --- | --- |            | Vers                                       | Type de communication                           | Initiateur                            | Référence                                                                                                                                               |
| ------------- | ------------------------------------------ | ----------------------------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Simulation    | Point d'entrée « saisie d'incident » du QG | API (REST ou messagerie) | Simulation                       | Simulation                            | [[Présentation entière (prof)#3.1 Remontée d’un nouvel incident\|(CDC 3.1)]]                                                                            |
| Simulation    | Émetteur radio                             | Liaison locale (série USB) | Simulation                     | Simulation                            | [[Présentation entière (prof)#4.2.1 Infrastructure du réseau\|(CDC 4.2.1)]]                                                                             |
| Émetteur      | Passerelle | Radiofréquence                                | Radiofréquence                                  | Émetteur (périodique ou à la demande) | [[Présentation entière (prof)#4.2.2 Protocole et sécurité des communications\|(CDC 4.2.2)]]                                                             |
| Passerelle    | Datacenter / QG | IP (REST ou messagerie) | Passerelle                           | IP (REST ou messagerie)                         | Passerelle                            | [[Présentation entière (prof)#4.2.1 Infrastructure du réseau\|(CDC 4.2.1)]] |
| QG                                                                            |
| QG            | Véhicule (ordre d'intervention)            | Descendant : IP → passerelle → radio | QG           | QG                                    | [[Présentation entière (prof)#2.2 Équipes sur le terrain\|(CDC 2.2)]]                                                                                   |
| Web app       | Service Décision/Gestion | API | Web app                  | API                                             | Web app                               | [[Présentation entière (prof)#4.4 Technologies à utiliser\|(CDC 4.4)]]                                                                                  |
| Navigateur    | Web app                                    | HTTPS, avec SSE ou WebSocket pour le temps réel | Navigateur                            | [[Présentation entière (prof)#2.1.1 Supervision des interventions\|(CDC 2.1.1)]] [[Présentation entière (prof)#4.4 Technologies à utiliser\|(CDC 4.4)]] |
| Tous services | Keycloak | OpenID Connect | Services                                  | OpenID Connect                                  | Services                              | [[Présentation entière (prof)#5.2 Sécurité informatique\|(CDC 5.2)]] |
| Tous services | BDD | Protocole BDD | Services                                                                                   |
| Tous services | BDD                                        | Protocole BDD                                   | Services                              | [[Présentation entière (prof)#4.1 Architecture système\|(CDC 4.1)]]                                                                                     |


La communication **descendante** (QG vers véhicule) est indispensable pour la fenêtre de refus de 10 s : un aller-retour doit tenir dans ce délai.

## 7. Protocole radio

Exigences du sujet [[Présentation entière (prof)#4.2.2 Protocole et sécurité des communications|(CDC 4.2.2)]] :

- **Messages variés** : position GPS, arrivée, fin d'intervention, refus, etc.
- **Deux modes d'envoi** : périodique (GPS) et à la demande (fin d'intervention).
- **Fiabilité et robustesse** : faible sensibilité aux pertes, cohérence des données.
- **Sécurité** : intégrité, authenticité, confidentialité.

Pistes **[Hypothèse]** : trame compacte avec type de message et identifiant du véhicule ; numéro de séquence ; accusé de réception et retransmission pour les messages critiques ; signature ou MAC et chiffrement compatibles avec la petite taille des trames ; protection contre le rejeu. Le chiffrement radio est à voir avec les enseignants [[Présentation entière (prof)#5.2 Sécurité informatique|(CDC 5.2)]].

## 8. Qualité, sécurité et déploiement

- **CI/CD** sur une forge (Github) : compilation, tests unitaires et d'intégration, déploiement automatique dans un environnement exécutable. Un déploiement cloud effectif n'est pas demandé, mais il faut le préparer [[Présentation entière (prof)#4.3 Infrastructure et déploiement|(CDC 4.3)]].
- **Qualité** : documentation d'installation, d'architecture et d'utilisation, tests unitaires API/backend, tableau des charges [[Présentation entière (prof)#5.1 Qualité logicielle|(CDC 5.1)]].
- **Sécurité** : accès restreints avec Keycloak, bonnes pratiques **OWASP Top 10**, échanges chiffrés (API, réseau, éventuellement radio), résistance aux pannes et reprise sur incident [[Présentation entière (prof)#5.2 Sécurité informatique|(CDC 5.2)]].
- **Pour aller plus loin** : SAST avec SonarQube, souveraineté et hébergement des données [[Présentation entière (prof)#5.2 Sécurité informatique|(CDC 5.2)]].
- **Cas dégradés à prévoir [Hypothèse]** : aucun véhicule disponible, message radio perdu ou dupliqué, véhicule en panne en route, redémarrage du QG avec reprise d'état.

## 9. Options d'enrichissement (non obligatoires)

- **Météo** : événements climatiques critiques [[Présentation entière (prof)#2.4 Intégration de données externes|(CDC 2.4)]].
- **Trafic routier** : affectation et délais, via les API de la Métropole de Lyon [[Présentation entière (prof)#2.4 Intégration de données externes|(CDC 2.4)]].
- **Historique des incidents** pour analyse [[Présentation entière (prof)#2.4 Intégration de données externes|(CDC 2.4)]].

## 10. Calendrier et livrables

| Échéance | Jalon | Livrable | Référence |
| --- | --- | --- |                        | Livrable                                                     | Référence                                                                                                                         |
| -------- | ---------------------------- | ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| 24/11    | Pré-validation fonctionnelle | SFD : premier jet                                            | [[Présentation entière (prof)#4. Jalons du projet\|(Module 4)]] [[Présentation entière (prof)#5. Livrables attendus\|(Module 5)]] |
| 10-11/12 | Validation d'architecture    | SFD finale + STG                                             | [[Présentation entière (prof)#4. Jalons du projet\|(Module 4)]] [[Présentation entière (prof)#5. Livrables attendus\|(Module 5)]] |
| 04/01    | POC                          | Flux simulé complet émetteur → passerelle → application      | [[Présentation entière (prof)#4. Jalons du projet\|(Module 4)]]                                                                   |
| 07-08/01 | Démo mi-parcours             | Prototype intégré démontrable                                | [[Présentation entière (prof)#4. Jalons du projet\|(Module 4)]]                                                                   |
| 15/01    | Démo finale                  | Application fonctionnelle, revue de code et d'infrastructure | [[Présentation entière (prof)#4. Jalons du projet\|(Module 4)]] [[Présentation entière (prof)#5. Livrables attendus\|(Module 5)]] |


Le dépôt Git doit être partagé dès sa mise en place [[Présentation entière (prof)#5. Livrables attendus|(Module 5)]].

## 11. Questions à trancher en équipe

1. Comment la simulation soumet-elle un incident au QG tout en respectant « pas d'appel HTTP obligatoire » pour les services Java (REST, messagerie, autre) ? [[Présentation entière (prof)#3.1 Remontée d’un nouvel incident|(CDC 3.1)]] [[Présentation entière (prof)#4.4 Technologies à utiliser|(CDC 4.4)]]
2. Distance à vol d'oiseau ou par la route dans le calcul de pré-affectation ? [[Présentation entière (prof)#2.1.2 Gestion des ressources et interventions|(CDC 2.1.2)]]
3. Combien de véhicules et de quels types selon le type et la gravité de l'incident ? [[Présentation entière (prof)#2.1.2 Gestion des ressources et interventions|(CDC 2.1.2)]] [[Présentation entière (prof)#3.2 Nature des incidents|(CDC 3.2)]]
4. Que fait-on si l'intervenant refuse ou ne répond pas dans les 10 s ?
5. Quelle technologie pour le temps réel côté web : polling, SSE ou WebSocket ? [[Présentation entière (prof)#2.1.1 Supervision des interventions|(CDC 2.1.1)]]
6. Comment authentifier les appareils radio, qui est un problème distinct de Keycloak ? [[Présentation entière (prof)#4.2.2 Protocole et sécurité des communications|(CDC 4.2.2)]] [[Présentation entière (prof)#5.2 Sécurité informatique|(CDC 5.2)]]
7. Quelle répartition des tâches à 4, et quel squelette CI/CD ? [[Présentation entière (prof)#4.3 Infrastructure et déploiement|(CDC 4.3)]]
