# Contribuer à Fleet Manager

Ce document décrit les conventions de développement du projet, y compris
pour le travail délégué à un agent IA.

## 1. Avant de commencer

-   Lire `AGENTS.md` et les documents pertinents.
-   Vérifier l'état du dépôt et les changements déjà présents.
-   Comprendre le comportement existant avant de le modifier.
-   Identifier les critères d'acceptation.
-   Si une règle métier n'est pas documentée, la signaler plutôt que
    l'inventer.

## 2. Organisation du code

-   Frontend et backend sont deux applications distinctes.
-   Les contrats communs résident dans `packages/contracts`.
-   Le frontend ne manipule pas le système de fichiers.
-   Le backend encapsule les règles métier et la persistance.
-   Le domaine ne doit pas dépendre du framework HTTP ou du framework
    UI.
-   Chaque pseudo-module Angular est directement sous
    `apps/frontend/src/app/<fonctionnalité>/`. Ne pas ajouter de niveau
    `features/`. Ranger les écrans dans `pages/<nom>/`, les composants
    secondaires dans `components/<nom>/` et les services dans `services/`.
    Les fichiers du composant standalone et ses tests restent ensemble.
-   Angular Material est l'unique bibliothèque de composants UI.
-   Créer les dossiers et abstractions au moment où ils deviennent
    utiles, pas par anticipation.

## 3. Interface Angular

-   Réserver le composant racine à la mise en page et à l’assemblage
    des composants. Isoler la barre d’outils et chaque écran.
-   Confier tous les appels HTTP et la validation des réponses à des
    services Angular injectables, même pour les démonstrations.
-   Dans un template multiligne, terminer la balise ouvrante avant le
    retour à la ligne, indenter le contenu et placer la balise fermante
    sur sa propre ligne. Exécuter `pnpm format` avant la revue.
-   Utiliser Angular Material pour les composants d'interface.
-   Maintenir une cohérence visuelle globale.
-   Utiliser le theming Material et ses tokens pour les couleurs et les
    états.
-   Maintenir les thèmes clair et sombre.
-   Limiter le CSS custom et éviter les surcharges profondes des
    composants Material.
-   Marquer les textes visibles avec Angular i18n (`i18n` et attributs
    associés). Utiliser des identifiants au format `groupe.message`,
    par exemple `@@icao.title` et `@@icao.readError`. Les catalogues
    restent plats avec les mêmes clés dans chaque langue.
-   Les traductions sont compilées et packagées par locale ; ne pas
    ajouter de traduction dynamique runtime.
-   Tester les changements visuels dans les deux thèmes.

Séparer par une ligne vide les étapes logiques des méthodes, y compris
dans les boucles. Regrouper les déclarations, isoler les gardes et
distinguer la préparation des valeurs de leur utilisation.

### Requêtes HTTP et RxJS

Chaque méthode d’accès à l’API renvoie un `Observable<T>` qui émet la
réponse validée. Le service peut utiliser `pipe()` pour valider la réponse,
enchaîner des requêtes ou mettre à jour ses signaux. Le composant
s’abonne et lie la durée de vie du flux à la sienne avec
`takeUntilDestroyed`. Il peut lui aussi utiliser `pipe()`. Placer la
gestion de la destruction après les opérateurs qui ouvrent d’autres flux.

Ne pas appeler `subscribe()` dans un service HTTP. Ne pas utiliser
`Promise`, `async/await`, `firstValueFrom` ou `lastValueFrom` pour
ces échanges. Au démarrage, retourner directement le flux à
`provideAppInitializer`. Angular s’y abonne et attend sa fin.

### Formulaires réactifs

Regrouper les champs dans un élément `<form [formGroup]="form">`.
Pour une sauvegarde automatique, écouter `valueChanges` sur le groupe
et vérifier sa validité. Utiliser `{ emitEvent: false }` lors d’une
restauration pour éviter une nouvelle écriture.

Injecter `FormBuilder` dans un champ privé `fb`. Dans `fb.group()`,
déclarer chaque contrôle explicitement avec `this.fb.control()`.
Utiliser `nonNullable` lorsque les champs ne peuvent pas valoir `null`.

```ts
private readonly fb = inject(FormBuilder).nonNullable;

protected readonly form = this.fb.group({
  icaoCode: this.fb.control('', [Validators.required, Validators.pattern(icaoInputPattern)]),
});
```

Tout bouton qui valide un formulaire reste désactivé tant que ce
formulaire n’est pas valide, y compris pendant une validation asynchrone.
En Angular, tester `form.valid` pour exiger l’état `VALID`. Conserver
les autres conditions de désactivation, par exemple une requête en cours.
Réutiliser la même condition dans le gestionnaire de soumission pour
couvrir aussi la touche Entrée et les soumissions programmatiques.

