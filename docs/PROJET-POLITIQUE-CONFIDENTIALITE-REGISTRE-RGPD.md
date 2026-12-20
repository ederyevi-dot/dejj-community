# DEJJ Community — projet de politique de confidentialité et registre RGPD

Statut : document de travail interne — NON PUBLIABLE EN L'ÉTAT.
Version de travail : 20 décembre 2026.

Ce document prépare la conformité de DEJJ Community. Il ne constitue pas un avis juridique et ne certifie pas la conformité du service. Les mentions entre crochets doivent être confirmées. Ne pas mettre cette page en ligne avant validation des faits, des durées, des contrats de sous-traitance et de l'identité du responsable de traitement.

## 1. Responsable du traitement — à confirmer

Le porteur du projet a indiqué vouloir porter personnellement DEJJ Community. L'identité civile complète, l'adresse de contact et le statut juridique exact du service restent à confirmer.

- Responsable du traitement envisagé : [nom et prénom complets].
- Adresse de contact : [adresse professionnelle ou adresse légalement requise].
- Contact données personnelles : [adresse e-mail dédiée].
- Délégué à la protection des données (DPO) : [à confirmer ; ne pas afficher de DPO s'il n'en a pas été désigné].
- Directeur de la publication : [à confirmer].
- Éditeur du service : [à confirmer selon le statut réel et le rôle du porteur].

Point de vigilance : si DEJJ Community est en réalité exploité pour le compte ou sous les instructions d'une association DEJJ, il faut déterminer si cette association est le responsable du traitement, si le porteur agit comme sous-traitant, ou si les responsabilités sont conjointes. La seule volonté de porter techniquement le projet ne suffit pas à trancher cette qualification. Obtenir l'accord écrit de la structure concernée avant toute mise en ligne publique.

## 2. Présentation du service

DEJJ Community est une application web progressive destinée à présenter des contenus et événements du réseau DEJJ et à proposer des fonctionnalités de compte membre, d'inscriptions, de notifications, de cartes à collectionner, de quiz et de ressources pour animateurs.

Adresse actuellement utilisée : https://dejj-community.pages.dev/

Hébergement du front-end : Cloudflare Pages (à confirmer dans les informations contractuelles et la configuration du compte).
Services techniques identifiés dans le code : Firebase Authentication, Cloud Firestore, Firebase App Check / reCAPTCHA Enterprise (configuration effective à vérifier), Google Fonts et service Hebcal pour certains horaires de Chabbat. Firebase Cloud Messaging est facultatif et dépend de la configuration VAPID et du serveur d'envoi.

## 3. Catégories de données susceptibles d'être traitées

Les catégories ci-dessous sont déduites du code consulté ; elles doivent être vérifiées sur l'environnement réellement en production.

| Catégorie | Exemples observés | Finalité envisagée |
|---|---|---|
| Compte et identification | Adresse e-mail, prénom, nom ou pseudo, identifiant Firebase | Création et gestion du compte |
| Profil | Délégation, photo de profil, ancienneté et projet de formation déclarés à l'inscription | Personnalisation et gestion de l'espace membre |
| Vie associative | Inscriptions aux événements, statut de présence ou liste d'attente | Organisation des activités |
| Préférences | Choix des catégories d'alertes | Respect des choix de l'utilisateur |
| Notifications | Jeton FCM, informations techniques limitées sur le navigateur/appareil | Acheminement des notifications push, si activé |
| Collection | Cartes obtenues, compteurs, journaux de boosters | Fonctionnement de l'album et des fonctionnalités ludiques |
| Contenus et interactions | Réponses aux quiz ou interactions, si enregistrées | Fonctionnement des fonctionnalités pédagogiques |
| Données techniques | Journaux techniques et données de sécurité éventuellement collectés par les prestataires | Sécurité, diagnostic et disponibilité |

Ne pas collecter de données sensibles au sens de l'article 9 du RGPD dans les formulaires. Vérifier particulièrement les contenus libres, photos, commentaires et éventuelles informations sur les mineurs.

## 4. Personnes concernées

- Membres et utilisateurs de l'application.
- Animateurs, responsables et administrateurs.
- Participants aux événements.
- Mineurs utilisant l'application, le cas échéant, ainsi que leurs représentants légaux.

