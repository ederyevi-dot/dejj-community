# DEJJ Community — dossier juridique à finaliser

Statut : brouillon interne — ne pas considérer comme des mentions légales ou une politique de confidentialité publiables.

## Périmètre du service
DEJJ Community est une application destinée à l'ensemble du réseau DEJJ. Le projet est associé au DEJJ Marseille. L'éditeur est déclaré comme une personne physique : Evi Edery. Coordonnées communiquées pour les informations d'édition : 07 59 58 71 00 ; ederyevi@gmail.com. Aucune personne morale n'est désignée comme éditrice dans cette déclaration.

## Informations à confirmer avant publication
- Éditeur déclaré à titre personnel (personne physique) : Evi Edery.
- Adresse communiquée : Marseille, 13008 (voie et numéro à compléter).
- Téléphone : 07 59 58 71 00.
- Courriel : ederyevi@gmail.com.
- Forme juridique et, le cas échéant, numéro RNA / SIREN.
- Adresse du siège ou adresse professionnelle de l'éditeur.
- Coordonnées de contact de l'éditeur.
- Identité du directeur ou de la directrice de publication.
- Coordonnées de l'hébergeur et informations exactes sur l'hébergement.
- Contact pour les demandes relatives aux données personnelles ; identité du DPO si un DPO est désigné.
- Finalités et bases légales des traitements.
- Catégories de données collectées et personnes concernées.
- Durées de conservation par catégorie de données.
- Destinataires, sous-traitants et éventuels transferts hors EEE.
- Procédure d'exercice des droits et possibilité de réclamation auprès de la CNIL.
- Cookies et traceurs effectivement utilisés, avec mécanisme de consentement si nécessaire.
- Droits et autorisations de diffusion pour les photographies, témoignages et contenus publiés.

## Documents à produire
1. Mentions légales : éditeur, responsable de publication, hébergeur et contacts.
2. Politique de confidentialité : traitements réels, finalités, bases légales, durées, destinataires, droits et contacts.
3. Politique cookies : inventaire réel des traceurs, finalités, durées et choix des utilisateurs.
4. Conditions d'utilisation : règles d'accès, comptes, comportements interdits, modération et suspension.

## Règle de publication
Ne pas afficher de noms, adresses, numéros d'identification ou fonctions inventés. Ne pas publier ces documents comme conformes tant que les informations obligatoires et les traitements réels n'ont pas été vérifiés. Les champs non confirmés doivent rester signalés comme « à compléter » dans ce dossier interne, et non être masqués dans une page publique.


## Audit complémentaire — état au 20 décembre 2026

### Identité et responsabilité
L'éditeur est déclaré comme une personne physique : Evi Edery. Un numéro de téléphone (07 59 58 71 00) et une adresse électronique (ederyevi@gmail.com) ont été communiqués pour le contact. L'adresse postale n'est que partiellement renseignée : Marseille, 13008 ; la voie et le numéro restent à fournir. La confirmation de la responsabilité de publication reste à fournir. Le projet est destiné à tout le réseau DEJJ et associé au DEJJ Marseille ; aucune personne morale n'est désignée comme éditrice dans cette déclaration. Ce dossier reste interne et ne doit pas être publié comme mentions légales tant que les informations obligatoires et les traitements réels n'ont pas été vérifiés.

### Données personnelles et RGPD — éléments techniques observés
L'application utilise Firebase Authentication et Cloud Firestore. Les règles du dépôt prévoient notamment :
- lecture d'un profil par son propriétaire et les administrateurs ;
- lecture des listes nominatives d'inscriptions par les animateurs et rôles supérieurs ;
- accès des membres à leurs propres inscriptions et collections ;
- restrictions d'écriture sur les contenus administrés selon les rôles ;
- stockage possible de jetons de notification push dans le profil utilisateur.

Ces constats décrivent le code et les règles versionnées, pas les réglages réellement actifs dans la console Firebase. Les finalités, bases légales, durées de conservation, destinataires, sous-traitants, transferts et processus de réponse aux demandes RGPD restent à documenter avec le responsable réel du traitement.

### Photos et témoignages — droits
Le dépôt contient un inventaire de photographies génériques attribuées à Wikimedia Commons. Plusieurs lignes renvoient à une licence à vérifier sur la page source et ne donnent pas encore une attribution complète et exploitable. Il faut vérifier chaque fichier effectivement présent et diffusé, conserver la preuve de licence, respecter les conditions d'attribution et de partage à l'identique lorsqu'elles s'appliquent.
Les témoignages et archives de DEJJ La Saga sont référencés par des liens externes dans le code. Le fait qu'une page soit publiquement accessible ne vaut pas autorisation de reproduire les textes, portraits ou photographies. Obtenir l'autorisation écrite du titulaire des droits pour toute reproduction, et l'accord des personnes concernées lorsque nécessaire. En l'absence de preuve, ne pas republier les médias ou extraits protégés ; privilégier un lien vers la source d'origine.
Aucune preuve de cession de droits, licence ou autorisation individuelle n'a été trouvée dans les fichiers consultés.

### Sécurité applicative — constats de revue statique
- Firebase Web API key et identifiants de projet sont présents dans le fichier de configuration client. Une clé Firebase Web est normalement publique ; elle ne doit pas être traitée comme un secret. Restreindre les API autorisées et compter sur les règles Firebase/App Check pour la protection des données.
- Le code initialise App Check avec reCAPTCHA Enterprise, mais indique lui-même que l'enforcement est à activer après les tests. L'activation réelle n'est pas vérifiable depuis le dépôt.
- Aucun rate limiting applicatif serveur n'a été établi par cette revue. Les protections et quotas Auth/Firebase doivent être contrôlés dans la console ; une limite côté navigateur ne constituerait pas une protection fiable.
- Plusieurs rendus utilisent innerHTML. Les principaux champs de texte de membres/événements examinés sont échappés avec esc(). Les URLs fournies dans certains champs administrables doivent aussi être validées par schéma (https/http) et domaine autorisé, pas seulement échappées en HTML.
- Les règles Firestore versionnées ont été relues. Elles doivent être publiées dans le bon projet Firebase et testées dans l'émulateur avec des comptes membre, animateur, responsable et administrateur. Aucun test runtime de ces permissions n'est certifié dans ce dossier.

### Tests et déploiement
Le workflow GitHub Actions « Validate DEJJ Community » a réussi sur le commit d4ac8bad67dadeb83385dc2d0978c55ca9d52d2b. Ce workflow vérifie la syntaxe JavaScript, le manifeste PWA et la présence de fichiers ; il ne réalise pas de tests de sécurité, de permissions Firebase ni de conformité RGPD.
Le déploiement Cloudflare Pages a été déclenché depuis main ; le statut de publication doit être confirmé dans Cloudflare avant d'affirmer que la dernière version est en production.

### Décision de publication
Ne pas déclarer l'application « conforme RGPD » ou « entièrement sécurisée » à ce stade. Ne pas publier de mentions légales ou de politique de confidentialité contenant des informations fictives. Les points ci-dessus sont des conditions de finalisation et nécessitent les informations et accès externes indiqués.
