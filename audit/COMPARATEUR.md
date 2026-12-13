# Comparateur et mobile · 13 décembre 2026

Référence 5116ca9. Les fichiers de données n’ont pas changé.
Les montants calculés sont séparés du classement des tarifs publiés.

| Indicateur statique au 13 décembre | Avant | Après |
|---|---:|---:|
| Fiches | 59 722 | 59 722 |
| Prix directement classables à 1 h | 56 | 56 |
| Estimations LPA à 10 h pour 1 h, hors classement | 0 | 24 |
| Lignes conditionnelles Naolib à 1 h | 63 | 63 |
| Boutons Naolib à 1 h sur l’ensemble des fiches éligibles | 63 | 42 |
| Fiches avec un champ horaire | 340 | 340 |
| Conflits actifs / expirations hors conflit | 872 / 427 | 872 / 427 |

## Conditions

- [Lyon Parc Auto](https://www.data.gouv.fr/datasets/parkings-lyon-parc-auto-de-la-metropole-de-lyon-v2).
  25 offres voitures avec incrément de facturation de 15 minutes et plafond
  nocturne explicite. Gerland est expirée. Pour un séjour de 30, 60, 90 ou
  120 minutes commençant à partir de 9 h et finissant au plus tard au début du
  plafond (19 ou 20 h selon la fiche), multiplier le nombre de quarts d’heure
  par le montant unitaire en centimes. Exemple Jean Jaurès à 10 h pour une heure,
  4 × 0,60 € = 2,40 € estimés. Les forfaits et exceptions ne sont pas simulés.
  La valeur est masquée hors plage, en cas d’ambiguïté, de conflit ou de péremption.
- [Naolib](https://www.data.gouv.fr/datasets/tarifs-horaires-des-parkings-publics-et-parkings-relais-naolib-de-nantes-metropole).
  Les lignes jour et nuit sont réunies par identifiant, avec leurs conditions
  d’accès. Les champs du catalogue ne donnent pas les heures de bascule.
  L’heure saisie ne sélectionne donc pas de prix nantais. Grille 2026 seulement.
- La Rochelle conserve ses sept fiches avec trois montants chacune. Une heure
  saisie incompatible avec 8 h–20 h masque le montant dans le comparateur.
- Les abréviations des jours et des jours fériés sont traduites. Aucun nouvel
  horaire d’ouverture n’est inféré. La saisie concerne l’heure locale sans date.
- Historique désactivé sans préférence préalable. Les choix explicites et les
  données existantes sont conservés. Le géocodage externe reste nécessaire.

## Performances

Chromium local, 390 × 844, processeur ralenti ×3, 100 ms de latence, 4 Mbit/s
en réception et 1 Mbit/s en émission. Trois contextes neufs par version, serveur
Python local sans compression, HTTPS externe et service workers bloqués. Temps
depuis le début de navigation jusqu’au chargement des parkings et de la voirie
du secteur initial de Paris. Ce test ne mesure pas le rendu du fond de carte.

| Version | Mesures en ms | Médiane |
|---|---|---:|
| 5116ca9 | 4896, 4852, 4746 | 4852 |
| Lot final | 4751, 5036, 4919 | 4919 |

Écart de +67 ms (+1,4 %). Trois essais ne démontrent ni gain ni régression
durable. La publication intermédiaire redondante est supprimée pour les secteurs
à source unique. Rejouer avec un site préparé par scripts/stage-site.sh, servi
sur 127.0.0.1:8000, puis lancer `node tests/mobile-performance.cjs`.

## Notes

Même [barème](V08.md) de 14 catégories à cinq contrôles de 20 points.
La confidentialité passe de 80 à 100 pour le critère de l’historique désactivé
par défaut. Cette note couvre les cinq critères internes uniquement.
Le calcul à l’arrivée reste partiel, sans bascule jour/nuit à Nantes. Pas de point
supplémentaire en comparaison. Aucun budget de latence validé sur appareil réel.

| Catégorie | Avant | Après |
|---|---:|---:|
| Architecture | 80 | 80 |
| Qualité des données | 60 | 60 |
| Couverture | 60 | 60 |
| Tarifs | 60 | 60 |
| Horaires | 40 | 40 |
| Recherche et GPS | 80 | 80 |
| Filtres et comparateur | 80 | 80 |
| Favoris | 80 | 80 |
| Mobile et design | 80 | 80 |
| Performance | 60 | 60 |
| Hors connexion | 80 | 80 |
| Confidentialité | 80 | 100 |
| Sécurité défensive | 80 | 80 |
| Automatisation | 80 | 80 |
| Moyenne | 71,4 | 72,9 |