L'âge minimal, les modalités d'inscription des mineurs et le rôle des représentants légaux doivent être fixés avant l'ouverture publique. Ne pas supposer que le simple fait qu'un compte soit créé par un animateur vaut autorisation parentale.

## 5. Finalités et bases légales — à valider traitement par traitement

Les bases légales ci-dessous sont des hypothèses de travail, et non une validation juridique :

| Traitement | Base légale à examiner |
|---|---|
| Création et gestion du compte | Exécution du service demandé ; éventuellement intérêt légitime selon le fonctionnement réel |
| Profil et délégation | Nécessité pour fournir les fonctions choisies ou intérêt légitime documenté |
| Inscriptions aux événements | Exécution du service demandé et organisation de l'activité |
| Alertes et notifications facultatives | Consentement lorsque le traitement repose sur celui-ci ; distinguer le consentement aux notifications du navigateur des préférences de catégories |
| Notifications indispensables au service | À analyser selon leur contenu et leur caractère réellement nécessaire |
| Sécurité, prévention des abus et journaux | Intérêt légitime, avec mise en balance et durée limitée |
| Cartes, collection et quiz | Exécution des fonctionnalités demandées ; vérifier si les résultats sont conservés |
| Publication d'images et témoignages | Autorisation de droit à l'image et droits de propriété intellectuelle, distincts de la base légale RGPD |

Pour chaque traitement, documenter la finalité précise, la base légale, les données strictement nécessaires, les destinataires, la durée de conservation et les mesures de sécurité. Ne pas utiliser une base légale globale pour toutes les fonctionnalités.

## 6. Destinataires et sous-traitants

