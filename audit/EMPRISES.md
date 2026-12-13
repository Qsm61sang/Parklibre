# Paris et Bordeaux — contrôle du 13 décembre 2026

Référence 44d9e97. Les 59 804 fiches, 55 prix classables à une heure et 872 conflits du registre initial restent inchangés. La divergence de Lagrange-Maubert reste traitée séparément. La note reste 75,7/100 selon le [barème](V08.md). Les cinq exemples bordelais portent de 89 à 94 le nombre de fiches avec une échéance dans les 30 jours et de 160 à 165 celui à 90 jours.

## Voirie parisienne

Les [449 fiches ciblées](voirie-paris.csv) produisent 539 liens orientés, soit 345 paires uniques. Le [détail des mesures](distances-paris.csv) provient des jeux de la Ville de Paris [emplacements](https://opendata.paris.fr/explore/dataset/stationnement-voie-publique-emplacements/) et [emprises](https://opendata.paris.fr/explore/dataset/stationnement-sur-voie-publique-emprises/) sous ODbL 1.0, relus le 13 décembre. Les deux exports filtrés comptent chacun 24 530 enregistrements.

Les codes de voie, tronçons, parités et régimes doivent concorder entre point et emprise pour un même identifiant. Les distances minimales entre polygones sont calculées en Lambert-93. Les décimales du fichier indiquent la précision numérique du calcul, sans garantie de précision terrain.

- 343 paires disjointes, dont la séparation minimale calculée est de 0,008 m.
- Un contact entre 55422 et ancien:165701D200509050422.
- Un chevauchement entre ancien:431407G200509050867 et 44270.

446 fiches n’ont que des emprises disjointes parmi ces liens. Les polygones décrivent des zones distinctes dans la base municipale. Ils ne prouvent ni le régime applicable sur place ni l’absence d’autres contradictions. Aucune fusion, réactivation de gratuité ou suppression de conflit. Le registre régénéré est identique octet par octet. Les entrées non actualisées du contrôle complet utilisent les copies locales précédentes.

## Exemples tarifaires de Bordeaux Métropole

[Édition de février 2026](https://datahub.bordeaux-metropole.fr/explore/dataset/parkings-tarifs-2026-fevrier/) sous Licence Ouverte. Sur 98 lignes, sept portent la mention tarif horaire sans remarque. Les deux sites aéroportuaires sont exclus par prudence, dont P0 Confort avec une anomalie de progression. L’identifiant répété CUBPK117 ne peut pas servir de rapprochement unique. Les cinq sites retenus concordent par identifiants, nom et code commune avec [l’inventaire](https://datahub.bordeaux-metropole.fr/explore/dataset/st_park_p/).

Camille Jullian, Bord’Eau Village, Clemenceau, Ars - Belcier et Les Bassins disposent chacun de cinq exemples pour 1, 2, 3, 4 et 24 heures. Aucun montant interpolé ni classé. La date de retrait au 1er janvier 2027 à minuit à Paris est une limite interne prudente. Aucune validité actuelle n’est garantie. Le [zonage parisien](https://opendata.paris.fr/explore/dataset/stationnement-sur-voie-publique-zones-tarifaires/) daté de 2022 dans le catalogue n’est pas utilisé pour calculer des prix.

## Surveillance

Sur chaque envoi V0.8, scripts/tariff_watch.py interroge quatre métadonnées publiques pour Bordeaux, Naolib et Saemes. Une version différente, une licence inattendue ou une réponse indisponible déclenche un avertissement sans publication. Cette veille ne détecte pas un prix modifié sans révision des métadonnées. Elle ne s’exécute pas entre les envois.

Le contrôle complet reste manuel. Avec les dépendances de scripts/requirements.txt, lancer `python scripts/monitor.py controle --refresh` dans un dossier de sortie neuf. Le résultat inclut distances-paris.csv et les candidats séparés du lot publié. Les changements de grille nécessitent une revue.
