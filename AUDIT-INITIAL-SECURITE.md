# DEJJ Community — audit initial et plan de fiabilisation

Date : 14 décembre 2026
Dépôt audité : ederyevi-dot/dejj-community
Branche de travail : audit/fiabilisation-securite-2026-12
Branche de production non modifiée : main

## Périmètre effectivement inspecté

- index.html
- app.js
- styles.css
- firebase-config.js
- firestore.rules
- sw.js
- manifest.webmanifest
- GUIDE-MISE-EN-LIGNE.md
- NOTICE-IMPORT-CONTENUS.txt
- PHOTOS-SOUVENIRS-CREDITS.md
- seed.js (en-tête et contenu de départ)

Cet examen est une revue statique initiale. Il ne constitue pas un audit d'intrusion, un test dynamique Firebase, une validation juridique ni une recette sur appareils physiques.

## Constats prioritaires

### P1 — Données de profil visibles par les animateurs

La règle `users/{uid}` autorise la lecture du document entier par tout compte ayant le rôle animateur ou supérieur. Or le profil contient notamment le champ `email`. La règle ne permet pas de limiter la lecture à certains champs : les animateurs peuvent donc obtenir les adresses e-mail des membres en lisant les profils.

Mesure recommandée : séparer les données de profil opérationnelles (nom, délégation, rôle) des données privées (adresse e-mail et autres données de contact), dans une collection privée lisible uniquement par le membre concerné et les administrateurs. Adapter ensuite l'écran de gestion des membres et les règles. Ne pas déployer cette migration avant d'avoir vérifié les usages existants et préparé une migration sans perte.

### P1 — Cartes non publiées lisibles publiquement dans Firestore

La règle `cards/{id}` autorise actuellement `read: if true` pour tous les documents. Le code distingue pourtant les cartes publiées et non publiées. Les cartes en brouillon ne sont donc pas confidentielles : un utilisateur peut lire directement leur contenu dans Firestore même si l'interface les masque.

Mesure recommandée : publier les cartes publiques dans une collection publique distincte et conserver les brouillons dans une collection réservée à l'administration, ou établir une architecture de lecture filtrée compatible avec les requêtes de l'application. Vérifier aussi les cartes de démonstration et les données déjà présentes avant migration.

### P2 — Images enregistrées dans les documents Firestore

Le formulaire photo compresse une image en JPEG puis la convertit en Data URL et l'enregistre dans le champ image du document. La limite applicative annoncée est de 420 Ko pour l'image, mais l'ajout d'autres champs et l'encodage base64 augmentent la taille du document. Il faut tester la taille réelle finale et refuser explicitement toute écriture approchant la limite Firestore d'un document. Pour une bibliothèque d'images durable, privilégier GitHub Pages ou un hébergement adapté avec règles d'accès appropriées.

### P2 — Service worker et dépendances externes

Le service worker utilise une stratégie réseau d'abord pour les ressources locales et importe Firebase compat depuis le CDN. Il faut vérifier le comportement hors ligne, l'installation, la mise à jour du cache, les erreurs de CDN et les notifications sur Android/iOS. La présence d'un gestionnaire push ne prouve pas qu'un service d'envoi est configuré.

### P2 — Conformité et droits sur les contenus

Le dépôt contient un registre de crédits pour certaines images Wikimedia Commons, mais indique lui-même que les licences exactes et obligations d'attribution doivent être vérifiées sur les pages sources. Les droits sur les photos de personnes, témoignages, noms et contenus historiques doivent être documentés avant publication, avec une attention renforcée aux mineurs et aux autorisations parentales.

Il reste à vérifier et/ou rédiger : mentions légales, politique de confidentialité, finalités, base légale, durées de conservation, droits des personnes, contact responsable du traitement, procédure d'effacement, gestion des incidents et modalités de publication des images. Cet audit ne conclut pas à une conformité RGPD acquise.

## Plan de travail

1. Installer une validation automatique du JavaScript, du manifeste et des fichiers JSON.
2. Corriger et tester les problèmes de sécurité P1 en conservant une compatibilité avec les données existantes.
3. Vérifier les flux d'administration : création, modification, suppression, publication, brouillons, imports, photos et droits par rôle.
4. Tester les scénarios réels : membre, animateur, responsable, administrateur, deux comptes simultanés, inscription et désistement, booster quotidien multi-appareils.
5. Contrôler PWA, navigation mobile, ouverture des boosters, accessibilité et performances.
6. Finaliser les documents juridiques et le registre de droits.
7. Publier uniquement après validation de la branche de travail et recette sur Firebase.

## Règles de changement

- La branche `main` reste intacte pendant l'audit et les corrections.
- Ne pas remplacer `firebase-config.js` ni publier de nouvelles règles Firestore sans tests de compatibilité.
- Ne pas supprimer ni écraser les données de production.
- Chaque changement doit être relu, testé et documenté.
- Une validation statique réussie ne vaut pas preuve de sécurité ou de conformité juridique.
