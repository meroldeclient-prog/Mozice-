# Document d'exigences

## 1. Aperçu de l'application

### Nom de l'application
Mozice

### Description de l'application
Mozice est une plateforme web SaaS multiservices facilitant la découverte et la mise en relation directe entre clients et professionnels au Congo dans quatre secteurs d'activité : hôtels, appartements en location, restaurants et location de véhicules. La plateforme propose une vitrine publique avec recherche multicritère, consultation d'itinéraires intégrés, système d'avis ouvert sans obligation de compte, flux vidéo interactif, espace professionnel pour la gestion des fiches et abonnements, ainsi qu'un espace super administrateur étendu pour la gouvernance globale de la plateforme.

## 2. Utilisateurs et scénarios d'utilisation

### Utilisateurs cibles
- **Visiteurs / Clients** : Utilisateurs consultant les offres, calculant des itinéraires sur place, contactant directement les établissements via WhatsApp ou téléphone, et publiant des avis sans création préalable de compte.
- **Professionnels / Annonceurs** : Gestionnaires d'établissements publiant leurs annonces, suivant leurs performances et gérant leurs souscriptions d'abonnement ou périodes d'essai.
- **Super Administrateur** : Administrateurs assurant la modération des annonces et des avis, la gestion globale des utilisateurs et des établissements, le paramétrage des modes gratuit/payant, la personnalisation des durées d'essai et la configuration générale du site.

### Scénarios d'utilisation principaux
- Un visiteur accède à une fiche d'établissement, consulte ses informations, clique sur l'unique bouton « Itinéraire » pour tracer directement le trajet depuis sa position sur la carte intégrée, contacte le professionnel via le bouton WhatsApp officiel, et dépose un avis rapide (nom, note, commentaire) sans se connecter.
- Un visiteur consulte le fil vidéo vertical, interagit avec les contenus (mentions « j'aime », commentaires, partage) et accède directement à l'annonce associée.
- Un professionnel crée son compte via une interface d'inscription épurée, bénéficie de la période d'essai gratuit paramétrée par la plateforme, publie ses annonces et consulte la date exacte d'expiration de son essai dans son tableau de bord.
- Le super administrateur configure la durée de l'essai gratuit en jours, active ou désactive le mode payant global, modère les nouveaux avis clients et pilote les statistiques d'activité.

## 3. Structure des pages et description des fonctionnalités

### Structure de l'arborescence

```
Mozice
├── Espace Public
│   ├── Page d'accueil (Menu épuré)
│   ├── Pages de catégories (Hôtels / Appartements / Restaurants / Voitures)
│   ├── Page À proximité
│   ├── Page Favoris
│   ├── Page Détail d'une annonce (avec carte d'itinéraire direct et formulaire d'avis ouvert)
│   ├── Page Vidéos (Fil vertical interactif)
│   └── Pages légales
├── Authentification
│   ├── Page de connexion (Design épuré et messages d'état)
│   ├── Page d'inscription professionnelle (Formulaire structuré)
│   └── Page Mot de passe oublié
├── Espace Professionnel
│   ├── Vue d'ensemble (KPI et date d'expiration de l'essai/abonnement)
│   ├── Profil de l'établissement
│   ├── Gestion des annonces
│   ├── Galerie photos
│   ├── Messagerie
│   ├── Avis clients
│   ├── Statistiques
│   ├── Abonnements et Paiements
│   ├── Notifications
│   └── Paramètres et Sécurité
└── Espace Super Administrateur
    ├── Tableau de bord et Statistiques du site
    ├── Gestion des utilisateurs et comptes
    ├── Gestion des établissements et annonces
    ├── Modération des avis clients
    ├── Gestion des abonnements, paiements et essai gratuit
    ├── Référentiel Villes et Quartiers
    ├── Gestion des notifications
    └── Paramètres généraux et Sécurité
```

### Description des fonctionnalités par page

#### 3.1 Espace Public

##### 3.1.1 Page d'accueil
- **En-tête et navigation** : Menu supérieur réorganisé et épuré (sans bouton de fil vidéo dans la barre de navigation haute), regroupant les accès essentiels aux catégories, à la recherche, à l'espace professionnel et à la connexion.
- **Bannière principale et moteur de recherche** : Sélection par onglets (Hôtels, Appartements, Restaurants, Voitures) avec filtres par Destination (ville), Quartier dynamique, mot-clé et géolocalisation.
- **Catégories et sélections** : Blocs sectoriels avec compteurs d'annonces, carrousels d'annonces sponsorisées, récentes et vérifiées.
- **Section Vidéos intégrée** : Bloc de présentation des vidéos courtes permettant d'accéder au lecteur plein écran.
- **Bandeau d'appel professionnel** : Présentation des avantages et de l'offre d'essai gratuit.

##### 3.1.2 Pages de catégories
- Filtrage multicritère (ville, quartier, tranche de prix, note moyenne, équipements).
- Tri par pertinence, prix et avis.
- Optimisation SEO : Balises de titre et de description dynamiques basées sur la catégorie et la zone géographique sélectionnées.

##### 3.1.3 Page Détail d'annonce
- **Informations générales et SEO** : Titre dynamique, méta-description personnalisée pour l'indexation, galerie d'images, descriptif complet, tarifs et équipements.
- **Bouton de contact WhatsApp officiel** : Bouton d'action directe affichant le logo officiel WhatsApp aux couleurs et proportions conformes, ouvrant la discussion avec le numéro préconfiguré de l'établissement.
- **Module cartographique et itinéraire direct** : Présence d'un seul et unique bouton « Itinéraire » sur la page. Au clic, la carte interactive intégrée calcule et affiche immédiatement le tracé de l'itinéraire entre la position actuelle du client (après accord de géolocalisation) et l'établissement, directement au sein de la page sans redirection externe.
- **Système d'avis sans compte** : Formulaire de dépôt d'avis accessible à tout visiteur sans obligation de connexion. Saisie simplifiée comprenant le nom ou pseudonyme du visiteur, une note sur 5 étoiles et un commentaire textuel. Soumission avec validation et affichage selon la règle de modération active.
- **Spécificités métiers** : Horaires et menus pour les restaurants ; caractéristiques techniques et options avec/sans chauffeur pour les véhicules.

##### 3.1.4 Page Vidéos
- Lecteur vidéo vertical immersif à défilement fluide (scroll-snap).
- Boutons d'interaction : ajout de mention « j'aime », affichage et ajout de commentaires, partage du lien de la vidéo, et accès direct à la fiche de l'établissement concerné.

#### 3.2 Authentification

##### 3.2.1 Page de connexion
- Interface de connexion professionnelle avec saisie de l'identifiant (e-mail ou nom d'utilisateur) et du mot de passe.
- Validation des champs en temps réel, messages d'erreur explicites et gestion des états de chargement.
- Prise en charge du compte Super Administrateur initial (e-mail : immocongo@idriss.com).

