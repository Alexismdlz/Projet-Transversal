# Cerveau — mémoire partagée du projet

Ce dossier est le **second cerveau commun** à toutes les sessions d'assistant IA qui travaillent sur ce dépôt (la tienne, celles des coéquipiers, sur n'importe quel poste).
Il contient ce que le code ne dit pas : le contexte, les décisions et leurs raisons, les conventions, l'état d'avancement et les questions en suspens.

> **Règle d'or :** si une info compte pour la suite et qu'elle n'est ni dans le code ni dans `docs/`, elle va ici.

## Pour une session qui démarre

1. Lire [`INDEX.md`](INDEX.md), puis les notes utiles à la tâche.
2. Lire impérativement [`conventions/git.md`](conventions/git.md) avant tout commit.
3. Consulter [`etat/avancement.md`](etat/avancement.md) et [`etat/questions.md`](etat/questions.md).
4. Ne jamais redemander une décision déjà tranchée dans `decisions/`. Pour la remettre en cause, en créer une nouvelle qui la *remplace*.

## Pour une session qui se termine

1. Ajouter une entrée dans `journal/AAAA-MM-JJ.md` : qui, quoi, pourquoi, ce qui reste.
2. Mettre à jour `etat/avancement.md`. Si une question a été tranchée, la retirer de `etat/questions.md` et créer la décision correspondante.
3. Toute nouvelle décision structurante va dans `decisions/NNNN-titre.md` (voir [`modeles/decision.md`](modeles/decision.md)).
4. Mettre à jour `INDEX.md` si une note a été ajoutée ou supprimée.
5. Commiter le cerveau **avec** le code concerné, dans le même commit.

## Règles d'écriture

- **Français**, phrases courtes, faits vérifiables.
- **Dates absolues** (`2026-12-09`), jamais « hier » ou « la semaine prochaine ».
- **Une idée par note.** On met à jour une note existante plutôt que d'en créer une qui la duplique.
- **Liens relatifs** entre notes : `[texte](../decisions/0001-....md)`.
- **Aucun secret** : ni token, ni mot de passe réel, ni contenu de `.env`.
- **Pas de copie du code ni de `docs/`** : on y renvoie par un lien.
- Si une note devient fausse, on la **corrige ou on la supprime**. Une note fausse est pire que pas de note.
- Signer les entrées du journal avec le prénom de la personne qui a piloté la session.

## Arborescence

| Dossier | Contenu | Rythme |
|---|---|---|
| `contexte/` | Le projet, le métier, le glossaire | stable |
| `decisions/` | Décisions d'architecture numérotées (ADR) | ajout seulement |
| `conventions/` | Règles de travail : git, code, Docker | stable |
| `etat/` | Avancement, questions ouvertes | à chaque session |
| `journal/` | Une page par jour de travail | à chaque session |
| `modeles/` | Gabarits de notes | stable |
