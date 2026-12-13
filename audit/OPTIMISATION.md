# ParkLibre V0.8 — contrôle du 13 décembre 2026

Référence 387e96b. Même barème que [V08](V08.md) et point de départ [comparateur](COMPARATEUR.md). Cinq critères binaires de 20 points par ligne, moyenne non pondérée. Seul le budget de latence en émulation est crédité. L’alerte nationale ne vérifie pas les horaires des exploitants les jours fériés.

| Domaine | Avant | Après |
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
| Performance | 60 | 80 |
| Hors connexion | 80 | 80 |
| Confidentialité | 100 | 100 |
| Sécurité défensive | 80 | 80 |
| Automatisation | 80 | 80 |
| Moyenne | 72,9 | 74,3 |

## Mesure à froid

Sur deux paquets locaux servis sans compression HTTP automatique, tests/mobile-performance.cjs, Chromium 390 × 844, CPU ×3, latence 100 ms, débit descendant 4 Mbit/s, montant 1 Mbit/s. Trois contextes vierges par version, secteur initial Paris, services externes bloqués et service worker désactivé.

- Référence remesurée 4 809, 4 720, 4 740 ms, médiane 4 740 ms. Ancienne série publiée 4 919 ms.
- Paquet avec gzip 2 940, 2 880, 2 862 ms, médiane 2 880 ms (−39,2 %). Seuil local contrôlable avec BUDGET_MS=3000. Les 43 cellules passent de 1 208 536 à 156 962 octets hors en-têtes. Contrôle du contenu décompressé et repli JSON en cas de corruption. Les copies augmentent le volume hébergé.
- Aucun test sur téléphone physique ni mesure en production. Une compression HTTP déjà active peut réduire le gain.

## Comparateur et sources

| Périmètre | Avant | Après |
|---|---:|---:|
| Fiches | 59 722 | 59 755 |
| Paris, prix classables à 1 h | 56 | 56 |
| Lyon, estimations à 10 h pour 1 h | 24 | 24 |
| Lyon, estimations à 23 h 30 pour 1 h le 15 décembre 2026 | 0 | 24 |
| Nantes, fiches conditionnelles à 1 h | 42 | 42 |
| Fiches avec horaires | 340 | 340 |
| Conflits | 872 | 872 |
| Échéances dépassées hors conflit | 427 | 427 |
| Prochaines échéances dont deux conflits | 89 | 89 |

Aucune nouvelle offre classable. Naolib reste au millésime 2026. Les estimations LPA restent hors classement. La nuit exige un quart d’heure et un plafond concordants pour un séjour daté de 30, 60, 90 ou 120 minutes dans une seule plage. Pas de calcul mixte. Calendrier national métropolitain 2026–2027, sans garantie locale. Les changements d’heure et jours fériés écartent les estimations datées.

Contrôle local sur copies des exports, dont Paris, Lyon et Nantes actualisés. Le rapport régénéré correspond à [la liste des conflits](conflits-v08.csv). Sur 1 389 fiches surveillées, trois références parisiennes absentes et un écart de grille ou échéance avenue d’Italie. Maintien des alertes.

## Couverture ajoutée

Aires de covoiturage uniquement, sans attribution de prix ni d’horaires. 26 sur 34 dans l’Hérault et 7 sur 67 en Haute-Garonne. Sélection dans scripts/territories.py. Les chiffres ci-dessous concernent uniquement ces deux sources, sans présumer une absence de parkings dans les autres jeux.

| Département | Commune | Avant | Après |
|---|---|---:|---:|
| 34 | Aniane | 0 | 1 |
| 34 | Bédarieux | 0 | 1 |
| 34 | Béziers | 0 | 2 |
| 34 | Ganges | 0 | 1 |
| 34 | Gignac | 0 | 2 |
| 34 | Hérépian | 0 | 2 |
| 34 | Laroque | 0 | 1 |
| 34 | Lodève | 0 | 1 |
| 34 | Magalas | 0 | 1 |
| 34 | Montarnaud | 0 | 1 |
| 34 | Montbazin | 0 | 1 |
| 34 | Paulhan | 0 | 1 |
| 34 | Poussan | 0 | 1 |
| 34 | Pézénas | 0 | 1 |
| 34 | Saint-Bauzille-de-Putois | 0 | 1 |
| 34 | Saint-Félix-de-Lodez | 0 | 1 |
| 34 | Saint-Gély-du-Fesc | 0 | 1 |
| 34 | Saint-Just | 0 | 1 |
| 34 | Saint-Martin-de-Londres | 0 | 1 |
| 34 | Saturargues | 0 | 1 |
| 34 | Sauteyrargues | 0 | 1 |
| 34 | Servian | 0 | 1 |
| 34 | Villeveyrac | 0 | 1 |
| 31 | Auterive | 0 | 1 |
| 31 | La Magdelaine-sur-Tarn | 0 | 1 |
| 31 | Lacroix-Falgarde | 0 | 1 |
| 31 | Maureville | 0 | 1 |
| 31 | Montgiscard | 0 | 1 |
| 31 | Saint-Paul-sur-Save | 0 | 1 |
| 31 | Villemur-sur-Tarn | 0 | 1 |

## Suivi du 13 décembre après 596b98f

Nouvelle lecture des catalogues national et local Naolib et des exports de prix Naolib, des ouvrages parisiens et de Lyon Parc Auto. Les autres entrées proviennent des copies locales du contrôle précédent. Les catalogues indiquent toujours 2026. Alerte de renouvellement dès les 30 derniers jours civils, heure de Paris, sans reconduction automatique.

Le contrôle compare désormais les horaires et les mentions de fermeture des fiches officielles appariées des trois pilotes, indépendamment des prix. Il convertit les anciens champs lyonnais avant comparaison. Les 900 différences de format initiales disparaissent après conversion. Aucun changement résiduel d’horaire sur ce lot. La qualification continue LPA exige sept jours distincts reconnus, une seule plage de 00 h 00 à 23 h 59 et aucune borne de validité renseignée.

Reproduction avec les copies des sources utilisées lors du contrôle et un répertoire de sortie neuf, depuis la racine du dépôt.

```sh
python scripts/monitor.py controle --inputs "$EXPORTS"
python scripts/conflict-report.py controle/review.json controle/conflits.csv
cmp controle/conflits.csv audit/conflits-v08.csv
```

1 389 fiches surveillées, registre de 872 conflits identique. Les quatre alertes parisiennes persistent. Aucune modification du lot public ni des notes.