##### 3.2.2 Page d'inscription professionnelle
- Formulaire structuré en sections claires : identité (nom, prénom, nom d'utilisateur), coordonnées (ville, téléphone, e-mail), sécurité (mot de passe, question/réponse secrète et phrase de sécurité), et secteur d'activité principal.
- Affichage clair des conditions d'essai gratuit lors de la soumission.

##### 3.2.3 Page Mot de passe oublié
- Récupération par saisie d'e-mail ou téléphone avec validation par code OTP.

#### 3.3 Espace Professionnel

##### 3.3.1 Tableau de bord
- Indicateurs de performance : vues des fiches, clics sur WhatsApp et téléphone, volume de messages et avis reçus.
- **Suivi de l'abonnement et de l'essai** : Affichage bien visible du statut de l'abonnement et de la date d'expiration exacte de la période d'essai gratuit en cours.

##### 3.3.2 Gestion des annonces et Profil
- Création, mise à jour et suppression des fiches d'établissements avec gestion des statuts (Brouillon, En attente, Publiée, Rejetée, Suspendue, Expirée).
- Gestion de la galerie photos, des tarifs modulables et des options sectorielles.

##### 3.3.3 Messagerie et Avis clients
- Réception des demandes de contact et consultation des avis déposés par les visiteurs, avec possibilité de réponse professionnelle.

#### 3.4 Espace Super Administrateur

##### 3.4.1 Tableau de bord et Statistiques du site
- Vue d'ensemble de la fréquentation globale, total des annonces par secteur, volume d'utilisateurs actifs et indicateurs financiers.

##### 3.4.2 Gestion des utilisateurs et des comptes
- Annuaire de tous les utilisateurs (clients et professionnels) avec options de consultation détaillée, activation, désactivation, suspension ou suppression de compte.

##### 3.4.3 Gestion des établissements et modération des annonces
- Contrôle exhaustif des fiches d'hôtels, appartements, restaurants et véhicules.
- File de modération permettant l'approbation, le rejet avec motif ou l'attribution du badge « Vérifié ».

##### 3.4.4 Gestion des avis clients
- Interface dédiée à la revue, modération, validation ou suppression des avis déposés par les visiteurs non connectés et connectés.

##### 3.4.5 Gestion des abonnements, paiements et essai gratuit
- **Bascule de mode de plateforme** : Commutateur global permettant d'activer ou désactiver le mode gratuit ou le mode payant pour l'ensemble du site.
- **Configuration de la période d'essai** : Champ numérique permettant à l'administrateur de définir librement la durée de l'essai gratuit en nombre de jours. La valeur modifiée s'applique automatiquement à toute nouvelle inscription professionnelle.
- **Gestion des comptes expirés** : Vue filtrée des professionnels dont l'essai ou l'abonnement est arrivé à échéance, avec actions de relance ou suspension.
- Suivi des formules tarifaires et historique des transactions de paiement.

##### 3.4.6 Référentiel, Notifications et Paramètres généraux
- Gestion CRUD des villes et quartiers.
- Paramétrage des modèles de notifications automatiques.
- Paramètres généraux de la plateforme (coordonnées de contact institutionnelles, métadonnées globales du site, paramètres de sécurité).

## 4. Règles métier et logique centrale

1. **Dépôt d'avis sans authentification** : Tout visiteur peut soumettre un avis sur une annonce en renseignant uniquement son nom, sa note (de 1 à 5) et son texte. L'avis est enregistré avec la date de soumission et soumis à la politique de modération administrative définie.
2. **Unicité et comportement de l'itinéraire cartographique** : La page de détail d'une annonce ne contient qu'un seul bouton « Itinéraire ». Son activation déclenche le calcul du trajet directement sur la carte embarquée sans ouvrir de nouvel onglet ni d'application tierce.
3. **Gestion dynamique de l'essai gratuit** : La durée par défaut de l'essai gratuit (en jours) est administrable depuis l'espace Super Administrateur. À la création d'un compte professionnel, la date d'expiration est calculée automatiquement selon : Date courante + Durée configurée. Cette date reste consultable par le professionnel.
4. **Commutation Mode Gratuit / Mode Payant** : Lorsque le mode gratuit global est activé par le Super Administrateur, toutes les annonces publiées restent actives sans exiger de souscription payante à la fin de l'essai. Lorsque le mode payant est activé, l'expiration de l'essai entraîne le passage des annonces en statut « Suspendue » jusqu'au règlement de l'abonnement.
5. **Génération des métadonnées SEO** : Chaque fiche d'établissement génère dynamiquement une balise titre et une balise de description structurée au format : « [Nom de l'établissement] - [Catégorie] à [Quartier], [Ville] | Mozice » pour optimiser le référencement naturel.
6. **Hiérarchie géographique** : La sélection d'un quartier demeure strictement dépendante de la ville choisie en amont dans tous les formulaires et filtres.
7. **Interactions sur le fil vidéo** : Les compteurs de « j'aime », de partages et la liste des commentaires sur les vidéos sont mis à jour et persistés dans le système.