Pour une validation explicite, traiter `ngSubmit` dans le composant.
Séparer par une ligne vide les gardes, la validation et la transmission
au service. Un exemple de saisie
peut apparaître dans le champ vide au focus avec un `placeholder` traduit.
Conserver un libellé et des messages de validation explicites.

### Accès aux services depuis une vue

Injecter chaque service dans un champ `private readonly`. Le template
et les liaisons `host` utilisent seulement les signaux et les méthodes
du composant. Exposer les signaux de lecture avec `protected readonly`.
Conserver les signaux modifiables dans le service et utiliser
`asReadonly()` pour en partager la lecture.

Exemple de composant qui relaie un signal de liste et une action de
rafraîchissement, à titre illustratif.

```ts
export class AirframeList {
  private readonly destroyRef = inject(DestroyRef);
  private readonly airframeService = inject(AirframeService);

  protected readonly airframes = this.airframeService.airframes;

  protected reload(): void {
    this.airframeService.reload().pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
  }
}
```

```html
@for (airframe of airframes(); track airframe.id) {
  <p>{{ airframe.registration }}</p>
}
<button matButton (click)="reload()" i18n="@@airframes.refresh">Refresh</button>
```

Relayer le signal lui-même pour conserver les mises à jour. Affecter
`this.airframeService.airframes()` au champ ne conserverait que la valeur
au moment de l’initialisation. Ne jamais référencer un service, une
ressource HTTP ou appeler `.set()` ou `.update()` dans le template.

## 4. Langue du projet

-   Tout le code source est en anglais.
-   Noms de variables, fonctions, classes, interfaces, types,
    propriétés, constantes, fichiers source et tests : anglais.
-   Commentaires, docstrings et messages techniques générés par le code
    : anglais.
-   Messages de commit, noms de branches et descriptions de pull
    requests : anglais.
-   Interactions techniques avec les outils de développement et les
    agents : anglais.
-   Textes source de l'interface : anglais ; les autres langues sont
    gérées par Angular i18n.
-   Documentation Markdown (`.md`) : français. Les exemples de code
    qu'elle contient restent en anglais.

## 5. TypeScript

-   Séparer deux membres de classe par une ligne vide dès que l’un
    d’eux occupe plusieurs lignes. Regrouper les déclarations courtes
    consécutives. La commande `pnpm lint` vérifie la séparation autour
    des membres multilignes avec le compilateur TypeScript.
-   Éviter `any`. Si une exception est indispensable, la justifier et la
    circonscrire.
-   Préférer `unknown` aux données non typées, puis valider.
-   Utiliser des types explicites aux frontières des modules et des API.
-   Ne pas dupliquer les contrats frontend/backend.
-   Éviter les conversions implicites de chaînes métier en nombres,
    notamment pour les numéros de vol et codes.

## 6. API et erreurs

-   Valider toutes les entrées côté backend.
-   Utiliser des réponses d'erreur cohérentes et documentées.
-   Utiliser les codes HTTP de manière idiomatique.
-   Ne pas exposer les chemins internes ou les détails sensibles du
    système dans les erreurs envoyées à l'UI.
-   Ne pas fournir d'endpoint d'accès arbitraire au système de fichiers.

## 7. Persistance et import/export

-   Toute écriture passe par le service de persistance backend.
-   Valider avant d'écrire.
-   Préserver les données existantes en cas d'erreur.
-   Utiliser une écriture atomique et une sauvegarde adaptée.
-   Ne pas ajouter de base de données.
-   Les fonctionnalités d'import/export sont au format JSON uniquement.
-   Valider l'intégralité d'un fichier importé avant d'appliquer les
    changements.
-   Le comportement fusion/remplacement doit être explicite.
-   En cas d'échec, ne pas appliquer de modification partielle.
-   Produire des exports documentés, lisibles et réimportables.

## 8. Dépendances

Avant d'ajouter une dépendance : 1. Vérifier si la plateforme ou le
projet couvre déjà le besoin. 2. Évaluer maintenance, taille, licence et
compatibilité. 3. Expliquer pourquoi elle est nécessaire. 4. Éviter les
bibliothèques redondantes, en particulier une deuxième bibliothèque UI
ou i18n.

## 9. Commits et changements

-   Préférer des changements petits, cohérents et faciles à relire.
-   Éviter les refactorisations opportunistes.
-   Un changement fonctionnel doit inclure ses tests pertinents.
-   Mettre à jour la documentation quand une décision, un contrat ou une
    règle métier évolue.
-   Ne jamais modifier les données utilisateur réelles pour tester une
    fonctionnalité.

## 10. Revue

Une livraison doit préciser : - ce qui a changé ; - pourquoi ; - les
fichiers ou modules concernés ; - les tests, lint et builds exécutés ; -
les limites connues ; - les décisions qui nécessitent un arbitrage.
