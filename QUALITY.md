# Exigences de qualité et stratégie de tests

## Objectifs

Fleet Manager manipule un catalogue personnel que l'utilisateur doit
pouvoir comprendre, sauvegarder et exploiter en dehors de l'application.
La priorité est la fiabilité des données, la simplicité et la
prévisibilité, plutôt que la sophistication architecturale.

## 1. Tests du domaine

Tester les règles métier indépendamment de l'API et de l'interface : -
validation des codes ICAO ; - codes de quatre lettres pour les bases et les secteurs ; -
cohérence compagnie / route ; - unicité des numéros de vol selon les
règles définies ; - plages de numérotation si elles sont configurées ; -
compatibilité des types d'avions/flottes ; - création d'une paire
aller/retour ; - calcul de l'appartenance au réseau à partir des routes
; - gestion des suppressions et références associées.

## 2. Contrats et validation

-   Tester les schémas Zod avec des exemples valides et invalides.
-   Vérifier que les données reçues par l'API sont validées côté
    backend.
-   Tester les réponses d'erreur et les cas de données absentes ou mal
    formées.
-   Éviter de faire confiance à la seule validation Angular.

## 3. Persistance JSON

Tester au minimum : - création initiale des fichiers ; - lecture d'un
document valide ; - détection d'un JSON malformé ; - détection d'un
document incompatible avec le schéma ; - écriture atomique ; -
sauvegarde avant remplacement ; - comportement en cas d'échec d'écriture
; - sérialisation des écritures concurrentes ; - absence d'écrasement
silencieux des données invalides.

Les tests doivent utiliser un répertoire temporaire, jamais le vrai
`%APPDATA%` de l'utilisateur.

## 4. Import/export JSON

Tester : - export d'une collection vide et d'une collection remplie ; -
export réimportable sans perte de données ; - validation de la version
et du type d'entité ; - rejet d'un JSON malformé ou d'une structure
inconnue ; - détection des références manquantes et doublons ; -
comportement explicite de fusion et de remplacement ; - sauvegarde avant
import destructif ; - absence de modification partielle en cas d'erreur
; - limites de taille et erreurs de fichier.

## 5. API

-   Tests des cas nominaux et des erreurs.
-   Validation des identifiants et paramètres.
-   Vérification qu'aucun endpoint ne permet un accès arbitraire aux
    fichiers.
-   Vérification que le serveur écoute uniquement sur l'interface locale
    prévue.
-   Tests des endpoints d'import/export et de leurs erreurs.

## 6. Frontend

-   Tests unitaires des composants et services qui contiennent une
    logique significative.
-   Tests des formulaires : champs obligatoires, erreurs métier, états
    de chargement et d'échec.
-   Tests des parcours CRUD et import/export principaux.
-   Vérifier que le bouton de validation reste désactivé tant que le
    formulaire n’est pas valide et se désactive de nouveau après une
    correction qui rend le formulaire invalide. Vérifier qu’aucune
    soumission invalide ne déclenche de requête.
-   Vérifier l'accessibilité clavier et les libellés des contrôles.
-   Vérifier les composants dans les thèmes clair et sombre.
-   En revue, vérifier que les pseudo-modules sont directement sous
    `app/` et que les écrans et composants sont regroupés respectivement
    sous `pages/` et `components/`.
-   Vérifier que les méthodes HTTP du frontend renvoient des
    `Observable` RxJS de la réponse validée. Aucune requête ne doit
    partir avant l’abonnement du composant ou de l’initialiseur Angular.
    Vérifier la libération des abonnements à la destruction du composant
    et l’absence de conversion en `Promise`.
-   Vérifier que les services injectés sont privés et que les templates
    et liaisons `host` ne les référencent jamais. Tester le résultat
    d’une action depuis la vue et la mise à jour des données affichées
    après un changement du signal.
-   Vérifier que les textes destinés à l'utilisateur sont couverts par
    Angular i18n.
-   Vérifier la compilation des locales prises en charge.
-   En développement, démarrer le serveur anglais puis le français
    avant d’ouvrir une page. Tester aussi le démarrage simultané avec
    `pnpm dev`. Vérifier dans Firefox le chargement de `/en` et `/fr`
    sur le port 4200, le rechargement et le changement de langue depuis
    les paramètres. Aucun module ne doit échouer au chargement.
-   Éviter les tests fragiles liés à l'implémentation interne d'un
    composant.

## 7. Tests de bout en bout

Prévoir des scénarios E2E lorsque le socle desktop sera opérationnel

:   1.  Démarrer l'application avec un répertoire de données vierge. 2.
        Créer ou modifier une compagnie et ses données liées. 3. Créer
        une route et proposer le retour. 4. Vérifier les validations
        métier. 5. Exporter une collection, puis la réimporter dans un
        environnement de test. 6. Vérifier les comportements de fusion
        et de remplacement. 7. Redémarrer et vérifier la persistance. 8.
        Modifier volontairement un JSON de données en erreur et vérifier
        que l'application signale le problème sans le détruire.

## 8. Contrôles de livraison

Selon les scripts disponibles : - format ; - lint ; - tests unitaires
; - tests d'intégration ; - build frontend pour chaque locale ; - build
backend ; - tests E2E si configurés.

Les commandes réellement exécutées et leurs résultats doivent être
rapportés. Ne jamais annoncer une réussite sur la base d'une simple
inspection du code.

## 9. Langue et conventions

-   Vérifier que les identifiants, commentaires, docstrings et tests
    sont en anglais.
-   Vérifier que les messages de commit et noms de branches suivent la
    convention anglaise.
-   Vérifier que les textes source de l'interface sont en anglais et
    correctement marqués pour Angular i18n.
-   Vérifier que les documents Markdown restent en français.

## 10. Critères de qualité

-   Pas de perte silencieuse de données.
-   Pas de règles métier cachées dans les composants UI.
-   Pas de duplication des contrats frontend/backend.
-   Pas de dépendance base de données.
-   Import/export JSON fiable et documenté.
-   Pas d'import/export Excel ou CSV.
-   Pas de logique SimBrief dans le cœur des entités métier.
-   Pas d'intégration efbX prématurée.
-   Angular Material comme unique bibliothèque UI.
-   Thèmes clair et sombre cohérents.
-   CSS custom limité.
-   Traductions gérées par Angular i18n au build/packaging, pas au
    runtime.
-   Code et JSON compréhensibles par un développeur TypeScript.
