# Contrôle du 13 décembre 2026

Référence a2e1092, alertes initiales calculées au 12 décembre 2026 à 00 h UTC.
Les vérifications publiques ont été effectuées les 12 et 13 décembre UTC.
Le manifeste conserve la date de construction initiale du lot et distingue sa révision.
Les contrôles des contenus ne certifient pas les prix affichés sur place.

## Couverture

Fiches statiques distinctes par identifiant de source, hors résultats Overpass dynamiques.
Les périmètres sont ceux des producteurs, parfois métropolitains. Aucun chiffre ne mesure
une disponibilité ni un nombre de places physiques. Un même lieu peut avoir plusieurs sources.

| Périmètre | Avant | Après | Périmètre ajouté ou limite |
|---|---:|---:|---|
| Paris | 41 572 | 41 572 | 2 passages en payant mixte, 3 statuts retirés |
| Lyon | 9 736 | 9 736 | Galaxie P3, retrait de 2 offres absentes de la grille |
| Nantes | 5 039 | 5 039 | grille Naolib 2026 uniquement |
| Aix-Marseille-Provence | 0 | 43 | statut public |
| Bordeaux Métropole | 0 | 95 | capacité positive, hors fourrière, champs statiques |
| Métropole Européenne de Lille | 0 | 12 | parcs relais ilévia |
| Strasbourg | 0 | 39 | lieux publiés par la collectivité |
| Montpellier | 0 | 28 | domaine public et tous usagers |
| Nice | 0 | 0 | 170 points de 2014 écartés |
| Caen | 0 | 462 | emplacements réservés, conformité positive, filtre PMR en vue voirie |
| Rouen Normandie | 0 | 9 | ouvrages dont Elbeuf |
| Angers | 0 | 18 | tous usagers |
| Le Havre | 0 | 100 | points intérieurs, accès à vérifier |
| Rennes | 19 | 19 | ouvrages publics, dalles et souterrains |
| Toulouse | 7 | 7 | parcs relais |
| Saint-Louis Agglomération | 0 | 28 | 11 communes |
| Ensemble | 56 373 | 57 207 | +834 |

