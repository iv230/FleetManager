# Spécification produit --- Fleet Manager

## 1. Vision

Fleet Manager est une application desktop de gestion de flotte et de
catalogue de routes pour l'écosystème Microsoft Flight Simulator.

L'application est conçue comme un produit autonome : elle ne dépend
d'aucun classeur ou fichier de travail propre à un utilisateur. Les
données appartiennent à l'utilisateur et doivent rester portables et
exploitables en dehors de l'application grâce à l'import/export JSON.

## 2. Périmètre V1

La V1 comprend : - consulter, créer, modifier et supprimer les aéroports
; - consulter, créer, modifier et supprimer les compagnies ; -
consulter, créer, modifier et supprimer les avions individuels ; -
consulter, créer, modifier et supprimer les routes ; - proposer la
création de la route retour lors de la création d'une route ; -
appliquer les règles métier configurées ou définies pour le catalogue
; - importer et exporter en masse les données de chaque entité gérée, au
format JSON.

Les écrans exacts et leur organisation seront définis à partir des
besoins d'usage. La présence d'une entité dans le modèle de données
n'impose pas nécessairement un écran autonome dès la première itération.

## 3. Concepts métier

### Aéroports

-   Identifiés par un code ICAO.
-   Peuvent être utilisés comme origine ou destination de routes.
-   Peuvent être la base d'une ou plusieurs compagnies.
-   Un aéroport appartient automatiquement au réseau dès qu'au moins une
    route l'utilise.
-   L'appartenance au réseau est dérivée des routes et n'est pas un
    attribut indépendant à maintenir manuellement.

### Compagnies

Une compagnie possède un code ICAO, un nom et une liste de bases
qui peut rester vide pendant la configuration. Elle organise ses routes
en réseaux nommés librement. Chaque réseau référence les types d’avions
autorisés dans le catalogue commun.

Les règles doivent être définies par le modèle métier de l'application
et rester adaptées aux besoins de l'utilisateur. Ne pas imposer
arbitrairement des valeurs ou conventions propres à un catalogue
particulier.

### Avions

Chaque avion est une entrée individuelle, et non une simple quantité par
type.

Champs minimums envisagés : - compagnie propriétaire/opératrice ; - type
d'avion ; - immatriculation ; - identifiant de Saved Airframe SimBrief
facultatif.

Le type et l'immatriculation sont des informations distinctes. Plusieurs
avions peuvent partager le même type.

### Routes / secteurs

Chaque secteur référence un réseau, un aéroport de départ, un aéroport
d’arrivée et un numéro de vol. Le réseau détermine la compagnie et les
types d’avions admissibles. Une route peut restreindre cette liste.

Une route aller et une route retour sont deux secteurs distincts.
L'interface doit proposer de créer le retour en même temps que l'aller.
Les numéros peuvent être consécutifs lorsque les règles de la compagnie
le permettent.

Les deux secteurs peuvent partager un `routePairId` facultatif.

## 4. Import et export JSON

Chaque page qui gère le CRUD d'une entité doit proposer un import et un
export en masse au format JSON.

Objectifs : - permettre à l'utilisateur de sauvegarder et restaurer ses
données ; - faciliter le transfert de données entre installations ; -
permettre l'édition ou le traitement des données avec des outils
externes ; - éviter d'enfermer les données dans l'application.

Exigences : - JSON UTF-8, lisible et documenté ; - format versionné pour
permettre son évolution ; - validation complète avant application d'un
import ; - rapport d'erreurs compréhensible ; - aucune modification
partielle si le document est invalide ; - sauvegarde préalable des
données concernées ; - comportement de fusion ou de remplacement
clairement indiqué avant confirmation.

L'import/export Excel et CSV n'est pas prévu.

## 5. Interface et expérience utilisateur

### Bibliothèque UI

Angular Material est l'unique bibliothèque de composants d'interface.

-   Utiliser ses composants pour les formulaires, tableaux, menus,
    dialogues, navigation et contrôles.
-   Maintenir un thème global cohérent.
-   Limiter le CSS custom aux besoins spécifiques que Material ne couvre
    pas.
-   Éviter de surcharger les styles internes des composants Material.

### Thèmes

L'application prend en charge un thème clair et un thème sombre. Les
deux doivent être complets et cohérents. La préférence de thème peut
être modifiée à l'exécution et persistée dans les paramètres de
l'application.

### Internationalisation

L'application utilise Angular i18n avec les marqueurs `i18n` dans les
templates. Les traductions sont extraites puis intégrées au build et au
packaging, avec une version produite par locale. Le changement de langue
dynamique à l'exécution n'est pas prévu.

## 6. Intégration SimBrief (future)

L'utilisateur pourra associer un Saved Airframe SimBrief à chaque avion
individuel via son identifiant.

Depuis une route, l'application pourra ouvrir SimBrief avec les
informations de vol préremplies, dans la mesure permise par les
paramètres officiellement documentés par SimBrief.

Cette intégration n'est pas un prérequis au CRUD et à l'import/export
JSON initiaux.

## 7. Non-objectifs

-   Importer ou exporter des classeurs Excel.
-   Import/export CSV.
-   Gérer plusieurs utilisateurs.
-   Synchroniser les données en ligne.
-   Gérer une compagnie aérienne réelle ou des opérations aériennes
    certifiées.
-   Lire en direct les données de MSFS ou de Volanta.
-   Intégrer efbX en V1.
-   Changer dynamiquement de langue à l'exécution.
