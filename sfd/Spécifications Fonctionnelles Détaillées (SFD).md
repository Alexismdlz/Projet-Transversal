# Spécifications Fonctionnelles Détaillées - Projet SDMIS Lyon/Villeurbanne 


## Allaux Matisse - Denat Vivien - Mandallaz Alexis - Morrin-Camarasa Gabriel - Oktay Lemi




# Contenu essentiel

- **[[#1. Contexte et objectifs|Contexte et objectifs]]** : périmètre du projet, acteurs concernés et prérequis.
- **[[#2. Description des fonctionnalités|Description des fonctionnalités]]** : cas d'usage, parcours utilisateurs, cas nominaux, cas alternatifs et exceptions.
- **[[#3. Règles de gestion|Règles de gestion (règles métier)]]** : conditions, calculs, droits d'accès et comportements attendus du système.
- **[[#4. Données et écrans|Données et écrans]]** : objets manipulés, champs (type, caractère obligatoire, format) et actions possibles.
- **[[#5. Exigences non fonctionnelles|Exigences non fonctionnelles (ENF)]]** : performance, sécurité, accessibilité ou disponibilité.
- **[[#6. Cybersécurité|Cybersécurité]]** : besoins de sécurité, risques principaux, données personnelles et mode dégradé.
- **[[#7. Glossaire|Glossaire]]** : définition explicite des termes métier et techniques pour éviter toute ambiguïté.

# 1. Contexte et objectifs

## 1.1 Contexte

Le SDMIS de Lyon/Villeurbanne coordonne les interventions d'urgence sur un territoire dense, avec des risques variés et des casernes dispersées : cela exige une coordination précise des ressources humaines et matérielles. Il faut donc réaliser un nouveau système intégré de gestion et de suivi des incidents.

## 1.2 Objectifs

| ID | Objectif | Mise en œuvre (à redéfinir) |
| --- | --- | --- |
| OBJ-1 | Suivre en temps réel les ressources (humaines et matérielles) et les incidents (apparition et évolution) sur une carte | Interface graphique avec une carte et une interface ressources |
| OBJ-2 | **Gérer les incidents** :<br>- Déclarer un incident<br>- Déclencher une intervention<br>- Affecter soi-même les ressources |  |
| OBJ-3 | **Faciliter le déploiement** :<br>- Proposition de création d'interventions, avec affectation automatique des ressources<br>- Affichage du type de l'incident, de la distance de chaque ressource (recalculée en cas de changement) et de son statut (file FIFO, sauf incident plus urgent)<br>- L'utilisateur final choisit | Fenêtre de proposition d'intervention avec la ressource la plus proche et trois choix : créer, modifier, ignorer |
| OBJ-4 | **Équipes de terrain** :<br>- Être localisées<br>- Signaler la fin d'une intervention<br>- Transmettre des informations supplémentaires (fatigue, niveau de carburant) | **Création de l'App Terrain**<br>Mise en place de « priorités » :<br>Incidents : mineur, normal, majeur<br>Fatigue de l'équipe<br>Carburant sur la réserve<br>Ordre : Mineur - Normal - Fatigue - Réserve - Majeur |
| OBJ-5 | **Simuler** :<br>- *Incidents* :<br>-- Type<br>-- Localisation<br>-- Gravité<br>-- Heure<br>- *Véhicules* :<br>-- Localisation<br>-- Déplacement<br>-- Ressource<br>-- Interface de simulation des ressources |  |
| OBJ-6 | **Fonctionnalités supplémentaires** :<br>- Météo (catastrophes naturelles)<br>- Trafic routier<br>- Historique des incidents |  |

## 1.3 Périmètre

**Inclus**

- L'App QG : carte, saisie d'incident, validation des interventions proposées, gestion des interventions, aide à l'affectation, affichage des ressources
- L'App Terrain : localisation, réception des ordres, signalements (arrivée, aggravation, fin d'intervention)
- L'interface d'administration
- La simulation d'incidents et de véhicules
- Le protocole radio entre l'émetteur (à bord de chaque véhicule) et la passerelle, qui retransmet au datacenter
- La cybersécurité du système : authentification par l'Active Directory du SDMIS, pare-feu applicatif, analyse du code, supervision de sécurité, audit et durcissement de l'Active Directory

**Optionnel**

- Intégration de données externes (météo, trafic, historique)
- Déploiement cloud effectif : il suffit de le préparer
- Réception réelle des appels d'urgence : remplacée par la saisie d'un opérateur ou par la simulation

## 1.4 Acteurs

| Acteur | Rôle | Interface |
| --- | --- | --- |
| **Opérateur** | Supervise, déclare les incidents, valide ou crée les interventions | Web <br>(App QG) |
| **Intervenant** | Équipage d'un véhicule : reçoit les ordres, signale son avancement | Terminal du véhicule <br>(App Terrain) |
| **Administrateur** | Gère le référentiel (types, véhicules, casernes) et consulte les comptes, gérés dans l'Active Directory | Web <br>(administration) |
| **Analyste sécurité** | RSSI ou équipe sécurité du SDMIS : surveille les alertes de sécurité, traite les incidents de sécurité, audite l'Active Directory | Outil de supervision, outils d'audit, Web (journal) |
| **Service informatique du SDMIS** | Crée, modifie et désactive les comptes des agents dans l'Active Directory | Outils d'administration de l'AD |
| **Simulation** | Acteur externe : joue les incidents et les véhicules | Points d'entrée normaux des applications |
| **Service Décision/Gestion** | Système : calcule les propositions d'intervention | Service Java |
| **Keycloak** | Système externe : authentification et rôles, relié à l'Active Directory | Système d'authentification |
| **Active Directory** | Système externe : annuaire des agents du SDMIS, source des comptes et des rôles | Annuaire |
| **Supervision de sécurité** | Système : centralise les événements de sécurité et lève les alertes | Outil de supervision (SIEM) |

## 1.5 Prérequis et contraintes

- La simulation et la partie décision/gestion sont en Java, dans des services distincts de la web app
- Architecture modulaire permettant la bascule simulation ↔ réalité
- En simulation : un seul émetteur et une seule passerelle
- Toute personne qui utilise le système est authentifiée via Keycloak, avec son compte de l'Active Directory du SDMIS
- Les audits de l'Active Directory se font uniquement avec l'autorisation écrite du SDMIS
- Un référentiel initial existe : types d'incidents, types de véhicules, casernes, véhicules

# 2. Description des fonctionnalités

## 2.1 Liste des cas d'usage

| ID                                                                      | Cas d'usage                                       | Acteur principal      |
| ----------------------------------------------------------------------- | ------------------------------------------------- | --------------------- |
| [[#CU-01 Suivre la situation sur la carte\|CU-01]]                      | Suivre la situation sur la carte                  | Opérateur             |
| [[#CU-02 Déclarer un incident\|CU-02]]                              | Déclarer un incident                              | Opérateur, Simulation |
| [[#CU-03 Valider une intervention proposée\|CU-03]]                 | Valider une intervention proposée                 | Opérateur             |
| [[#CU-04 Créer ou modifier une intervention manuellement\|CU-04]]   | Créer ou modifier une intervention manuellement   | Opérateur             |
| [[#CU-05 Recevoir un ordre, l'accepter ou le refuser\|CU-05]]       | Recevoir un ordre, l'accepter ou le refuser       | Intervenant           |
| [[#CU-06 Transmettre sa position\|CU-06]]                           | Transmettre sa position                           | Intervenant           |
| [[#CU-07 Signaler arrivée, évolution et fin d'intervention\|CU-07]] | Signaler arrivée, évolution et fin d'intervention | Intervenant           |
| [[#CU-08 Traiter une aggravation et demander un renfort\|CU-08]]    | Traiter une aggravation et demander un renfort    | Opérateur             |
| [[#CU-09 Gérer le référentiel\|CU-09]]                              | Gérer le référentiel                              | Administrateur        |
| [[#CU-10 Gérer les comptes et les rôles\|CU-10]]                    | Gérer les comptes et les rôles                    | Administrateur        |
| [[#CU-11 Simuler incidents et véhicules\|CU-11]]                    | Simuler incidents et véhicules                    | Simulation            |
| [[#CU-12 S'authentifier\|CU-12]]                                    | S'authentifier                                    | Tous les utilisateurs |
| [[#CU-13 Superviser la sécurité et traiter un incident de sécurité\|CU-13]] | Superviser la sécurité et traiter un incident de sécurité | Analyste sécurité |
| [[#CU-14 Auditer l'Active Directory\|CU-14]]                        | Auditer l'Active Directory                        | Analyste sécurité     |

## 2.2 Détail des cas d'usage

- **Scénario nominal** → déroulement normal, quand tout se passe bien.
- **Alternatif** → déroulement qui s'écarte du nominal mais reste valide : le cas d'usage réussit quand même.
- **Exception** → erreur ou anomalie qui empêche le scénario d'aboutir.

### CU-01 Suivre la situation sur la carte

- **Acteur** : Opérateur.
- **Préconditions** : authentifié avec le rôle `operateur`.
- **Déclencheur** : ouverture de la carte.
- **Scénario nominal**
    1. Le système affiche une carte interactive avec les incidents (position, type, gravité, statut) et les véhicules (position, état, disponibilité).
    2. Les données se mettent à jour automatiquement, à une fréquence adaptée au temps réel ([[#3.4 Suivi temps réel|RG-14]], [[#5. Exigences non fonctionnelles|ENF-01]]).
    3. L'opérateur sélectionne un incident ou une intervention : le système affiche le détail et les ressources affectées.
    4. L'opérateur filtre l'affichage par type d'incident et par statut.
- **Alternatifs** :
    1. A1, la connexion temps réel est perdue : un bandeau signale que les données sont obsolètes, avec l'heure de dernière mise à jour, et la reprise est automatique.
    2. A2, un véhicule n'a pas émis depuis longtemps : sa position est marquée « ancienne » ([[#3.4 Suivi temps réel|RG-15]]).
- **Exceptions** :
    1. E1, un service est indisponible : message d'erreur clair, la carte reste consultable avec les dernières données ([[#5. Exigences non fonctionnelles|ENF-04]]).
- **Postcondition** : aucune donnée modifiée.

### CU-02 Déclarer un incident

- **Acteurs** :
    - Opérateur (saisie manuelle)
    - Simulation, qui passe par le même point d'entrée que l'opérateur et jamais par la base directement ([[#3.6 Référentiel, simulation et droits d'accès|RG-40]])
- **Préconditions** : authentification (compte technique pour la simulation).
- **Déclencheur** : un incident est signalé (appel, alarme, génération simulée).
- **Scénario nominal**
    - L'acteur renseigne le type, la gravité, la localisation et l'heure ([[#3.1 Incidents et interventions|RG-01]]).
    - Le système valide les champs et vérifie que le type existe dans le référentiel.
    - Le système crée l'incident au statut « Déclaré » et l'affiche sur la carte ([[#3.1 Incidents et interventions|RG-03]]).
    - Le système déclenche le calcul d'une proposition d'intervention.
- **Alternatifs** :
    - A1, la localisation est choisie par un clic sur la carte.
    - A2, un incident similaire existe à proximité et récemment : le système avertit l'opérateur, qui choisit de créer un nouvel incident ou de rattacher à l'existant ([[#3.1 Incidents et interventions|RG-02]]).
- **Exceptions** :
    - E1, champ obligatoire absent ou format invalide : l'incident n'est pas créé et un message indique le champ ([[#3.1 Incidents et interventions|RG-01]]).
    - E2, type d'incident inconnu : refus ([[#3.1 Incidents et interventions|RG-01]]).
- **Postcondition** : incident « Déclaré » enregistré, événement journalisé ([[#5. Exigences non fonctionnelles|ENF-10]]).

### CU-03 Valider une intervention proposée

- **Acteurs** :
    - Système (propose),
    - Opérateur (décide).
- **Préconditions** : un incident « Déclaré » ou « À pourvoir » existe.
- **Déclencheur** : création d'un incident ([[#CU-02 Déclarer un incident|CU-02]]) ou demande de renfort ([[#CU-08 Traiter une aggravation et demander un renfort|CU-08]]).
- **Scénario nominal**
    - Le service Décision/Gestion calcule une proposition : types de véhicules requis selon le type d'incident, nombre selon la gravité, candidats classés par distance et statut opérationnel ([[#3.3 Proposition automatique d'intervention|RG-10]], [[#3.3 Proposition automatique d'intervention|RG-11]], [[#3.3 Proposition automatique d'intervention|RG-12]]).
    - Le système propose la création de l'intervention en un clic, avec la pré-affectation des ressources.
    - L'opérateur examine la proposition et la valide ([[#3.1 Incidents et interventions|RG-05]]).
    - Le système crée l'intervention, passe l'incident à « En traitement » ([[#3.1 Incidents et interventions|RG-03]]) et envoie les ordres aux véhicules ([[#CU-05 Recevoir un ordre, l'accepter ou le refuser|CU-05]]).
- **Alternatifs** :
    - A1, l'opérateur modifie la proposition (ajout, retrait ou remplacement d'une ressource) avant de valider.
    - A2, il refuse la proposition et passe en saisie manuelle ([[#CU-04 Créer ou modifier une intervention manuellement|CU-04]]).
    - A3, la proposition reste sans réponse : un rappel visuel s'affiche ([[#3.4 Suivi temps réel|RG-16]]) et **rien n'est envoyé sans validation humaine** ([[#3.1 Incidents et interventions|RG-05]]).
- **Exceptions** :
    - E1, ressources insuffisantes : proposition partielle, signalée à l'opérateur ([[#3.3 Proposition automatique d'intervention|RG-13]]).
    - E2, aucune ressource disponible : l'incident passe à « À pourvoir » et une alerte est émise ([[#3.1 Incidents et interventions|RG-03]]).
- **Postcondition** : intervention créée avec ses ressources, ordres émis.

### CU-04 Créer ou modifier une intervention manuellement

- **Acteur** : Opérateur.
- **Préconditions** : un incident existe.
- **Déclencheur** : l'opérateur refuse une proposition ([[#CU-03 Valider une intervention proposée|CU-03]]) ou veut ajuster une intervention en cours.
- **Scénario nominal**
    1. L'opérateur choisit un incident et déclenche une intervention.
    2. Il sélectionne les ressources dans une liste des véhicules disponibles, avec distance et état.
    3. Il valide : le système crée l'intervention et envoie les ordres ([[#CU-05 Recevoir un ordre, l'accepter ou le refuser|CU-05]]).
- **Alternatifs** :
    1. A1, ajout d'une ressource à une intervention en cours.
    2. A2, retrait ou remplacement d'une ressource.
- **Exceptions** :
    1. E1, la ressource est devenue indisponible entre-temps : refus avec message de conflit ([[#3.2 Ressources|RG-08]]).
    2. E2, véhicule « hors service » : non sélectionnable ([[#3.2 Ressources|RG-06]]).
    3. E3, carburant bas ou équipage fatigué : avertissement, l'opérateur peut passer outre ([[#3.2 Ressources|RG-07]]).
- **Postcondition** : intervention à jour, ressources au statut « Affecté » ([[#3.2 Ressources|RG-09]]).

### CU-05 Recevoir un ordre, l'accepter ou le refuser

- **Acteur** : Intervenant.
- **Déclencheur** : le QG émet un ordre d'intervention (liaison descendante via passerelle et émetteur).
- **Scénario nominal**
    1. Le terminal du véhicule reçoit l'ordre : identifiant, type, gravité, coordonnées, heure ([[#5. Exigences non fonctionnelles|ENF-02]]).
    2. Un accusé de réception est renvoyé automatiquement au QG.
    3. L'ordre est **accepté automatiquement**, l'équipage disposant de 10 secondes pour le refuser ([[#3.5 Communications radio|RG-20]]).
    4. À l'expiration sans refus, le véhicule passe à « En route » et le QG est informé ([[#3.2 Ressources|RG-09]]).
- **Alternatifs** :
    1. A1, refus dans les 10 s avec un motif ([[#3.5 Communications radio|RG-20]]) : le QG est notifié, l'opérateur est alerté et une réaffectation est proposée ([[#CU-03 Valider une intervention proposée|CU-03]]).
    2. A2, l'opérateur annule l'ordre avant le départ.
- **Exceptions** :
    1. E1, aucun accusé reçu (message perdu) : retransmission, puis alerte opérateur si l'échec persiste ([[#3.5 Communications radio|RG-21]], [[#5. Exigences non fonctionnelles|ENF-05]]).
    2. E2, ordre reçu en double : ignoré grâce à son identifiant ([[#3.5 Communications radio|RG-22]], [[#5. Exigences non fonctionnelles|ENF-05]]).
- **Postcondition** : véhicule « En route » ou intervention à réaffecter.

### CU-06 Transmettre sa position

- **Acteur** : Intervenant (automatique).
- **Déclencheur** : émission périodique, activée par défaut tant que le véhicule est en service.
- **Scénario nominal**
    1. Le capteur GPS fournit la position au terminal du véhicule.
    2. L'émetteur envoie une trame radio périodique : identifiant du véhicule, position, horodatage.
    3. La passerelle reçoit la trame et la retransmet au datacenter.
    4. Le QG vérifie l'authenticité et l'intégrité de la trame, puis met à jour la position du véhicule ([[#3.5 Communications radio|RG-23]], [[#5. Exigences non fonctionnelles|ENF-09]]).
    5. La carte est rafraîchie ([[#CU-01 Suivre la situation sur la carte|CU-01]]).
- **Alternatifs** :
    1. A1, véhicule à la caserne : fréquence d'émission réduite.
    2. A2, véhicule en intervention : fréquence nominale.
- **Exceptions** :
    1. E1, trame perdue : tolérée, la dernière position est conservée puis marquée « ancienne » ([[#3.4 Suivi temps réel|RG-15]], [[#5. Exigences non fonctionnelles|ENF-05]]).
    2. E2, trame non authentique ou corrompue : rejetée et journalisée ([[#3.5 Communications radio|RG-23]], [[#5. Exigences non fonctionnelles|ENF-09]], [[#5. Exigences non fonctionnelles|ENF-10]]).
    3. E3, position incohérente (saut impossible) : rejetée et journalisée.
- **Postcondition** : position à jour.

### CU-07 Signaler arrivée, évolution et fin d'intervention

- **Acteur** : Intervenant.
- **Déclencheur** : saisie à la demande sur le terminal du véhicule.
- **Scénario nominal**
    1. À l'arrivée, l'équipage signale « sur place » : le véhicule passe à « Sur place » ([[#3.2 Ressources|RG-09]]).
    2. Pendant l'intervention, il peut signaler une évolution (aggravation, besoin de renfort, situation maîtrisée) : le QG alerte l'opérateur ([[#CU-08 Traiter une aggravation et demander un renfort|CU-08]]).
    3. À la fin, l'équipage signale « fin d'intervention » : le véhicule passe à « Retour » ([[#3.2 Ressources|RG-09]]) et ses ressources sont libérées de l'intervention.
    4. Quand tous les véhicules ont signalé la fin, l'intervention est terminée et l'incident passe à « Résolu » ([[#3.1 Incidents et interventions|RG-04]]).
    5. À son arrivée à la caserne, le véhicule redevient « Disponible » ([[#3.2 Ressources|RG-09]]).
- **Alternatifs** :
    1. A1, l'arrivée est détectée automatiquement par proximité.
    2. A2, l'équipage signale un changement d'état fonctionnel (panne, carburant bas, fatigue) : le QG met à jour l'état du véhicule ([[#3.2 Ressources|RG-09]]).
- **Exceptions** :
    1. E1, message non acquitté : retransmission ([[#3.5 Communications radio|RG-21]], [[#5. Exigences non fonctionnelles|ENF-05]]).
    2. E2, fin signalée sans arrivée : acceptée, avec avertissement à l'opérateur.
- **Postcondition** : état du véhicule et de l'intervention à jour.

### CU-08 Traiter une aggravation et demander un renfort

- **Acteur** : Opérateur.
- **Déclencheur** : un signalement d'évolution arrive du terrain ([[#CU-07 Signaler arrivée, évolution et fin d'intervention|CU-07]]). Le QG ne connaît l'évolution d'un incident que par ce que les équipes remontent.
- **Scénario nominal**
    1. Le système alerte l'opérateur et rattache le signalement à l'intervention.
    2. L'opérateur révise la gravité de l'incident si nécessaire.
    3. Le système propose un renfort ([[#CU-03 Valider une intervention proposée|CU-03]]) et l'opérateur le valide ([[#3.1 Incidents et interventions|RG-05]]).
- **Alternatifs** :
    1. A1, l'opérateur ignore l'alerte (elle reste visible).
    2. A2, il demande lui-même un renfort ([[#CU-04 Créer ou modifier une intervention manuellement|CU-04]]).
- **Exceptions** :
    1. E1, aucune ressource disponible : l'incident passe à « À pourvoir » ([[#3.1 Incidents et interventions|RG-03]]).
- **Postcondition** : renfort affecté ou incident à pourvoir.

### CU-09 Gérer le référentiel

- **Acteur** : Administrateur.
- **Préconditions** : authentifié avec le rôle `admin`.
- **Objets** : types d'incidents, types de véhicules, véhicules, casernes, correspondance type d'incident → véhicules requis ([[#3.3 Proposition automatique d'intervention|RG-10]]).
- **Scénario nominal** : l'administrateur liste, crée, modifie ou désactive un élément ; le changement est pris en compte sans redéploiement ([[#3.6 Référentiel, simulation et droits d'accès|RG-31]], [[#5. Exigences non fonctionnelles|ENF-13]]).
- **Alternatifs** :
    - A1, un élément déjà utilisé est désactivé plutôt que supprimé ([[#3.6 Référentiel, simulation et droits d'accès|RG-30]]).
- **Exceptions** :
    - E1, doublon ou valeur invalide : refus avec message.
    - E2, suppression d'un élément utilisé : refusée ([[#3.6 Référentiel, simulation et droits d'accès|RG-30]]).
- **Postcondition** : référentiel à jour, historique conservé.

### CU-10 Gérer les comptes et les rôles

- **Acteurs** : Service informatique du SDMIS (dans l'Active Directory), Administrateur (dans l'application).
- **Préconditions** : authentifié avec le rôle `admin`.
- **Rôles** : `operateur`, `intervenant`, `admin`, `securite`, chacun attribué par un groupe de l'Active Directory ([[#3.7 Cybersécurité|RG-51]]).
- **Scénario nominal**
    1. Le service informatique crée le compte de l'agent dans l'Active Directory et l'ajoute au groupe de son rôle.
    2. Le compte et son rôle sont synchronisés automatiquement dans l'application ([[#3.7 Cybersécurité|RG-52]]).
    3. L'administrateur consulte la liste des comptes et de leurs rôles (E-ADM-02).
- **Alternatifs** :
    1. A1, l'administrateur demande une synchronisation immédiate.
    2. A2, départ ou suspension d'un agent : le service informatique désactive le compte dans l'AD ; l'administrateur peut fermer sans attendre les sessions ouvertes de l'agent.
- **Exceptions** :
    1. E1, l'Active Directory est indisponible : les comptes déjà synchronisés restent visibles, mais les nouvelles connexions sont impossibles, sauf avec le compte administrateur de secours ([[#3.7 Cybersécurité|RG-56]]).
    2. E2, un compte appartient à des groupes de rôles incompatibles (par exemple `intervenant` et `admin`) : il est signalé à l'analyste sécurité.
- **Postcondition** : droits à jour ; l'application ne stocke aucun mot de passe ([[#5. Exigences non fonctionnelles|ENF-06]]).

### CU-11 Simuler incidents et véhicules

- **Acteurs** : Simulation, Testeur.
- **Préconditions** : un scénario est choisi.
- **Scénario nominal**
    1. Le testeur configure le scénario (nombre et types d'incidents, fréquence, zone) ou saisit les événements à la main.
    2. La simulation génère des incidents et les soumet par le point d'entrée de [[#CU-02 Déclarer un incident|CU-02]] ([[#3.6 Référentiel, simulation et droits d'accès|RG-40]], [[#5. Exigences non fonctionnelles|ENF-12]]).
    3. Elle fait évoluer chaque incident dans son état interne : aggravation tant qu'aucun véhicule n'est arrivé, résolution à une vitesse dépendant des moyens présents ([[#3.6 Référentiel, simulation et droits d'accès|RG-41]]).
    4. Elle simule les véhicules : déplacement, émission radio via l'émetteur, réception des ordres, acceptation ou refus.
    5. Elle journalise tout ce qu'elle émet, pour comparer avec ce que le QG a reçu.
- **Alternatifs** :
    1. A1, un testeur saisit lui-même les informations du terminal d'un véhicule via une interface de simulation.
    2. A2, un scénario est rejoué à l'identique.
- **Exceptions** :
    1. E1, le QG est indisponible : la simulation n'écrit jamais en base à sa place ; elle réessaie par le point d'entrée ([[#3.6 Référentiel, simulation et droits d'accès|RG-40]]).
- **Postcondition** : journal de simulation disponible.

### CU-12 S'authentifier

- **Acteurs** : Opérateur, Intervenant, Administrateur, Analyste sécurité.
- **Préconditions** : compte actif dans l'Active Directory et membre d'un groupe de rôle.
- **Déclencheur** : ouverture de l'App QG, de l'administration, ou de l'App Terrain à la prise de service.
- **Scénario nominal**
    1. Le système redirige l'utilisateur vers la page de connexion Keycloak.
    2. L'utilisateur saisit son identifiant et son mot de passe de l'Active Directory.
    3. Le système vérifie le mot de passe auprès de l'Active Directory ([[#3.7 Cybersécurité|RG-50]]) et déduit le rôle des groupes de l'agent ([[#3.7 Cybersécurité|RG-51]]).
    4. Pour les rôles `admin` et `securite`, l'utilisateur saisit en plus un code à usage unique ([[#3.7 Cybersécurité|RG-53]]).
    5. L'utilisateur accède aux seuls écrans de son rôle ; sa session dure au plus une garde (8 h).
- **Alternatifs** :
    1. A1, l'utilisateur est déjà connecté sur ce poste : accès direct, sans nouvelle saisie.
    2. A2, l'Active Directory est indisponible : seul le compte administrateur de secours peut se connecter, et chaque utilisation déclenche une alerte ([[#3.7 Cybersécurité|RG-56]]).
- **Exceptions** :
    1. E1, identifiant ou mot de passe faux : message générique, qui ne dit pas si l'identifiant existe.
    2. E2, 5 échecs en 15 min : compte bloqué temporairement et alerte à l'analyste sécurité ([[#3.7 Cybersécurité|RG-54]]).
    3. E3, compte sans groupe de rôle : accès refusé ([[#3.7 Cybersécurité|RG-51]]).
    4. E4, accès depuis l'extérieur du réseau du SDMIS à l'App QG ou à l'administration : refusé ([[#3.7 Cybersécurité|RG-55]]).
- **Postcondition** : connexion journalisée, réussie ou non ([[#5. Exigences non fonctionnelles|ENF-10]]).

### CU-13 Superviser la sécurité et traiter un incident de sécurité

- **Acteur** : Analyste sécurité.
- **Préconditions** : authentifié avec le rôle `securite` et la double authentification.
- **Déclencheur** : une alerte de sécurité est levée ([[#3.7 Cybersécurité|RG-59]]), ou contrôle périodique.
- **Scénario nominal**
    1. La supervision de sécurité centralise les événements : connexions et échecs, requêtes bloquées par le pare-feu applicatif, trames radio rejetées, modifications des groupes de l'Active Directory.
    2. Un événement critique lève une alerte, visible dans la console de supervision (E-SEC-01).
    3. L'analyste qualifie l'alerte : faux positif ou incident de sécurité.
    4. Pour un incident, il confine la menace selon le cas : désactivation du compte dans l'AD et fermeture de ses sessions, blocage d'une adresse IP au pare-feu applicatif, révocation de la clé radio d'un véhicule ([[#3.7 Cybersécurité|RG-61]]).
    5. Il consigne les actions menées et clôt l'alerte avec un compte rendu.
- **Alternatifs** :
    1. A1, faux positif : l'alerte est classée et la règle de détection ajustée.
    2. A2, l'incident touche l'opérationnel (véhicule dont la clé est révoquée, compte d'opérateur suspendu) : les opérateurs sont prévenus par un bandeau et le véhicule n'est plus proposé.
- **Exceptions** :
    1. E1, la supervision est indisponible : chaque composant conserve ses journaux et les transmet à son retour ([[#5. Exigences non fonctionnelles|ENF-10]]).
- **Postcondition** : incident tracé de bout en bout, mesures de confinement journalisées.

### CU-14 Auditer l'Active Directory

- **Acteur** : Analyste sécurité.
- **Préconditions** : autorisation écrite du SDMIS ; compte d'audit dédié ; poste d'audit identifié.
- **Déclencheur** : échéance mensuelle ou trimestrielle ([[#3.7 Cybersécurité|RG-60]]), ou changement majeur dans l'AD.
- **Scénario nominal**
    1. Chaque mois, l'analyste lance un bilan de santé de l'AD (PingCastle) : score de risque et liste des points à corriger.
    2. Chaque trimestre, il complète par :
        - les indicateurs d'exposition et de compromission (Purple Knight) ;
        - les chemins d'attaque vers les administrateurs du domaine et vers les groupes de rôle de l'application (BloodHound, Adalanche) ;
        - les stratégies de groupe mal configurées (Group3r) ;
        - les secrets laissés sur les partages de fichiers (Snaffler).
    3. Il compare les résultats à l'audit précédent et aux objectifs ([[#5. Exigences non fonctionnelles|ENF-20]]).
    4. Il transmet un plan de remédiation au service informatique et en suit l'avancement.
- **Alternatifs** :
    1. A1, un point critique est découvert (par exemple un chemin d'attaque vers le groupe des administrateurs de l'application) : il est traité comme un incident de sécurité ([[#CU-13 Superviser la sécurité et traiter un incident de sécurité|CU-13]]).
- **Exceptions** :
    1. E1, l'antivirus bloque un outil de collecte : exclusion temporaire, limitée au poste d'audit et à la durée de l'audit, validée par le SDMIS.
- **Postcondition** : rapport d'audit archivé (E-SEC-02), remédiations suivies.

# 3. Règles de gestion

## 3.1 Incidents et interventions

| ID | Règle |
| --- | --- |
| RG-01 | Un incident a obligatoirement un type du référentiel, une gravité, des coordonnées et une heure. |
| RG-02 | Si un incident de même type existe à moins de 100 m et depuis moins de 15 min, l'opérateur est averti avant création. |
| RG-03 | Statuts d'un incident : Déclaré → En traitement → Résolu. Un incident sans ressource disponible est « À pourvoir ». |
| RG-04 | Une intervention se termine quand tous ses véhicules ont signalé la fin ; l'incident passe alors à « Résolu ». |
| RG-05 | Aucun ordre n'est envoyé sans validation par un opérateur : le système propose, l'humain décide. |

## 3.2 Ressources

| ID | Règle |
| --- | --- |
| RG-06 | Un véhicule « Hors service » ne peut pas être affecté. |
| RG-07 | Un véhicule dont le carburant est bas ou dont l'équipage est fatigué peut être affecté, avec un avertissement. |
| RG-08 | Un véhicule n'est affecté qu'à une seule intervention active à la fois. |
| RG-09 | États d'un véhicule : Disponible → Affecté → En route → Sur place → Retour → Disponible. « Hors service » est possible à tout moment. |

## 3.3 Proposition automatique d'intervention

| ID | Règle |
| --- | --- |
| RG-10 | Les véhicules requis (types et nombre) dépendent du type et de la gravité de l'incident. Cette correspondance est une donnée du référentiel, pas du code. |
| RG-11 | Les candidats sont les véhicules du type requis, « Disponibles » et non « Hors service ». |
| RG-12 | Les candidats sont classés par distance au lieu de l'incident, puis par état fonctionnel (carburant, fatigue). Distance par la route si possible, sinon à vol d'oiseau. |
| RG-13 | Si les ressources sont insuffisantes, la proposition est partielle et signalée. Elle ne bloque jamais l'opérateur. |

## 3.4 Suivi temps réel

| ID | Règle |
| --- | --- |
| RG-14 | La carte est rafraîchie au moins toutes les 5 s en cas de polling. |
| RG-15 | Une position est marquée « ancienne » si aucune trame n'est reçue depuis 3 périodes d'émission. |
| RG-16 | Une proposition non traitée après 60 s déclenche un rappel visuel, sans action automatique. |

## 3.5 Communications radio

| ID | Règle |
| --- | --- |
| RG-20 | Un ordre est accepté automatiquement ; l'équipage peut le refuser dans les 10 secondes suivant sa réception. |
| RG-21 | Un message critique sans accusé est retransmis 3 fois, puis une alerte est levée. |
| RG-22 | Chaque message porte un identifiant unique ; un message déjà traité est ignoré. |
| RG-23 | Tout message radio doit être authentifié et son intégrité vérifiée, sinon il est rejeté. |

## 3.6 Référentiel, simulation et droits d'accès

| ID | Règle |
| --- | --- |
| RG-30 | Un élément du référentiel déjà utilisé ne se supprime pas, il se désactive. |
| RG-31 | Les modifications du référentiel sont prises en compte sans redéploiement. |
| RG-40 | La simulation n'utilise que les cas d'usage normaux des systèmes ; elle n'écrit jamais dans la base du QG. |
| RG-41 | L'état interne de la simulation (gravité réelle, progression) n'est jamais lu par le QG. |

**Droits d'accès**

| Action | Opérateur | Intervenant | Administrateur | Analyste sécurité |
| --- | --- | --- | --- | --- |
| S'authentifier ([[#CU-12 S'authentifier\|CU-12]]) | Oui | Oui | Oui, avec double authentification | Oui, avec double authentification |
| Voir la carte et les interventions ([[#CU-01 Suivre la situation sur la carte\|CU-01]]) | Oui | Non | Oui, en lecture | Non |
| Déclarer un incident ([[#CU-02 Déclarer un incident\|CU-02]]) | Oui | Non | Non | Non |
| Valider ou créer une intervention ([[#CU-03 Valider une intervention proposée\|CU-03]], [[#CU-04 Créer ou modifier une intervention manuellement\|CU-04]], [[#CU-08 Traiter une aggravation et demander un renfort\|CU-08]]) | Oui | Non | Non | Non |
| Recevoir et signaler depuis le terrain ([[#CU-05 Recevoir un ordre, l'accepter ou le refuser\|CU-05]] à [[#CU-07 Signaler arrivée, évolution et fin d'intervention\|CU-07]]) | Non | Oui, pour son véhicule | Non | Non |
| Gérer le référentiel ([[#CU-09 Gérer le référentiel\|CU-09]]) | Non | Non | Oui | Non |
| Consulter les comptes et forcer la synchronisation ([[#CU-10 Gérer les comptes et les rôles\|CU-10]]) | Non | Non | Oui | Oui, en lecture |
| Consulter le journal d'audit (E-SEC-03) | Non | Non | Oui | Oui |
| Superviser la sécurité, confiner un incident ([[#CU-13 Superviser la sécurité et traiter un incident de sécurité\|CU-13]]) | Non | Non | Non | Oui |
| Auditer l'Active Directory ([[#CU-14 Auditer l'Active Directory\|CU-14]]) | Non | Non | Non | Oui |

Personne ne cumule les rôles `intervenant` ou `operateur` avec `admin` ou `securite` (séparation des tâches).

## 3.7 Cybersécurité

| ID | Règle |
| --- | --- |
| RG-50 | Chaque utilisateur se connecte avec son compte de l'Active Directory ; le mot de passe est vérifié par l'annuaire et n'est jamais stocké par l'application. |
| RG-51 | Le rôle d'un utilisateur découle de son groupe dans l'Active Directory. Un compte sans groupe de rôle n'a aucun accès. |
| RG-52 | Un compte créé, modifié, désactivé ou retiré de son groupe dans l'AD est pris en compte au plus tard 15 min après. L'administrateur peut forcer la prise en compte et fermer les sessions ouvertes immédiatement. |
| RG-53 | Les rôles `admin` et `securite` exigent une double authentification (code à usage unique). |
| RG-54 | Après 5 échecs de connexion en 15 min, le compte est bloqué temporairement et une alerte est levée. |
| RG-55 | L'App QG et l'administration ne sont accessibles que depuis le réseau du SDMIS. |
| RG-56 | Un compte administrateur de secours, propre à l'application, existe toujours pour le cas où l'AD est indisponible ; chaque utilisation lève une alerte. |
| RG-57 | Une requête jugée malveillante par le pare-feu applicatif est bloquée et journalisée sans atteindre l'application. |
| RG-58 | Aucune version n'est déployée si l'analyse du code signale un nouveau bug ou une nouvelle vulnérabilité. |
| RG-59 | Les événements de sécurité (connexions, blocages du pare-feu applicatif, trames radio rejetées, modifications des groupes de l'AD) sont centralisés ; un événement critique lève une alerte à l'analyste sécurité. |
| RG-60 | L'Active Directory est audité chaque mois (bilan de santé) et chaque trimestre (chemins d'attaque, stratégies de groupe, secrets sur les partages). Tout point critique fait l'objet d'une remédiation suivie. |
| RG-61 | La clé radio d'un véhicule perdu, volé ou compromis est révoquée : ses messages sont rejetés et il n'est plus proposé à l'affectation. |
| RG-62 | Aucun secret (clé radio, mot de passe de service, jeton) ne figure dans le code ni dans le dépôt de code. |

# 4. Données et écrans

## 4.1 Objets manipulés

Les types et formats sont indicatifs et seront figés dans la STG. Tous les objets portent un identifiant unique (UUID) et des dates de création et de modification.

**Incident**

| Champ | Type | Obligatoire | Format / contrainte |
| --- | --- | --- | --- |
| type | Référence TypeIncident | Oui | Type actif du référentiel |
| gravité | Entier | Oui | De 1 à 4 |
| latitude, longitude | Décimal | Oui | WGS84, latitude de -90 à 90, longitude de -180 à 180 |
| adresse | Texte | Non | 255 caractères maximum |
| heure de survenue | Date et heure | Oui | ISO 8601, pas dans le futur |
| statut | Énumération | Oui | Déclaré, En traitement, À pourvoir, Résolu ; défaut Déclaré |
| créé par | Référence compte | Oui | Compte de l'agent (Active Directory, via Keycloak) |

**Intervention et affectation**

| Champ | Type | Obligatoire | Format / contrainte |
| --- | --- | --- | --- |
| incident | Référence Incident | Oui | Un incident peut avoir plusieurs interventions (renfort) |
| statut | Énumération | Oui | En cours, Terminée |
| validée par | Référence compte | Oui | Compte au rôle `operateur` |
| affectations | Liste | Oui | Au moins une |
| affectation : véhicule | Référence Véhicule | Oui | Véhicule disponible ([[#3.3 Proposition automatique d'intervention\|RG-11]]) |
| affectation : heure de l'ordre | Date et heure | Oui | ISO 8601 |
| affectation : accusé de réception | Date et heure | Non | Renseigné à réception de l'accusé |
| affectation : refus et motif | Booléen et texte | Non | Motif sur 255 caractères maximum |
| affectation : heures d'arrivée et de fin | Dates et heures | Non | Renseignées par les signalements [[#CU-07 Signaler arrivée, évolution et fin d'intervention\|CU-07]] |

**Véhicule**

| Champ | Type | Obligatoire | Format / contrainte |
| --- | --- | --- | --- |
| identifiant opérationnel | Texte | Oui | Unique, 20 caractères maximum |
| type | Référence TypeVéhicule | Oui | Type actif du référentiel |
| caserne de rattachement | Référence Caserne | Oui |  |
| statut | Énumération | Oui | Disponible, Affecté, En route, Sur place, Retour ([[#3.2 Ressources\|RG-09]]) |
| état fonctionnel | Énumération | Oui | Normal, Dégradé, Hors service |
| carburant | Entier | Oui | De 0 à 100 (%) |
| fatigue de l'équipage | Entier | Non | De 0 à 100 |
| dernière position et heure | Décimaux et date | Non | WGS84, ISO 8601 |

**Référentiel**

| Objet | Champs principaux | Contraintes |
| --- | --- | --- |
| TypeIncident | libellé, description, actif | Libellé unique, 80 caractères maximum |
| TypeVéhicule | libellé, actif | Libellé unique, 80 caractères maximum |
| Besoin | type d'incident, gravité, type de véhicule, quantité | Quantité entière supérieure ou égale à 1 ([[#3.3 Proposition automatique d'intervention\|RG-10]]) |
| Caserne | nom, latitude, longitude | Nom unique |

**Alerte de sécurité**

| Champ | Type | Obligatoire | Format / contrainte |
| --- | --- | --- | --- |
| type | Énumération | Oui | Échecs de connexion, requête bloquée, trame rejetée, modification de groupe AD, compte de secours utilisé, point d'audit critique |
| criticité | Énumération | Oui | Faible, Moyenne, Élevée, Critique |
| source | Texte | Oui | Composant ou système à l'origine |
| horodatage | Date et heure | Oui | ISO 8601 |
| statut | Énumération | Oui | Nouvelle, En cours, Faux positif, Traitée ; défaut Nouvelle |
| traitée par | Référence compte | Non | Compte au rôle `securite` |
| compte rendu | Texte | Non | Obligatoire pour passer à « Traitée » |

## 4.2 Messages radio

Le format binaire exact relève de la STG. Chaque message porte un identifiant unique, un numéro de séquence, l'identifiant du véhicule, un horodatage et une marque d'authentification ([[#3.5 Communications radio|RG-22]], [[#3.5 Communications radio|RG-23]])

| Message | Sens | Mode d'envoi | Contenu utile |
| --- | --- | --- | --- |
| Position | Véhicule vers QG | Périodique | Latitude, longitude |
| Ordre d'intervention | QG vers véhicule | À la demande | Identifiant d'intervention, type, gravité, coordonnées, heure |
| Accusé de réception | Véhicule vers QG | À la demande | Identifiant du message acquitté |
| Refus | Véhicule vers QG | À la demande | Identifiant d'intervention, motif |
| Arrivée sur place | Véhicule vers QG | À la demande | Identifiant d'intervention |
| Évolution | Véhicule vers QG | À la demande | Identifiant d'intervention, nature (aggravation, renfort, maîtrisée) |
| Fin d'intervention | Véhicule vers QG | À la demande | Identifiant d'intervention |
| Changement d'état | Véhicule vers QG | À la demande | État fonctionnel, carburant |

## 4.3 Écrans et actions

| ID | Écran | Contenu | Actions possibles | Cas d'usage |
| --- | --- | --- | --- | --- |
| E-OP-01 | Carte opérateur | Carte, incidents, véhicules, légende des statuts, bandeau de fraîcheur des données | Sélectionner, filtrer, recentrer, ouvrir une fiche | [[#CU-01 Suivre la situation sur la carte\|CU-01]] |
| E-OP-02 | Fiche incident ou intervention | Détail, ressources affectées, historique des signalements | Réviser la gravité, ajouter ou retirer une ressource | [[#CU-01 Suivre la situation sur la carte\|CU-01]], [[#CU-04 Créer ou modifier une intervention manuellement\|CU-04]], [[#CU-08 Traiter une aggravation et demander un renfort\|CU-08]] |
| E-OP-03 | Saisie d'incident | Type, gravité, localisation (clic carte ou adresse), heure | Valider, annuler | [[#CU-02 Déclarer un incident\|CU-02]] |
| E-OP-04 | Proposition d'intervention | Ressources pré-affectées avec distance et état, avertissements | Valider en un clic, modifier, refuser | [[#CU-03 Valider une intervention proposée\|CU-03]] |
| E-OP-05 | Affectation manuelle | Liste des véhicules disponibles filtrable, distance, état | Sélectionner, valider | [[#CU-04 Créer ou modifier une intervention manuellement\|CU-04]] |
| E-INT-01 | Ordre reçu (terminal) | Type, gravité, adresse, heure, compte à rebours de 10 s | Refuser avec motif | [[#CU-05 Recevoir un ordre, l'accepter ou le refuser\|CU-05]] |
| E-INT-02 | Intervention en cours (terminal) | Résumé de l'intervention, état du véhicule | Signaler arrivée, évolution, fin, changement d'état | [[#CU-07 Signaler arrivée, évolution et fin d'intervention\|CU-07]] |
| E-INT-03 | Statut du terminal | État du GPS et de la liaison radio | Aucune (information) | [[#CU-06 Transmettre sa position\|CU-06]] |
| E-ADM-01 | Référentiel | Listes des types, véhicules, casernes, besoins | Créer, modifier, désactiver | [[#CU-09 Gérer le référentiel\|CU-09]] |
| E-ADM-02 | Comptes | Liste des comptes et rôles issus de l'AD, date de dernière synchronisation | Forcer la synchronisation, fermer les sessions d'un compte | [[#CU-10 Gérer les comptes et les rôles\|CU-10]] |
| E-SEC-01 | Console de supervision (outil de supervision) | Alertes de sécurité, événements, tableaux de bord | Qualifier, confiner, clore une alerte | [[#CU-13 Superviser la sécurité et traiter un incident de sécurité\|CU-13]] |
| E-SEC-02 | Rapports d'audit de l'AD | Score de risque, points à corriger, évolution entre audits | Consulter, comparer, suivre les remédiations | [[#CU-14 Auditer l'Active Directory\|CU-14]] |
| E-SEC-03 | Journal d'audit | Actions des utilisateurs, filtrables par compte, action et période | Rechercher, exporter | [[#CU-13 Superviser la sécurité et traiter un incident de sécurité\|CU-13]] |
| E-SIM-01 | Configuration de la simulation | Scénario, fréquence, zone, graine aléatoire | Lancer, mettre en pause, arrêter, rejouer | [[#CU-11 Simuler incidents et véhicules\|CU-11]] |
| E-SIM-02 | Saisie terminal simulé | Champs du terminal d'un véhicule simulé | Envoyer un signalement à la place de l'équipage | [[#CU-11 Simuler incidents et véhicules\|CU-11]] |

# 5. Exigences non fonctionnelles

| ID | Catégorie | Exigence |
| --- | --- | --- |
| ENF-01 | Performance | Un nouvel incident ou une nouvelle position apparaît sur la carte en moins de 5 s. |
| ENF-02 | Performance | Un ordre atteint le terminal du véhicule en moins de 3 s, pour laisser sa place à la fenêtre de refus de 10 s. |
| ENF-03 | Capacité | Le système supporte 100 véhicules et 50 incidents simultanés. |
| ENF-04 | Disponibilité et reprise | Après un redémarrage d'un service, aucun incident ni aucune intervention n'est perdu, et l'état est reconstruit. |
| ENF-05 | Fiabilité radio | Le système tolère les pertes de messages : retransmission, déduplication, cohérence des données. |
| ENF-06 | Sécurité : accès | Toute fonction est protégée par une authentification Keycloak reliée à l'Active Directory du SDMIS, et par des rôles issus des groupes de l'AD ; double authentification pour les comptes à privilèges. |
| ENF-07 | Sécurité : applicative | Les bonnes pratiques de l'OWASP Top 10 sont respectées. |
| ENF-08 | Sécurité : échanges | Les échanges API et réseau sont chiffrés. |
| ENF-09 | Sécurité : radio | Les messages radio garantissent l'intégrité et l'authenticité, et la confidentialité dans la mesure du possible. Le niveau de chiffrement est à voir avec les enseignants. |
| ENF-10 | Traçabilité | Les actions des utilisateurs, les messages échangés et les événements de sécurité sont journalisés. Le journal ne peut être ni modifié ni supprimé, et il est conservé de 6 mois à 1 an. |
| ENF-11 | Accessibilité et ergonomie | Contrastes suffisants, tailles de texte adaptées à une tablette en véhicule, statuts jamais signalés par la couleur seule. |
| ENF-12 | Modularité | Les composants sont découplés ; la bascule simulation vers réalité ne modifie pas l'App QG. |
| ENF-13 | Extensibilité | Un nouveau type d'incident ou de véhicule s'ajoute sans modifier le code. |
| ENF-14 | Qualité | Tests unitaires API et backend, documentation d'installation, d'architecture et d'utilisation, tableau des charges. |
| ENF-15 | Déploiement | Compilation, tests et déploiement automatisés (CI/CD), déploiement cloud préparé. |
| ENF-16 | Souveraineté | Hébergement et traitement des données documentés (option). |
| ENF-17 | Sécurité : périmètre | Un pare-feu applicatif (WAF) filtre toutes les requêtes venant de l'extérieur ; il bloque les attaques web courantes (injections, XSS) et limite le débit par adresse. |
| ENF-18 | Sécurité : code | Le code est analysé à chaque livraison (SonarQube) ; la livraison est bloquée en cas de nouveau bug ou de nouvelle vulnérabilité, ou si la couverture de tests du code nouveau est inférieure à 70 %. |
| ENF-19 | Sécurité : détection | Les événements de sécurité de l'application, du pare-feu applicatif, de Keycloak et de l'Active Directory sont centralisés dans un outil de supervision ; une alerte critique est visible par l'analyste en moins de 5 min. |
| ENF-20 | Sécurité : annuaire | L'Active Directory est durci selon les recommandations de l'ANSSI : aucun point critique ouvert au bilan de santé, aucun chemin d'attaque vers les groupes de rôle de l'application depuis un compte non administrateur, niveau ANSSI ≥ 3 visé. |
| ENF-21 | Sécurité : secrets | Les secrets sont stockés hors du code, accessibles aux seuls composants qui en ont besoin, et renouvelables sans redéploiement. |
| ENF-22 | Sécurité : réaction | Un compte ou une clé radio compromis peut être neutralisé en moins de 15 min après détection. |

# 6. Cybersécurité

Le système envoie des secours : une attaque qui fausse un ordre, une position ou un statut peut retarder une intervention. La sécurité est donc traitée comme une exigence opérationnelle, au même titre que la performance.

## 6.1 Besoins de sécurité

Échelle : 1 faible, 2 moyen, 3 fort, 4 critique. D = disponibilité, I = intégrité, C = confidentialité, T = traçabilité.

| Bien à protéger | D | I | C | T | Pourquoi |
| --- | --- | --- | --- | --- | --- |
| Ordres d'intervention | 4 | 4 | 2 | 4 | Un ordre faux, bloqué ou retardé envoie ou retient des secours |
| Positions et statuts des véhicules | 4 | 4 | 3 | 3 | Base de toutes les propositions ; leur connaissance révèle où les secours manquent |
| Incidents (lieu, adresse, gravité) | 4 | 4 | 3 | 4 | Données sur des victimes ; un incident effacé n'est jamais traité |
| Référentiel (besoins par type d'incident) | 3 | 4 | 1 | 4 | Une correspondance faussée fausse toutes les propositions |
| Comptes et rôles (Active Directory) | 4 | 4 | 3 | 4 | Qui contrôle l'AD contrôle l'application |
| Clés radio | 3 | 4 | 4 | 3 | Une clé volée permet de se faire passer pour un véhicule |
| Journaux | 2 | 4 | 3 | 4 | Seule preuve de qui a fait quoi |

## 6.2 Principaux risques

| ID | Scénario | Conséquence | Mesures |
| --- | --- | --- | --- |
| R-01 | Un attaquant forge ou rejoue des messages radio (fausse fin d'intervention, fausse position) | Véhicule cru disponible, secours mal affectés | RG-22, RG-23, RG-61, ENF-09 |
| R-02 | Vol des identifiants d'un opérateur (hameçonnage) | Ordres ou annulations frauduleux | RG-50, RG-54, RG-55, ENF-19 |
| R-03 | Prise de contrôle de l'Active Directory (Kerberoasting, chemin d'attaque, stratégie de groupe vulnérable) | Création d'un faux administrateur, accès complet | RG-51, RG-60, ENF-20, [[#CU-14 Auditer l'Active Directory\|CU-14]] |
| R-04 | Injection ou XSS sur l'App QG | Vol de session, modification de données | RG-57, ENF-07, ENF-17, ENF-18 |
| R-05 | Déni de service sur l'App QG ou brouillage radio | Plus de suivi ni d'ordres | ENF-04, ENF-17, mode dégradé ([[#6.4 Mode dégradé\|§6.4]]) |
| R-06 | Vulnérabilité dans le code livré ou dans une bibliothèque | Compromission d'un serveur | RG-58, ENF-18 |
| R-07 | Fuite de secrets dans le dépôt de code ou sur un partage | Accès non autorisé, messages forgés | RG-62, ENF-21, [[#CU-14 Auditer l'Active Directory\|CU-14]] |
| R-08 | Perte ou vol d'une tablette ou d'une micro:bit | Messages émis au nom du véhicule | RG-61, ENF-22 |
| R-09 | Abus de droits par un compte légitime | Modification du référentiel, effacement de traces | Droits par rôle (§3.6), séparation des tâches, ENF-10 |

## 6.3 Données personnelles

Les adresses d'incident, les noms des agents et les journaux nominatifs sont des données personnelles (RGPD) :

- seuls les rôles qui en ont besoin y accèdent (§3.6) ;
- les durées de conservation sont fixées : journaux de 6 mois à 1 an (ENF-10), incidents selon les règles d'archivage du SDMIS ;
- le traitement est inscrit au registre du SDMIS, avec son délégué à la protection des données.

## 6.4 Mode dégradé

Si l'application est indisponible ou compromise, le QG bascule sur ses procédures habituelles hors application (radio vocale, main courante papier). Le système ne bloque jamais ce retour : à la reprise, les événements survenus pendant la coupure sont ressaisis par les opérateurs, et l'analyste sécurité vérifie l'intégrité des données avant la remise en service ([[#CU-13 Superviser la sécurité et traiter un incident de sécurité|CU-13]]).

# 7. Glossaire

| Terme | Définition |
| --- | --- |
| SDMIS | Service Départemental-Métropolitain d'Incendie et de Secours de Lyon/Villeurbanne. |
| QG | Quartier général du SDMIS, d'où les opérateurs supervisent. |
| App QG | Application principale du QG : supervision, gestion des ressources et des interventions. |
| App Terrain | Dispositif de saisie et de transmission embarqué dans un véhicule. |
| Incident | Événement nécessitant une réponse des secours (incendie, secours à personne, accident, etc.). |
| Intervention | Réponse organisée à un incident, avec des ressources affectées. |
| Ressource | Véhicule ou personnel pouvant être affecté à une intervention. |
| Affectation | Lien entre une intervention et un véhicule, avec son ordre et ses signalements. |
| Pré-affectation | Proposition automatique de ressources, soumise à la validation de l'opérateur. |
| Gravité | Niveau d'importance d'un incident, de 1 à 4. |
| Statut opérationnel | Disponibilité d'un véhicule : Disponible, Affecté, En route, Sur place, Retour. |
| État fonctionnel | Condition d'un véhicule ou de son équipage : carburant, panne, fatigue. |
| Caserne | Lieu de rattachement et de retour des véhicules. |
| Référentiel | Ensemble des données de configuration : types, véhicules, casernes, besoins. |
| Émetteur | Dispositif radio à bord du véhicule, associé à un capteur GPS et à un terminal. |
| Passerelle | Récepteur-émetteur radio qui retransmet les messages au datacenter. |
| Microbit | Carte électronique programmable utilisée pour l'émetteur et la passerelle. |
| Datacenter | Environnement serveur qui héberge les services. |
| Simulation | Outil qui représente les éléments externes au système (incidents, véhicules) pour le tester. |
| Point d'entrée | Fonction normale du système par laquelle un acteur, y compris la simulation, agit. |
| Temps réel | Mise à jour de l'affichage avec un délai court et borné (polling, SSE ou WebSocket). |
| Polling | Interrogation répétée du serveur à intervalle régulier. |
| SSE, WebSocket | Mécanismes de diffusion d'événements du serveur vers le navigateur. |
| Accusé de réception | Message confirmant la bonne réception d'un autre message. |
| Rejeu | Attaque qui renvoie un ancien message valide ; contrée par identifiant et numéro de séquence. |
| MAC | Code d'authentification de message, qui prouve l'intégrité et l'origine. |
| Keycloak | Serveur d'authentification et de gestion des rôles. |
| OWASP Top 10 | Liste des dix risques de sécurité applicative les plus courants. |
| SAST | Analyse statique du code pour détecter des vulnérabilités (SonarQube). |
| Active Directory (AD) | Annuaire Microsoft du SDMIS : comptes des agents, groupes, mots de passe. |
| Groupe de rôle | Groupe de l'AD dont l'appartenance donne un rôle dans l'application (`operateur`, `intervenant`, `admin`, `securite`). |
| Double authentification | Connexion qui exige, en plus du mot de passe, un code à usage unique généré sur un appareil personnel. |
| Compte de secours | Compte administrateur propre à l'application, utilisable seulement si l'AD est indisponible. |
| Pare-feu applicatif (WAF) | Filtre placé devant l'application, qui bloque les requêtes web malveillantes. |
| Barrière qualité | Seuils de qualité et de sécurité du code en dessous desquels une livraison est refusée. |
| Supervision de sécurité (SIEM) | Outil qui centralise les journaux de sécurité, les corrèle et lève des alertes (Wazuh). |
| Incident de sécurité | Événement qui menace la disponibilité, l'intégrité, la confidentialité ou la traçabilité du système. |
| Confinement | Action qui limite un incident de sécurité : désactiver un compte, bloquer une adresse, révoquer une clé. |
| Durcissement | Configuration qui réduit la surface d'attaque d'un système (protocoles anciens désactivés, droits réduits). |
| Chemin d'attaque | Suite de droits ou de relations qui permet à un compte d'en atteindre un plus privilégié. |
| Kerberoasting | Attaque qui récupère hors ligne le mot de passe d'un compte de service à partir de ses tickets Kerberos. |
| PingCastle, Purple Knight | Outils d'audit de l'AD : score de risque et points de contrôle. |
| BloodHound, Adalanche | Outils de cartographie des chemins d'attaque dans l'AD. |
| Group3r, Snaffler | Outils de détection des stratégies de groupe vulnérables et des secrets laissés sur les partages. |
| ANSSI | Agence nationale de la sécurité des systèmes d'information, qui publie des points de contrôle pour l'AD. |
| RGPD | Règlement général sur la protection des données personnelles. |
| Hameçonnage | Tentative de vol d'identifiants par un faux message ou une fausse page de connexion. |
| CI/CD | Intégration et déploiement continus automatisés. |
| SFD, STG | Spécifications Fonctionnelles Détaillées, Spécifications Techniques Générales. |
| POC, MVP | Prototype de validation, produit minimal viable. |