## 5. Exceptions et cas limites

| Situation d'exception | Condition déclenchante | Comportement attendu du système |
|---|---|---|
| Refus de géolocalisation pour l'itinéraire | L'utilisateur refuse l'accès à sa position lors du clic sur « Itinéraire » | La carte affiche l'emplacement fixe de l'établissement et propose à l'utilisateur de saisir manuellement son point de départ |
| Soumission d'avis incomplet | Le visiteur omet le nom, la note ou le commentaire | Le formulaire bloque l'envoi et met en surbrillance les champs obligatoires manquants |
| Expiration de l'essai en mode payant | La date d'expiration est atteinte alors que la plateforme est en mode payant | Les annonces du professionnel passent au statut « Suspendue » et une alerte s'affiche sur son tableau de bord |
| Modification de la durée d'essai globale | L'administrateur modifie la durée d'essai de X à Y jours | La nouvelle durée s'applique strictement aux nouveaux comptes créés après la modification, sans altérer les dates d'expiration déjà attribuées |
| Échec de chargement vidéo | Fichier vidéo momentanément indisponible | Affichage d'une miniature de remplacement avec possibilité de passer à la vidéo suivante par défilement |

## 6. Critères d'acceptation

1. Le visiteur peut déposer un avis (nom, note, commentaire) sur n'importe quelle fiche sans se connecter ni créer de compte, et l'avis est correctement enregistré et rattaché à l'établissement.
2. La page de détail d'annonce présente un seul bouton « Itinéraire » dont l'activation affiche le tracé direct sur la carte intégrée entre la position du client et l'établissement, sans redirection externe.
3. Le bouton WhatsApp affiche le logo officiel WhatsApp respectant ses couleurs et proportions d'origine et déclenche l'ouverture de la discussion directe.
4. La page d'accueil affiche un menu supérieur épuré ne contenant plus le bouton « Fil vidéo », tout en conservant l'accès aux vidéos via la section dédiée sur la plateforme.
5. Les pages de connexion et d'inscription présentent un design professionnel et épuré avec validation des champs et affichage clair des messages d'erreur.
6. Le super administrateur peut modifier la durée de l'essai gratuit en jours, et un nouveau compte professionnel créé se voit attribuer une date d'expiration correspondant exactement à cette durée, visible sur son tableau de bord.
7. Le super administrateur peut basculer la plateforme entre le mode gratuit et le mode payant, modérer la liste des avis clients et gérer l'ensemble des comptes et établissements.
8. Le compte Super Administrateur avec l'identifiant immocongo@idriss.com dispose de l'accès complet et sans restriction à toutes les sections du panneau d'administration.
9. Les fiches d'établissements intègrent des balises méta dynamiques (titre et description) optimisées pour le SEO.
10. Le fil vidéo vertical permet le défilement continu, l'ajout de « j'aime », la consultation et l'écriture de commentaires, ainsi que le partage du lien.

## 7. Fonctionnalités non incluses dans cette version

- Paiement et encaissement en ligne direct des nuitées ou locations de véhicules par les clients finaux (la relation reste directe entre client et établissement).
- Module de messagerie instantanée propriétaire chiffrée de bout en bout (le contact direct s'effectue via WhatsApp et téléphone).
- Générateur automatique de contrats juridiques de bail ou de location automobile.