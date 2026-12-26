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
                                     organisation par fonctionnalités
                                     (« pseudo-modules »)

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

## Choix de conception recommandés, non encore définitivement validés

-   Monorepo pnpm workspaces avec `apps/frontend`, `apps/backend`,
    `packages/contracts`.
-   Express pour l'API locale.
-   Schémas Zod comme source des types et validations.
-   Sauvegardes automatiques, écriture atomique et documents JSON
    versionnés.
-   Paire aller/retour persistée par un identifiant partagé ou une
    entité dédiée.
-   Formats d'import/export versionnés ; comportement de fusion ou
    remplacement explicite pour chaque import.

## À trancher

-   Express et stratégie exacte de port local.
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