Saint-Louis Agglomération comprend Village-Neuf (8), Saint-Louis (6), Kembs (3),
Sierentz (3), Bartenheim (2), Folgensbourg, Hagenthal-le-Haut, Hégenheim, Hésingue,
Rosenau et Schlierbach (1 chacun). L’[inventaire niçois](https://www.data.gouv.fr/datasets/cartographie-des-parkings-de-la-metropole)
est daté du 24 juin 2014. Les catalogues anciens, notamment à Saint-Louis, Rennes et
Toulouse, nécessitent une confirmation locale. Les dates de catalogue ne datent pas les tarifs.
Les nouvelles fiches municipales fournissent uniquement de l’inventaire. Aucun zéro tarifaire
n’est interprété comme une gratuité. Les identifiants locaux peuvent évoluer.

## Lecture du registre

Une ligne par identifiant. 872 conflits dont 823 à Paris, 47 à Lyon et 2 à Nantes.
Le champ checked indique une correspondance d’identifiant dans l’export contrôlé,
sans valider la vérité terrain. Le champ statusPublished décrit la déclaration de la source.
Pour les 40 identifiants OSM, interrogation groupée des nœuds et chemins publics.
Les géométries proviennent du lot initial. Le téléchargement du PBF complet a expiré.
Les noms et statuts OSM restent sous ODbL © contributeurs OpenStreetMap.

La colonne pairs donne des candidats de statut opposé selon la distance et les règles
de data-policy.js, sans prouver que les deux fiches représentent le même lieu.
852 fiches ont au moins un candidat (820 Paris et 32 Lyon). Pour 20 autres, la cause
historique n’a pas été reproduite. Aucun conflit n’est levé par absence de preuve.
Les candidats ne doivent pas être additionnés comme des conflits indépendants.

Les 429 expirations hors conflits ont toutes une correspondance officielle.
400 concernent la voirie parisienne, 28 les ouvrages parisiens et une Gerland à Lyon.
Impasse Bon Secours et avenue Edison sont passées en payant mixte sans montant vérifié.
Les 427 autres restent neutralisées. Les quatre correspondances Saemes parmi les
28 ouvrages expirés ne donnent pas de nouvelle période tarifaire vérifiable.
337 autres expirations sont déjà classées en conflit.
La colonne soon identifie les 89 échéances à 30 jours, dont deux également en conflit.
La grille Naolib couvre 2026. Vérifier les 43 fiches avant le 1er janvier 2027, heure de Paris.
Les 46 échéances parisiennes sont des limites de fraîcheur internes.
Les 1 392 lignes comprennent aussi trois identifiants absents et une grille lyonnaise modifiée.

## Exploitation

Les métadonnées et licences attendues figurent dans scripts/regions.json et scripts/licenses.json.
Le contrôle des sources produit des candidats indépendants et un rapport sans publier.
Les indisponibilités et changements de licence bloquent la promotion. Les anciennes copies
sont conservées sans prolonger leurs dates. En cas de panne d’un export pilote, le contrôle
des pilotes est interrompu, les compléments municipaux sont traités séparément.
Un contrôle sans --refresh évite les téléchargements municipaux si la date n’a pas changé.
Les dépôts de métadonnées peuvent être en retard. Faire régulièrement un contrôle forcé.
Comparer review.json et les identifiants avant toute promotion manuelle.
Le rapport porte sur les identifiants du lot publié. Il ne reconstitue pas les grilles
supprimées en amont et ne remplace pas un examen des nouvelles conditions d’accès.

## Deuxième collecte du 13 décembre, référence 1d8c8db

| Périmètre | Avant | Après | Sélection |
|---|---:|---:|---|
| Antibes | 0 | 13 | Classeur de la Ville, tous usagers et gratuité explicite. Codes 06005 et 06006 écartés. |
| Mont-Saint-Michel | 0 | 15 | Entrées accessibles à tous selon la source, P1 abonnés exclu. P2 uniquement avec le filtre PMR. |
| Saint-Brieuc | 0 | 287 | 328 points examinés. Signalisation verticale « Conforme-Bon » requise. Vue voirie et filtre PMR. |
| Ensemble des lots | 57 207 | 57 522 | 315 fiches supplémentaires, sans flux d’occupation. |

Source : Ville d’Antibes, disponible sur data.gouv.fr, mise à jour du 30/07/2026.
Le classeur XLSX fait foi sur le texte tronqué. Identifiants dérivés du nom et de
l’adresse, la colonne id étant vide. La limite interne de 180 jours tombe le 26 janvier
2027. Elle ne représente pas une date contractuelle. Les 13 déclarations officielles
portent le compteur statique à 16 avant rapprochement OSM. Aucune durée tarifaire
n’est extrapolée. Un désaccord détecté sur la carte peut suspendre une gratuité.
Les données PMR ne certifient pas l’accessibilité de tout le cheminement.
La collecte du catalogue Naolib n’a identifié que la grille 2026. Les contrôles
des trois pilotes ont été rejoués sur les exports déjà recueillis. Les 427 échéances
dépassées, 872 conflits et 89 alertes à 30 jours restent ouverts.

## Montants hors classement depuis 934d273

| Périmètre | Fiches avec montants avant → après | 1 h | 2 h | 3 h | 4 h | 24 h | Total |
|---|---:|---:|---:|---:|---:|---:|---:|
| Angers Loire Métropole | 0 → 17 sur 18 | 5 | 17 | 17 | 17 | 17 | 73 |
| Métropole Rouen Normandie | 0 → 9 sur 9 | 9 | 9 | 9 | 9 | 9 | 45 |

Décompte au 13 décembre 2026 avant rapprochement OSM. Les autres territoires sont inchangés.
Les champs tarif_1h à tarif_4h et tarif_24h sont retenus pour tous usagers,
avec indicateur payant et sans annotation info. Aucune interpolation. Les zéros sont écartés.
Les dates des catalogues (24 février et 3 novembre 2026 respectivement) ne datent pas les grilles.
Le retrait après 365 jours est une précaution interne. Un catalogue modifié à montants
identiques conserve la date initiale. Un changement de grille est signalé par identifiant.
Contrôle reproductible par durée dans le champ reference du rapport de
`node scripts/verify-data.js data 2026-12-13T00:00:00Z --json` (absent si zéro).

## Recontrôle des échéances du 13 décembre 2026 à partir de a95c249

Les exports de voirie et d’ouvrages de Paris, de Lyon Parc Auto et la grille Naolib
ont été téléchargés à nouveau. Les autres entrées du contrôle sont des copies locales.
Les 427 échéances hors conflit ont toutes une correspondance sans changement de profil
ni de limite de fraîcheur. Aucune réactivation. Paris compte 398 déclarations de
gratuité en voirie et 28 ouvrages payants expirés. Lyon conserve le cas de Gerland.

Les 46 limites parisiennes et les 43 échéances nantaises à 30 jours restent inchangées.
Deux de ces 89 fiches sont également en conflit. Le [catalogue de Nantes Métropole](https://data.nantesmetropole.fr/explore/dataset/244400404_parkings-publics-parcs-relais-nantes-metropole-tarification-horaire/)
et [data.gouv.fr](https://www.data.gouv.fr/datasets/tarifs-horaires-des-parkings-publics-et-parkings-relais-naolib-de-nantes-metropole)
indiquent 2026. Pour rejouer la collecte avec --inputs, enregistrer les métadonnées
JSON du producteur dans nantes-local.meta et celles de data.gouv.fr dans nantes-meta.json
(nantes.meta pour monitor.py). Un désaccord bloque la collecte. La construction du lot
exige le millésime courant en heure de Paris. La revue reste possible avant la bascule.

Les empreintes SHA-256 de conflict-profiles.json regroupent les identifiants par
profil officiel selon scripts/review.js. Elles couvrent 808 fiches de Paris, 23 de Lyon
et une de Nantes. Les 40 déclarations OSM sont contrôlées séparément. Les empreintes
servent de référence de changement à partir de ce contrôle. Elles ne valident aucun prix.
Les mettre à jour uniquement après examen du rapport review.json. La comparaison
des échéances avec le lot signale aussi l’avenue d’Italie à Paris (identifiant ancien
475402D20081015130634), déjà documentée comme payante dans le CSV. Le conflit reste ouvert.
Un essai hors publication retirant le montant de deux heures à Haluchère 1 a produit
une seule alerte de changement supplémentaire, sans levée de conflit.

## Extension municipale du 13 décembre 2026 depuis f1659c2

Fiches statiques distinctes par identifiant de source, hors Overpass. Les 56 points
ont des coordonnées distinctes. Le total passe de 57 522 à 57 578. Aucun prix,
aucune gratuité ni disponibilité ne sont déduits de ces inventaires.

| Commune | Avant | Après |
|---|---:|---:|
| Annecy | 0 | 11 |
| Soissons | 0 | 15 |
| Orléans | 0 | 16 |
| Fleury-les-Aubrais | 0 | 4 |
| Olivet | 0 | 2 |
| Saint-Jean-de-Braye | 0 | 2 |
| Saint-Jean-de-la-Ruelle | 0 | 2 |
| Saint-Jean-le-Blanc | 0 | 2 |
| La Chapelle-Saint-Mesmin | 0 | 1 |
| Saint-Cyr-en-Val | 0 | 1 |

Les liens, limites géographiques et licences figurent dans scripts/regions.json.
Annecy publie les parkings couverts tous usagers (27 mai 2026). Soissons publie
des points de stationnement (24 juin 2025), sans garantie d’accès actuel. Les
deux sites avenue de Reims sont distingués par adresse et coordonnées.
À Orléans Métropole, la requête limite les champs à l’inventaire et le traitement
écarte la dépose-minute. La date du catalogue peut changer indépendamment de
l’inventaire. Les identifiants locaux dépendent du nom et du code commune car
le champ id est vide et id_interne incomplet. Un changement de nom peut donc
nécessiter une vérification des favoris. Répartition contrôlée par codes INSEE
avec https://geo.api.gouv.fr/departements/45/communes?fields=nom,code.
L’export CSV des parcs relais de Rouen Normandie sans coordonnées est écarté.

## Voirie PMR du 13 décembre 2026 depuis 07c06fb

Le lot passe de 57 578 à 58 706 fiches par identifiant de source, hors Overpass.
Les 1 128 nouveaux points sont réservés au filtre PMR en vue détaillée. Un point
peut regrouper plusieurs places. La conformité complète et la disponibilité ne
sont pas établies. Aucun prix ni statut de gratuité ajouté.

| Commune | Fiches PMR de ces sources avant | Après |
|---|---:|---:|
| Cannes | 0 | 526 |
| Tours | 0 | 427 |
| Bayonne | 0 | 79 |
| Saint-Pierre-des-Corps | 0 | 43 |
| Fondettes | 0 | 43 |
| Joué-lès-Tours | 0 | 5 |
| Saint-Cyr-sur-Loire | 0 | 2 |
| Ballan-Miré | 0 | 1 |
| Saint-Avertin | 0 | 1 |
| Notre-Dame-d’Oé | 0 | 1 |

- Tours Métropole, 523 points sur 1 192. Largeur déclarée conforme, effectif positif,
  rue et commune renseignées, exclusion des observations et mentions de domaine privé.
  Une correction de coordonnées peut modifier l’identifiant dérivé du point.
- Cannes, 526 sur 555. Surface uniquement, nombre positif, sans observation.
  Quatre fiches à coordonnées partagées sont écartées sans fusion.
- Bayonne, 79 sur 786. Voirie communale avec panneau et marquage déclarés présents,
  sans non-conformité explicite ni commentaire, rue renseignée. Les champs de
  conformité peuvent être inconnus. Seul le fichier CNIG est utilisé.
- Les licences et ressources figurent dans scripts/regions.json. Les dates d’export
  ne datent pas les observations de terrain. Les zones de Cannes et Antibes se
  recouvrent, les deux inventaires peuvent être chargés simultanément.

La [grille de La Rochelle](https://www.data.gouv.fr/datasets/tarifs-des-parkings)
contient 639 lignes pour 11 identifiants. Les conditions horaires, jours fériés
et forfaits nécessitent une validation avant toute comparaison. Aucun import.

## La Rochelle et communes voisines depuis d9496a5

Contrôle du 13 décembre 2026 sur les deux CSV municipaux du 11 décembre.
58 706 → 58 724 fiches statiques hors Overpass. Nouvelles fiches par commune
selon les [codes INSEE](https://geo.api.gouv.fr/departements/17/communes?fields=nom,code).

| Commune | Avant | Après | Montants hors classement |
|---|---:|---:|---:|
| La Rochelle | 0 | 12 | 21 |
| Aytré | 0 | 1 | 0 |
| Lagord | 0 | 2 | 0 |
| Puilboreau | 0 | 2 | 0 |
| Saint-Rogatien | 0 | 1 | 0 |

Sur 19 lieux et 639 tranches pour 11 identifiants, exclusion de l’aire de camping-cars.
Jean Moulin, Encan 1, Encan 2, Vieux-Port Ouest, Maubec, Les Salines et Cacaud ont
chacun 3 montants positifs identiques dans les deux exports (2 h, 3 h, 4 h).
L’identifiant et le nom doivent correspondre. La grille de jour vaut uniquement
pour un séjour entièrement compris entre 8 h et 20 h. Aucun tarif de nuit, forfait,
zéro ou tarif dépendant du jour n’est repris. Verdun et Verdun (surface) restent
distincts. Les deux Verdun et Vieux-Port Sud ont des plages concurrentes.
Les données sont issues du même producteur et ne prouvent pas le prix sur place.

Le contrôle compare les licences, les dates des deux publications et les empreintes
SHA-256 des fichiers. Tout changement de contenu exige une revue. Une republication
identique ne renouvelle pas la limite interne de 365 jours. Pour le rejeu hors ligne
de scripts/monitor.py, fournir rochelle.meta et rochelle-rates.meta (catalogues)
avec rochelle.raw et rochelle-rates.raw (CSV). URL dans scripts/regions.json.

## Consolidation du 13 décembre 2026 depuis 4ec040e

58 724 → 59 679 fiches statiques. Sur 1 058 points PMR d’Orléans Métropole,
955 retenus. Les adresses ou communes absentes, coordonnées partagées, restrictions
datées et mentions de stationnement privé sont écartées. Seul le filtre PMR en
vue détaillée permet de les afficher. Les points ne certifient ni la conformité
ni un nombre de places. Les identifiants dépendent du code commune et des
coordonnées, une correction de position peut donc affecter un favori.

| Commune | Points de ce nouvel inventaire avant | Après |
|---|---:|---:|
| Orléans | 0 | 547 |
| Fleury-les-Aubrais | 0 | 85 |
| Saint-Jean-de-Braye | 0 | 52 |
| Ingré | 0 | 38 |
| Olivet | 0 | 38 |
| Chécy | 0 | 38 |
| Saint-Jean-de-la-Ruelle | 0 | 35 |
| Ormes | 0 | 31 |
| Saran | 0 | 26 |
| La Chapelle-Saint-Mesmin | 0 | 19 |
| Saint-Jean-le-Blanc | 0 | 15 |
| Semoy | 0 | 10 |
| Saint-Hilaire-Saint-Mesmin | 0 | 6 |
| Mardié | 0 | 5 |
| Saint-Pryvé-Saint-Mesmin | 0 | 5 |
| Saint-Denis-en-Val | 0 | 3 |
| Combleux | 0 | 1 |
| Marigny-les-Usages | 0 | 1 |

Contrôle reproductible par `node scripts/verify-data.js data 2026-12-13T12:00:00Z --json`.
Les dates sont groupées en heure de Paris. Les 45 échéances parisiennes et 43
nantaises du 1er janvier incluent un conflit nantais. Le 5 janvier, la dernière
échéance parisienne est aussi en conflit. Aucun renouvellement automatique.
Les contrôles simulent l’instant exact d’expiration de chaque fiche datée.

Le premier appel GPS conserve le réglage standard. Si la précision annoncée dépasse
100 m, une nouvelle demande explicite sollicite une position haute précision sans
réutiliser la précédente. Le gain réel dépend de l’appareil. Le cache mémoire
reste limité à 36 entrées, une lecture ne prolonge pas leur date de validité.
