# Attribution des données statiques ParkLibre

La base dérivée ParkLibre située dans `data/` est mise à disposition sous
[Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
Les droits sur les données et le code de l’application suivent leurs conditions respectives.

- © les contributeurs [OpenStreetMap](https://www.openstreetmap.org/copyright), extraits [Geofabrik](https://download.geofabrik.de/europe/france.html), ODbL 1.0.
- Ville de Paris, Direction de la Voirie et des Déplacements, [stationnement en ouvrage](https://opendata.paris.fr/explore/dataset/stationnement-en-ouvrage/) et [voirie](https://opendata.paris.fr/explore/dataset/stationnement-voie-publique-emplacements/), ODbL 1.0.
- Métropole de Lyon, [inventaire](https://www.data.gouv.fr/datasets/parkings-de-la-metropole-de-lyon), [ouvrages LPA](https://www.data.gouv.fr/datasets/parkings-lyon-parc-auto-de-la-metropole-de-lyon-v2) et [accès LPA](https://www.data.gouv.fr/datasets/acces-des-parkings-lyon-parc-auto-de-la-metropole-de-lyon), [Licence Ouverte 2.0](https://www.etalab.gouv.fr/licence-ouverte-open-licence/).
- Nantes Métropole, [ouvrages](https://www.data.gouv.fr/datasets/parkings-publics-naolib-de-la-ville-de-nantes), [parcs relais](https://www.data.gouv.fr/datasets/parkings-relais-naolib-de-nantes-metropole) et [grilles Naolib](https://www.data.gouv.fr/datasets/tarifs-horaires-des-parkings-publics-et-parkings-relais-naolib-de-nantes-metropole), Licence Ouverte 2.0.

Le manifeste JSON indique les URLs collectées, l’horodatage des extraits OSM, la période Naolib et la date de constitution du lot. Les dates métier des fiches officielles figurent champ par champ lorsqu’elles sont disponibles. La collecte sélectionne les objets de stationnement et transforme les coordonnées, schémas et tarifs selon les règles documentées dans le projet.

## Compléments municipaux du 12 décembre 2026

- [Rennes Métropole, parkings](https://www.data.gouv.fr/datasets/parkings-sur-le-territoire-de-rennes-metropole), ODbL 1.0.
- [Toulouse Métropole, parkings relais](https://www.data.gouv.fr/datasets/parkings-relais-toulouse-metropole), Licence Ouverte 2.0.

Les URL GeoJSON et empreintes SHA-256 des fichiers sources sont dans data/municipal.json.
Cette sélection statique est comprise dans la base dérivée ODbL. La date de collecte ne garantit pas la date de mise à jour des fiches.

## Inventaires du 13 décembre 2026

- [Métropole Aix-Marseille-Provence](https://www.data.gouv.fr/datasets/parkings-de-competence-metropolitaine) · [Licence Ouverte 2.0](https://www.data.gouv.fr/api/1/datasets/63db7fbf54d78e7b9940440e/)
- [Bordeaux Métropole](https://datahub.bordeaux-metropole.fr/explore/dataset/st_park_p/) · [Licence Ouverte](https://datahub.bordeaux-metropole.fr/api/explore/v2.1/catalog/datasets/st_park_p)
- [Métropole Européenne de Lille](https://www.data.gouv.fr/datasets/ilevia-parking-relais-2) · [Licence Ouverte 2.0](https://www.data.gouv.fr/api/1/datasets/665fe7424247f7f1529fc8f9/)
- [Montpellier Méditerranée Métropole](https://www.data.gouv.fr/datasets/parkings-en-ouvrage-de-montpellier) · [ODbL 1.0](https://www.data.gouv.fr/api/1/datasets/5f3f9612a0ca851af8d8aef0/)
- [Angers Loire Métropole](https://www.data.gouv.fr/datasets/angers-stationnement) · [ODbL 1.0](https://www.data.gouv.fr/api/1/datasets/5e7eccbe514104d031fbf416/)
- [Saint-Louis Agglomération](https://www.data.gouv.fr/datasets/sla-parkings-publics-communautaires) · [Licence Ouverte 2.0](https://www.data.gouv.fr/api/1/datasets/64c4590a400adc31d72acfea/)
- [Ville de Caen](https://www.data.gouv.fr/datasets/localisation-des-places-de-stationnement-reservees-pmr-voirie-ville-de-caen) · [Licence Ouverte 2.0](https://www.data.gouv.fr/api/1/datasets/6b0a1afd8898a9911f829415/)
- [Ville du Havre](https://www.data.gouv.fr/datasets/parcs-de-stationnement-2) · [Licence ODbL](https://data.lehavreseinemetropole.fr/api/v1/datas/16)
- [Eurométropole de Strasbourg](https://data.strasbourg.eu/explore/dataset/parkings/) · [Licence Ouverte (Etalab)](https://data.strasbourg.eu/api/explore/v2.1/catalog/datasets/parkings)
- [Métropole Rouen Normandie](https://data.metropole-rouen-normandie.fr/explore/dataset/parkings-en-ouvrage-metropole-rouen-normandie/) · [Licence Ouverte v2.0](https://data.metropole-rouen-normandie.fr/api/explore/v2.1/catalog/datasets/parkings-en-ouvrage-metropole-rouen-normandie)

Les fiches de licence et les URL d’export sont référencées dans scripts/regions.json.
La licence ODbL du Havre figure dans le champ licence de la fiche du producteur.
Coordonnées du Havre dérivées des polygones EPSG:3950. Aucun prix ni flux de disponibilité
dans ces compléments. Les extraits sont inclus sous data/regions dans l’archive ODbL.

## Compléments du 13 décembre 2026, deuxième collecte

- [Ville d’Antibes](https://www.data.gouv.fr/datasets/parkings-gratuits-a-antibes-juan-les-pins) · Licence Ouverte 2.0. Source : Ville d’Antibes, disponible sur data.gouv.fr, mise à jour du 30/07/2026. Gratuité publiée pour tous, à vérifier sur place.
- [Établissement public national du Mont-Saint-Michel](https://www.data.gouv.fr/datasets/parkings-du-mont-saint-michel-etablissement-public-national-du-mont-saint-michel) · Licence Ouverte 2.0. Syndicat mixte Atoumod, informations de l’Établissement public national du Mont-Saint-Michel. Les points indiquent les entrées, certaines sont réservées.
- [Ville de Saint-Brieuc](https://www.data.gouv.fr/datasets/places-de-parking-pmr-de-la-ville-de-saint-brieuc) · Licence Ouverte. Ville de Saint-Brieuc, emplacements réservés PMR. Les relevés peuvent être anciens. Vérifier la signalisation.

Angers et Rouen conservent leurs fichiers et attributions distincts. Les montants positifs par durée sont extraits des exports ci-dessus, sans garantie de validité tarifaire. Les durées sont converties en minutes. Voir les critères dans audit/README.md.

- [Ville d'Annecy](https://www.data.gouv.fr/datasets/lieux-de-stationnement-parkings-couverts-payants-ville-dannecy) · [Licence Ouverte 2.0](https://www.data.gouv.fr/api/1/datasets/6a16f215e6c3b59bbab4517f/). Inventaire du 2026-05-27. Parkings couverts, sans grille tarifaire.

- [Ville de Soissons](https://www.data.gouv.fr/datasets/localisation-des-parkings-poche-de-stationnement-sur-la-ville-de-soissons) · [Licence Ouverte 2.0](https://www.data.gouv.fr/api/1/datasets/685a99132361b9e7e32098cf/). Inventaire du 2025-06-24. Accès à vérifier sur place.

- [Orléans Métropole](https://data.orleans-metropole.fr/explore/dataset/om-mobilite-parcs-stationnement/) · [Licence Ouverte 2.0](https://data.orleans-metropole.fr/api/explore/v2.1/catalog/datasets/om-mobilite-parcs-stationnement). Parcs et parcs relais, hors dépose-minute. Champs statiques uniquement.

- [Tours Métropole Val de Loire](https://www.data.gouv.fr/datasets/stationnement-pmr-tours-metropole-val-de-loire) · PMR · Licence Ouverte 2.0 · 2026-12-09.

- [Ville de Bayonne](https://www.data.gouv.fr/datasets/stationnement-pmr-selon-le-standard-cnig-accessibilite-bayonne) · PMR · Licence Ouverte 2.0 · 2026-12-09.

- [Mairie de Cannes](https://www.data.gouv.fr/datasets/places-de-stationnement-pmr-2) · PMR · Licence Ouverte 2.0 · 2026-12-01.

- Ville de La Rochelle · Licence Ouverte (fr-lo) · 11 décembre 2026.
  [Inventaire](https://www.data.gouv.fr/datasets/lieux-de-stationnement-sur-la-rochelle)
  et [tarifs](https://www.data.gouv.fr/datasets/tarifs-des-parkings).
  Jointure sur identifiant et nom, exclusion des camping-cars, sélection de trois durées de jour.

- [Orléans Métropole · places réservées PMR](https://www.data.gouv.fr/datasets/places-de-stationnement-pmr-orleans-metropole) · Licence Ouverte 2.0 · 12 décembre 2026.

- [Département de l'Aude](https://www.data.gouv.fr/datasets/aires-de-covoiturage-dans-laude) · Aires de covoiturage · Licence Ouverte 2.0 · 2026-12-12.

- [Direction Départementale des Territoires de Loir-et-Cher](https://www.data.gouv.fr/datasets/aires-de-covoiturage-en-loir-et-cher) · Aires de covoiturage · Licence Ouverte 2.0 · 2026-01-13.

- [Département de l'Hérault](https://www.data.gouv.fr/datasets/aires-de-covoiturage-dans-lherault) · Aires de covoiturage · Licence Ouverte 2.0 · 2026-12-12.

- [Conseil départemental de la Haute-Garonne](https://www.data.gouv.fr/datasets/les-aires-de-covoiturage-en-haute-garonne) · Aires de covoiturage · Licence Ouverte 2.0 · 2026-12-12.

[Jours fériés en France](https://www.data.gouv.fr/datasets/jours-feries-en-france), Licence Ouverte 2.0. [Calendrier métropolitain](https://calendrier.api.gouv.fr/jours-feries/metropole.json), extrait le 13 décembre 2026 pour 2026–2027.

[Département des Côtes d'Armor](https://www.data.gouv.fr/datasets/aires-de-covoiturage-des-cotes-darmor) · Aires de covoiturage · Licence Ouverte 2.0 · extraction du 13 décembre 2026.

Nice · [Base nationale des lieux de stationnement](https://www.data.gouv.fr/datasets/base-nationale-des-lieux-de-stationnement), Point d’accès national transport.data.gouv.fr, ODbL 1.0. Sélection de six noms, identifiants et positions de la ressource du 17 septembre 2025, extraite le 13 décembre 2026.

- [Bordeaux Métropole, exemples de février 2026](https://datahub.bordeaux-metropole.fr/explore/dataset/parkings-tarifs-2026-fevrier/) · Licence Ouverte · consultation du 13 décembre 2026.
- [Ville de Paris, emprises de stationnement](https://opendata.paris.fr/explore/dataset/stationnement-sur-voie-publique-emprises/) · ODbL 1.0 · mesures dérivées dans le rapport de contrôle, le 13 décembre 2026.
