# DEJJ Community

Application interne du DEJJ destinée aux animateurs, responsables et administrateurs.
Agenda d’équipe, fiches de préparation, horaires de Chabbat et paracha, contenus de référence,
mémoire de l’association (La Saga) et administration sécurisée par rôles.

- **En ligne** : https://dejj-community.pages.dev/
- **Test sans risque** : ajouter `?demo=1` à l'adresse (données locales, comptes de démonstration).
- **Hébergement** : Cloudflare Pages + Firebase (Authentication, Firestore, Rules) + Hebcal — **0 € / mois** dans l'offre gratuite.
- **Guide de mise en ligne, de validation et de coûts** : [`GUIDE-MISE-EN-LIGNE.md`](GUIDE-MISE-EN-LIGNE.md)

## Accès à l’application

L’espace est réservé aux comptes d’équipe (`animateur`, `responsable`, `admin`). Une nouvelle demande est créée avec le rôle `pending` et ne peut consulter aucune rubrique tant qu’un administrateur ne l’a pas approuvée depuis la gestion des membres. Les anciens comptes `member` restent bloqués jusqu’à attribution d’un rôle d’équipe. Les règles correspondantes sont dans `firestore.rules` et doivent être publiées dans Firebase.

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | structure de la page, logo officiel, PWA |
| `styles.css` | design complet, cartes TCG, responsive mobile d'abord |
| `app.js` | application (routage, Firebase, admin, mode démo) |
| `seed.js` | contenu de départ (La Saga, animateurs, souvenirs, mots, quiz) |
| `firestore.rules` | règles de sécurité à publier dans la console Firebase |
| `sw.js` | service worker (cache hors ligne, notifications) |
| `manifest.webmanifest` | installation sur téléphone |
| `firebase-config.js` | configuration Firebase — **ne pas modifier** |

## Règles de contenu

Aucune date, fonction, citation ou anecdote n'est inventée. Les fiches historiques reprennent les informations
publiées par [DEJJ La Saga](https://www.dejjlasaga.com/fr/) et sont marquées « à valider » jusqu'à la relecture
d'un administrateur. Les photos fournies sont conservées telles quelles : aucune image générée par IA ne représente
une personne réelle.


## Version 20 – restauration des cartes Souvenirs

Cette version empêche les anciennes valeurs Firestore (`published:false` ou collection modifiée) de masquer les 15 cartes Souvenirs du catalogue de référence. Elle rétablit aussi leurs images et crédits depuis `seed.js`. Le cache PWA a été renouvelé. Les photos sont référencées via Wikimedia Commons et nécessitent une connexion réseau.
