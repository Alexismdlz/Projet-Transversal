# Conventions Git ⚠️ à lire avant tout commit

## Règles impératives

1. **Aucune mention d'assistant IA dans le dépôt.** Pas de ligne `Co-Authored-By`, pas de « Generated with … », ni dans les commits ni dans les PR ni dans les fichiers.
   Le propriétaire du dépôt l'a exigé le 2026-12-09, et l'historique a dû être réécrit pour en retirer une.
2. **Identité des commits** = la personne qui pilote la session (pour Alexis : `Alexismdlz` / `Alexismdlz@users.noreply.github.com`). Jamais d'adresse personnelle.
3. **Jamais de `.env`** dans git : il contient le token Mapbox. Seul `.env.example` est versionné, avec des valeurs factices.
4. **Aucun secret** dans le code, les docs ou le cerveau.
5. **Pas de `push --force`** sans accord explicite du propriétaire.

## Pratique

- On travaille **uniquement dans le dépôt** : https://github.com/Alexismdlz/Projet-Transversal
- Branche `main`. Pour un gros chantier, utiliser une branche `<prenom>/<sujet>` puis une PR.
- Messages de commit **en français** : une ligne de titre (≤ 72 caractères), puis le détail sous forme de puces.
- Avant chaque commit, vérifier :
  - `git ls-files .env` → doit être vide ;
  - `git grep -n "pk\.eyJ"` → doit être vide (token Mapbox).
- Le cerveau se commite **avec** le code concerné, dans le même commit.
- Fins de ligne : `.gitattributes` force LF pour `*.sh`, `*.conf`, `*.template` et `Dockerfile`, sinon les conteneurs Linux cassent.
