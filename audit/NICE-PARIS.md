# Nice, voirie parisienne et échéances du premier trimestre

État au 13 décembre 2026 à 12 h UTC, référence ff33808. Le lot passe de 59 798 à 59 804 fiches statiques. Les 1 224 indications horaires, 55 prix classables pour une heure, 427 fiches expirées et 872 conflits du registre initial restent identiques. La grille de Lagrange-Maubert reste suspendue à part.

## Nice

La [BNLS](https://www.data.gouv.fr/datasets/base-nationale-des-lieux-de-stationnement) sous ODbL fournit 15 points à Nice. La ressource est datée du 17 septembre 2025 et son ancienneté reste signalée par le contrôle. Le 13 décembre 2026, six noms et adresses ont été recoupés avec les fiches de [Parkings d’Azur](https://parkingsdazur.fr/parking/nice/) qui mentionnent le stationnement horaire. Corvésy, Palais Masséna, Valombrose, Promenade des Arts, Marshall et Palmeira sont intégrés comme points indicatifs. Aucune entrée exacte garantie. Aucun montant ni horaire, capacité ou équipement repris. Quatre fiches pour abonnés et cinq sans recoupement suffisant ont été écartées. Le jeu ancien de 2014 reste exclu.

Dans le [barème initial](V08.md), le critère de présence dans les douze territoires cibles est désormais satisfait. Couverture de 60 à 80, moyenne des 14 catégories de 74,3 à 75,7 sur 100. Les autres critères du [bilan précédent](JANVIER.md) restent inchangés. Cette note ne mesure pas l’exhaustivité par commune. Les périmètres et les types de stationnement varient, notamment à Caen où les fiches sont réservées aux usagers PMR.

| Territoire | Avant | Après |
|---|---:|---:|
| Marseille | 43 | 43 |
| Bordeaux | 95 | 95 |
| Lille | 12 | 12 |
| Strasbourg | 39 | 39 |
| Montpellier | 28 | 28 |
| Nice | 0 | 6 |
| Caen | 462 | 462 |
| Rouen | 9 | 9 |
| Angers | 18 | 18 |
| Le Havre | 100 | 100 |
| Rennes | 19 | 19 |
| Toulouse | 7 | 7 |

## Voirie parisienne

Nouvel export de la [Ville de Paris](https://opendata.paris.fr/explore/dataset/stationnement-voie-publique-emplacements/) sous ODbL, 24 530 enregistrements filtrés. Les autres entrées du contrôle hors Nice sont les copies du passage précédent. Le [détail par fiche](voirie-paris.csv) est produit par scripts/monitor.py. Les 808 fiches municipales en conflit incluent 1 114 liens orientés vers des voisins. Deux fiches voisines peuvent se citer réciproquement. Les 15 conflits OSM parisiens sont distincts des 808.

Le contrôle compare successivement le code de voie, le numéro de tronçon puis la parité. Il privilégie un voisin de même côté lorsqu’il en existe au moins un. 331 fiches ont cette priorité, 359 ont uniquement des tronçons différents, 90 uniquement des voies différentes, 19 des situations multiples, 4 uniquement un autre référentiel, 3 aucun voisin retrouvé et 2 une parité inconnue. Un écart de tronçon ne suffit pas à valider un tarif. Le registre initial régénéré reste identique octet par octet.

## Projection sans renouvellement

Le contrôle local et chaque validation GitHub calculent les échéances du lot embarqué, sans consultation réseau supplémentaire. La collecte de nouvelles grilles reste à déclenchement manuel. Les dates sont affichées en heure de Paris. Les conflits font partie du total. Les échéances incluent aussi les informations de gratuité et les montants de référence. Au 13 mars 2027 à 12 h UTC la simulation donne 584 fiches expirées hors conflits et 3 prix classables à une heure, contre 427 et 55 aujourd’hui.

Reproduction avec `node scripts/verify-data.js data 2027-03-13T12:00:00Z --json`.
## Échéances ParkLibre à 90 jours
Projection sans renouvellement au 2026-12-13T12:00:00.000Z. Les prix à 1 h sont comptés par fiche.

| Date à Paris | Territoire | Échéances | Conflits inclus | Prix classables à 1 h | Sous conditions à 1 h |
|---|---|---:|---:|---:|---:|
| 2027-01-01 | nantes | 43 | 1 | 0 | 42 |
| 2027-01-01 | paris | 45 | 0 | 44 | 0 |
| 2027-01-05 | paris | 1 | 1 | 0 | 0 |
| 2027-01-26 | antibes | 13 | 0 | 0 | 0 |
| 2027-01-27 | lyon | 1 | 0 | 0 | 0 |
| 2027-01-27 | paris | 1 | 1 | 0 | 0 |
| 2027-01-28 | lyon | 28 | 0 | 0 | 0 |
| 2027-02-01 | paris | 8 | 0 | 8 | 0 |
| 2027-02-13 | lyon | 1 | 0 | 0 | 0 |
| 2027-02-20 | paris | 2 | 0 | 0 | 0 |
| 2027-02-24 | angers | 17 | 0 | 0 | 0 |
