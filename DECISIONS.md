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
                                     à chaque avion, intégration
                                     ultérieure

  efbX                               Pas d'intégration V1 ; seulement
                                     conserver une architecture qui ne
                                     bloque pas une évolution future

  Import/export                      Obligatoires en masse pour les
                                     entités gérées, au format JSON
                                     uniquement

  Cible                              Application desktop Windows locale

  Packaging envisagé                 Tauri 2 / WebView2, backend Node
                                     compagnon à valider
  ---------------------------------------------------------------------

## Choix du prototype technique

Le prototype utilise pnpm pour relier les deux applications au package
de contrats sans publication externe. Express sert l’API HTTP locale.
Les imports nommés de `zod/mini` fournissent les contrôles à l’exécution
et les types TypeScript inférés en limitant le code embarqué dans Angular.

Pour la démonstration, l’interface démarre dans le thème du système.
Le changement de thème reste en mémoire jusqu’au rechargement. Angular
compile une version en anglais et une en français. Ces réglages ne
figent ni les langues du produit ni les préférences utilisateur.

Les tests du backend et des contrats utilisent le module de test de
Node.js. Le frontend utilise le lanceur Angular avec Vitest et jsdom.
Biome analyse le TypeScript et Prettier prend en charge le formatage,
y compris les templates Angular et les feuilles de style SCSS.

## Choix de conception recommandés, non encore définitivement validés

-   Sauvegardes automatiques, écriture atomique et documents JSON
    versionnés.
-   Paire aller/retour persistée par un identifiant partagé ou une
    entité dédiée.
-   Formats d'import/export versionnés ; comportement de fusion ou
    remplacement explicite pour chaque import.

## À trancher

-   Stratégie de port local et lancement de l’API dans la version distribuée.
-   Packaging et lancement du backend Node depuis Tauri.
-   Schéma final des données.
-   Entité `RoutePair` dédiée ou simple `routePairId`.
-   Modèle précis des types/flottes cibles.
-   Comportement des suppressions et références orphelines.
-   Stratégie de migration des fichiers JSON si le schéma évolue.
-   Contrat JSON d'import/export et comportement de fusion/remplacement.
-   Langues prises en charge et locale par défaut.
-   Persistance de la préférence de thème clair/sombre et comportement
    initial (système ou choix utilisateur).
