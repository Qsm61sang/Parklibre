# ParkLibre V0.8 — contrôle du 13 décembre 2026

Référence d5c684f. Aucun changement de prix, de date tarifaire ou de statut de conflit. Les objectifs de 65 000 fiches, 2 000 horaires et 85/100 restent ouverts.

## 1. Tarifs

Relecture automatisée de 1 389 fiches sur les exports locaux, avec actualisation de la grille Naolib et de ses deux catalogues. Les autres entrées des pilotes utilisent les copies précédentes. Pas de vérification terrain. Le [registre des 872 conflits](conflits-v08.csv) régénéré est identique octet par octet. Paris compte 823 conflits, Lyon 47 et Nantes 2. Les 427 fiches expirées ont toutes un correspondant dans les exports, sans modification de grille ou de date permettant une réactivation. Paris en compte 398 en voirie et 28 en ouvrage, Lyon une. Trois références de voirie parisiennes restent absentes et une divergence avenue d’Italie reste à instruire.

## 2. Janvier 2027

[Liste des 427 expirations et 89 échéances](echeances-v08.csv). Deux échéances sont aussi des conflits. Au 1er janvier, 45 à Paris et 43 à Nantes. Une autre à Paris le 5 janvier. Les deux catalogues Naolib mentionnent 2026. La requête « tarifs parkings 2027 » sur data.gouv.fr ne renvoie aucun résultat, ce qui ne suffit pas à exclure des publications ailleurs.

Simulation sans renouvellement par node scripts/verify-data.js data 2027-01-05T12:00:00Z --json. Paris passe de 56 à 11 prix directement classables à une heure et Nantes de 42 à zéro fiches conditionnelles pour cette durée. Les prix expirés sont masqués.

## 3. Comparateur

Lyon passe de 24 à 25 estimations à 10 h et de 24 à 25 à 23 h 30 pour une heure le 15 décembre 2026. Arlès-Dufour utilise uniquement le premier palier publié. Durées supplémentaires de 150, 180 et 240 minutes sur une plage unique, avec plafond de nuit vérifié. Ni forfait, ni séjour mixte, ni calcul daté les jours fériés ou lors d’un changement d’heure. Estimations hors classement. Toujours 56 prix directement classables à une heure en France.

## 4. Couverture

59 755 → 59 798 fiches. [Département des Côtes d’Armor](https://www.data.gouv.fr/datasets/aires-de-covoiturage-des-cotes-darmor), Licence Ouverte 2.0. Sur 45 aires, exclusion de deux privées. Aucun horaire ni montant déduit. Les totaux par commune en fin de rapport portent uniquement sur ce nouvel inventaire. Les autres territoires conservent leurs effectifs.

## 5. Horaires

Nantes passe de 73 à 91 indications. Les 18 ajouts concernent des parcs relais à accès contrôlé. Les conditions figurent dans le libellé et aucun ne rejoint le groupe des ouvertures continues confirmées pour tous. Les descriptions sont contrôlées par empreinte. Total national de 1 206 à 1 224, dont 819 mentions lyonnaises sans jours précisés.

## 6. Automatisation

scripts/monitor.py génère echeances.json par date locale et ville, avec identifiants, provenance et conflits. Un identifiant en double ou une date sans fuseau interrompt la génération. Le contrôle reste à déclenchement manuel sur V0.8. Les inventaires candidats sont séparés du lot publié.

## 7. Performances et audit

Même protocole que [le rapport précédent](OPTIMISATION.md), trois chargements à froid sur paquet local, Paris, Chromium 390 × 844, CPU ×3, latence 100 ms, 4 Mbit/s descendants, sans service worker. Référence 2 972, 2 796, 2 787 ms, médiane 2 796 ms. Lot final 2 249, 2 290, 2 262 ms, médiane 2 262 ms (−19,1 %). Pour les données initiales, 44 requêtes deviennent deux. Le regroupement concerne uniquement la sélection initiale à Paris. Les contrôles d’intégrité et le repli par cellule sont conservés. Aucun résultat sur téléphone physique ni en production.

Même barème que [V08](V08.md), cinq critères de 20 points par catégorie. Le budget mobile était déjà crédité. Aucun critère supplémentaire entièrement satisfait.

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
| Performance | 80 | 80 |
| Hors connexion | 80 | 80 |
| Confidentialité | 100 | 100 |
| Sécurité défensive | 80 | 80 |
| Automatisation | 80 | 80 |
| Moyenne | 74,3 | 74,3 |

## Détail des ajouts départementaux

| Commune | Avant | Après |
|---|---:|---:|
| Binic | 0 | 1 |
| Callac | 0 | 1 |
| Caulnes | 0 | 2 |
| Cavan | 0 | 1 |
| Corseul | 0 | 1 |
| Hillion | 0 | 1 |
| Jugon Les Lacs | 0 | 1 |
| Jugon-les-Lacs | 0 | 1 |
| La Motte | 0 | 1 |
| Lamballe | 0 | 1 |
| Lannion | 0 | 1 |
| Lanvollon | 0 | 1 |
| Loudéac | 0 | 2 |
| Matignon | 0 | 1 |
| Mûr de Bretagne | 0 | 1 |
| Paimpol | 0 | 1 |
| Plancoët | 0 | 1 |
| Pleslin | 0 | 1 |
| Plouagat | 0 | 1 |
| Plouguernevel | 0 | 1 |
| Plouisy | 0 | 1 |
| Ploumagoar | 0 | 1 |
| Plounevez Moédec | 0 | 1 |
| Ploüer sur Rance | 0 | 1 |
| Plédran | 0 | 1 |
| Plémet | 0 | 1 |
| Plénée Jugon | 0 | 1 |
| Plérin | 0 | 1 |
| Pordic | 0 | 1 |
| Quévert | 0 | 3 |
| Saint Nicolas du P. | 0 | 1 |
| Taden | 0 | 2 |
| Tramain | 0 | 1 |
| Tremereuc | 0 | 1 |
| Tremuson | 0 | 1 |
| Trégueux | 0 | 1 |
| Uzel | 0 | 1 |
| Vildé Guingalan | 0 | 1 |
