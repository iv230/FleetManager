# Décisions et arbitrages

Ce fichier conserve les décisions prises afin que les futures sessions
de développement ne réouvrent pas inutilement les mêmes sujets.

## Décisions confirmées

  ---------------------------------------------------------------------
  Sujet                              Décision
  ---------------------------------- ----------------------------------
  Nom du projet                      Fleet Manager

  Usage                              Application desktop de gestion de
                                     flotte et de routes pour MSFS

  Frontend                           Angular 22

  Style Angular                      Composants standalone,
                                     pseudo-modules sous `app/`,
                                     écrans dans `pages/` et autres
                                     composants dans `components/`

  Services Angular                   Injection privée, signaux de
                                     lecture et méthodes du composant
                                     accessibles depuis la vue

  Bibliothèque UI                    Angular Material exclusivement

  Thèmes                             Thème clair et thème sombre,
                                     cohérents dans toute l'application

  CSS                                Limiter le CSS custom ;
                                     privilégier les composants et le
                                     theming Angular Material

  Internationalisation               Angular i18n avec marqueurs
                                     `i18n`, traductions intégrées au
                                     build/packaging par locale, pas de
                                     traduction runtime

  Backend                            Projet TypeScript séparé du
                                     frontend ; Express/API REST locale
                                     envisagé

  Contrats                           Package TypeScript partagé entre
                                     frontend et backend ; Zod
                                     recommandé

  Persistance                        Fichiers JSON sous `%APPDATA%`

  Base de données                    Aucune

  Aéroport dans le réseau            Dérivé automatiquement de
                                     l'utilisation dans au moins une
                                     route

  Avions                             Une entrée par avion individuel,
                                     avec type et immatriculation

  SimBrief                           Identifiant Saved Airframe associé
                                     à chaque avion et lien de
                                     préparation dans le navigateur

  efbX                               Pas d'intégration V1 ; seulement
                                     conserver une architecture qui ne
                                     bloque pas une évolution future

  Import/export                      Obligatoires en masse pour les
                                     entités gérées, au format JSON
                                     uniquement

  Cible                              Application desktop Windows locale

  Démo Windows x64                   Tauri 2 / WebView2, backend Node
                                     embarqué et installateur NSIS
  ---------------------------------------------------------------------

## Choix du prototype technique

Le prototype utilise pnpm pour relier les deux applications au package
de contrats sans publication externe. Express sert l’API HTTP locale.
Les imports nommés de `zod/mini` fournissent les contrôles à l’exécution
et les types TypeScript inférés en limitant le code embarqué dans Angular.

La page **Consultation** s’ouvre par défaut. **Édition** est une route
distincte. L’onglet **Hello World** reste temporaire. La roue crantée
ouvre les paramètres sans quitter la page active.

`settings.json` conserve le thème (système par défaut, clair ou sombre)
et la langue (automatique par défaut, français ou anglais). La langue
automatique suit les préférences du navigateur, avec repli sur l’anglais.
Un changement de langue effective recharge uniquement l’interface sur
le même onglet, à partir de la version compilée correspondante.

Les tests du backend et des contrats utilisent le module de test de
Node.js. Le frontend utilise le lanceur Angular avec Vitest et jsdom.
Biome analyse le TypeScript et Prettier prend en charge le formatage,
y compris les templates Angular et les feuilles de style SCSS.

## Catalogue

- Les bases et les extrémités des routes sont des codes ICAO. Chaque réseau appartient à
  une compagnie et sélectionne ses types dans un référentiel commun.
- Une route référence sa compagnie via son réseau. Deux secteurs
  inverses peuvent partager un `routePairId`.
- Une suppression qui laisserait une référence orpheline est refusée.
- Chaque [import JSON](CATALOG_API.md) complète une seule collection
  versionnée, après validation du [modèle](DATA_MODEL.md). Le stockage
  conserve une sauvegarde et remplace chaque fichier de façon atomique.

## À trancher

- Validation sur Windows de l’installation, du lancement dans
  WebView2 et de l’arrêt du processus Node compagnon.
- Règles de numérotation des vols par compagnie.
- Stratégie de migration des fichiers JSON si le schéma évolue.