Prestataires techniques identifiés à ce stade :
- Cloudflare : hébergement et diffusion du site (confirmer les entités contractantes, lieux de traitement et clauses applicables).
- Google/Firebase : authentification, base de données et, si activé, notifications push et App Check (identifier les services réellement activés, les régions de données et les clauses contractuelles).
- Google Fonts : chargement de polices depuis les serveurs Google (évaluer la nécessité de requêtes externes et envisager l'hébergement local des polices).
- Hebcal : requêtes de récupération d'horaires de Chabbat selon la ville choisie (vérifier les données transmises et la politique du service).

Les administrateurs et membres de l'équipe ne doivent accéder qu'aux informations nécessaires à leurs fonctions. Formaliser les habilitations et retirer les accès dès qu'une personne quitte l'équipe.

Les transferts éventuels hors de l'Espace économique européen, les garanties de transfert et les clauses contractuelles doivent être vérifiés dans les contrats et paramètres des prestataires. Ne pas affirmer qu'aucun transfert n'a lieu sans vérification.

## 7. Durées de conservation — à fixer avant publication

Aucune durée globale ne doit être inventée. Définir et appliquer une durée par catégorie :
- Comptes inactifs et comptes supprimés : [durée et procédure].
- Profils et données d'inscription : [durée].
- Inscriptions et listes de présence : [durée liée à l'organisation et aux obligations applicables].
- Jetons de notifications : suppression lors de la désactivation ou de l'invalidité ; durée maximale à définir.
- Journaux de sécurité : [durée].
- Photos, témoignages et autorisations : durée de publication et durée de conservation des preuves à définir.
- Données de sauvegarde : [cycle de rotation et délai d'effacement].

Prévoir une procédure de suppression ou d'anonymisation, y compris dans les sauvegardes lorsque techniquement possible. Une durée doit être justifiée par une finalité et non choisie arbitrairement.

## 8. Droits des personnes

Sous réserve des conditions prévues par le RGPD, les personnes peuvent demander l'accès, la rectification, l'effacement, la limitation, la portabilité lorsque applicable, et s'opposer à certains traitements. Lorsqu'un traitement repose sur le consentement, celui-ci peut être retiré à tout moment pour l'avenir.

Contact pour exercer les droits : [adresse e-mail dédiée].
Délai de réponse : en principe un mois à compter de la réception de la demande, sous réserve des prolongations prévues par le RGPD.
Réclamation : possibilité de saisir la CNIL (www.cnil.fr).

Prévoir un processus de vérification proportionnée de l'identité, de suivi des demandes et de réponse. Ne pas demander une copie de pièce d'identité systématiquement.

## 9. Mineurs et droit à l'image

Avant toute utilisation par des mineurs :
- définir les conditions d'âge et d'accès ;
- adapter l'information à l'âge et informer également les représentants légaux lorsque nécessaire ;
- recueillir les autorisations nécessaires pour les traitements reposant sur le consentement ;
- recueillir une autorisation spécifique, précise et traçable pour la captation et la diffusion de l'image d'un mineur, auprès des titulaires de l'autorité parentale selon la situation ;
- permettre le retrait de l'autorisation pour les utilisations futures, dans les limites légales ;
- éviter les données publiques permettant de localiser ou identifier inutilement un enfant.

Les autorisations RGPD et les autorisations de droit à l'image ne sont pas interchangeables.

## 10. Cookies, stockage local et traceurs

Le code utilise notamment localStorage pour certaines préférences, caches et états de fonctionnement. Les SDK Firebase et les services tiers peuvent également utiliser des mécanismes de stockage ou de connexion. Il faut réaliser un inventaire technique réel sur les navigateurs et appareils ciblés.

À faire :
- inventorier cookies, localStorage, IndexedDB, service workers, SDK et requêtes tierces ;
- identifier la finalité et la durée de chaque traceur ;
- distinguer les mécanismes strictement nécessaires des traceurs soumis au consentement ;
- si des traceurs soumis au consentement existent, installer un mécanisme permettant un refus aussi simple que l'acceptation et un retrait accessible à tout moment ;
- ne pas afficher une bannière de consentement générique si aucun traceur soumis au consentement n'est utilisé ; fournir néanmoins une information claire sur les stockages nécessaires.

## 11. Sécurité

Mesures prévues ou observées dans le code :
- authentification Firebase ;
- règles Firestore définissant des accès selon les rôles ;
- contrôles de validation et d'échappement de certains contenus ;
- App Check initialisé dans le code, mais enforcement effectif non confirmé ;
- restrictions de navigation des notifications dans le service worker.

Points non certifiés :
- publication effective des règles Firestore présentes dans le dépôt ;
- tests des règles avec les rôles membre, animateur, responsable et administrateur ;
- protection serveur contre la falsification des récompenses de boosters ;
- enforcement App Check et réglages Firebase Auth ;
- sauvegardes, gestion des incidents et procédure de violation de données ;
- vérification des contrats et de la localisation des données chez les prestataires.

Ne pas présenter ces mesures comme une certification de sécurité.

## 12. Registre simplifié des traitements — à compléter

Créer une fiche distincte par finalité et renseigner au minimum :
- nom et objectif du traitement ;
- responsable et éventuels responsables conjoints ;
- catégories de personnes ;
- catégories de données ;
- destinataires et sous-traitants ;
- transferts hors EEE ;
- durée de conservation ;
- mesures de sécurité ;
- base légale ;
- éventuelle analyse d'impact (AIPD) si le traitement est susceptible d'engendrer un risque élevé.

## 13. Conditions de publication

Ne publier aucune politique avec des champs entre crochets ou des affirmations non vérifiées. Avant publication :
1. confirmer par écrit qui détermine réellement les finalités et moyens du service, notamment vis-à-vis de l'association DEJJ ;
2. confirmer l'identité et les coordonnées de l'éditeur, du responsable de traitement et de l'hébergeur ;
3. inventorier les traitements, traceurs, prestataires et transferts ;
4. fixer les durées de conservation et la procédure d'effacement ;
5. vérifier les autorisations des photos, archives et témoignages ;
6. décider des règles d'accès des mineurs et des autorisations parentales ;
7. tester les règles Firebase actives et les habilitations ;
8. faire relire les documents finaux par un juriste ou un conseil compétent avant leur mise en ligne.

## Sources officielles de travail

- CNIL, Guide RGPD pour les associations : https://www.cnil.fr/fr/rgpd-et-associations
- CNIL, Guide de sensibilisation au RGPD pour les associations : https://www.cnil.fr/sites/default/files/atoms/files/cnil-guide_association.pdf
- CNIL, Cookies et autres traceurs : https://www.cnil.fr/fr/cookies-et-autres-traceurs
- Service Public, mentions obligatoires sur un site internet : https://entreprendre.service-public.gouv.fr/vosdroits/F37351
- Légifrance, règlement (UE) 2016/679 : https://eur-lex.europa.eu/eli/reg/2016/679/oj

---
Document interne préparatoire. Dernière mise à jour : 20 décembre 2026.
