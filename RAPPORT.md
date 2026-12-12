# ParkLibre V0.7.4 DATA — rapport de livraison

## Périmètre

La version reprend le code et les ressources visuelles de la V0.7.3 au commit `79b26201b2d49687d9830f43804591be24952c92`. La carte, ses filtres, la recherche d’adresses, les itinéraires, les favoris, le comparateur et les panneaux existants restent intégrés à l’application. Les nouvelles informations de source s’affichent dans les panneaux actuels.

Le pilote utilise trois rectangles de recherche. Ils comprennent les villes et des communes proches. Une marge d’extraction permet aux recherches de traverser le bord du rectangle sans perdre les parkings à portée. Le choix du mode repose sur le centre réel de la carte. En dehors des rectangles, le mode historique V0.7.3 conserve la recherche Overpass avec une indication visible. Les trois périmètres et la marge se trouvent dans `scripts/cities.json`.

## Collecte et distribution

- **Paris** — 125 fiches officielles en ouvrage, dont 84 marquées tous publics dans le jeu, et 24 530 enregistrements filtrés dans l’export de voirie avant exclusion des régimes réservés. La liste d’accès des ouvrages utilise les points Lambert-93 publiés lorsqu’ils sont alignés avec les identifiants. Le mode d’accès reste à vérifier lorsque le jeu ne le précise pas. [En ouvrage](https://opendata.paris.fr/explore/dataset/stationnement-en-ouvrage/) · [Voirie](https://opendata.paris.fr/explore/dataset/stationnement-voie-publique-emplacements/)
- **Lyon** — 1 047 lignes d’inventaire, 37 ouvrages LPA et 74 accès dans les exports. Le champ `idparking` est réutilisé sur plusieurs objets distincts. L’identifiant ParkLibre de l’inventaire est construit avec le `gid` unique observé. Les identifiants LPA et les références croisées sont conservés. [Inventaire](https://www.data.gouv.fr/datasets/parkings-de-la-metropole-de-lyon) · [Ouvrages LPA](https://www.data.gouv.fr/datasets/parkings-lyon-parc-auto-de-la-metropole-de-lyon-v2) · [Accès LPA](https://www.data.gouv.fr/datasets/acces-des-parkings-lyon-parc-auto-de-la-metropole-de-lyon)
- **Nantes** — 27 ouvrages, 60 parcs relais et 48 lignes de tarifs. L’année explicite de la grille provient de la fiche du producteur. Le rapprochement tarifaire par nom normalisé exige une correspondance unique dans les deux exports. Les grilles jour/nuit et les conditions propres aux parcs relais figurent sur les fiches lorsqu’elles sont disponibles. [Ouvrages](https://www.data.gouv.fr/datasets/parkings-publics-naolib-de-la-ville-de-nantes) · [Parcs relais](https://www.data.gouv.fr/datasets/parkings-relais-naolib-de-nantes-metropole) · [Tarifs](https://www.data.gouv.fr/datasets/tarifs-horaires-des-parkings-publics-et-parkings-relais-naolib-de-nantes-metropole)
- **OSM** — Extraits Geofabrik Île-de-France, Rhône-Alpes et Pays de la Loire, portant l’horodatage de réplication **9 décembre 2026 à 21 h 20 min 55 s UTC**. L’extraction conserve les objets de parking et les voies possédant des tags de stationnement compatibles avec le lecteur V0.7.3. Les accès OSM rapprochés sont conservés avec leur propre identifiant et leurs restrictions, lorsque le lien est explicite ou la géométrie l’associe à un seul parc. [Geofabrik](https://download.geofabrik.de/europe/france.html) · [OpenStreetMap](https://www.openstreetmap.org/copyright)

Le collecteur contrôle les tailles, les schémas et la présence de l’horodatage Geofabrik. Le constructeur vérifie la couverture par rapport au lot précédent, refuse les régressions de volume importantes et met en place le nouveau répertoire après génération complète. La distribution sépare parkings et voirie en cellules de **0,02°** et **0,01°**. Chaque nom de fichier dérive du contenu. Le navigateur télécharge uniquement les cellules à proximité, déduplique les tronçons et calcule le point le plus proche sur leurs géométries. Le manifeste permet de valider les fichiers, leur version et les sources. La base complète peut être téléchargée en ZIP ODbL depuis l’application.

## Tarifs, accès et favoris

Le filtre **Gratuits** requiert une gratuité officielle explicite, applicable, datée et sans conflit ouvert. Une correspondance forte exige une référence commune et un recoupement géographique ou nominal. Lorsque l’identité reste plausible, les fiches restent distinctes et une gratuité en conflit est suspendue. La décision s’applique aussi au comparateur, aux infobulles et aux favoris. Le registre de conflits persiste lorsque des objets disparaissent des exports. Une confirmation officielle sur une correspondance forte peut lever un conflit quand les preuves courantes permettent de le trancher.

Une durée gratuite ou un tarif réservé à un profil reste lié à ses conditions. Le comparateur évite de déduire un prix d’une information partielle. À Nantes, les prix jour et nuit sont indiqués séparément. Le comparateur utilise un prix Nantes seulement lorsque les montants publiés coïncident et que l’accès est sans contrôle déclaré. Les offres LPA aux règles multiples sont lisibles sur la fiche. Une gratuité lyonnaise classée comme telle dans l’inventaire, sans date de vérification métier au niveau de la fiche, est signalée comme à vérifier. Les durées de prudence utilisées pour les tarifs datés sont de 365 jours pour la grille horaire Paris et de 180 jours pour les offres LPA et la gratuité de voirie parisienne. Ce sont des règles ParkLibre. Nantes applique l’échéance de l’année déclarée par la source. Une panne n’étend aucune de ces durées.

Les entrées piétonnes et véhicules sont distinctes. Lorsqu’une entrée véhicules est confirmée, la fiche propose son point d’itinéraire. Le lien générique garde le point du parking en l’absence d’une entrée véhicules confirmée. Les identifiants Paris et OSM utilisés dans la V0.7.3 sont conservés lorsqu’ils existent encore. Les anciennes références de voirie Paris et les rapprochements certains sont résolus par alias. Un favori dont la référence a disparu reste consultable avec un état « à vérifier ».

## Mesures du pilote

Version des lots `7f7f984dee19f7da7182`. Les données sont réelles et les mesures portent sur les exports du pilote. Un objet de voirie représente un emplacement officiel ou un tracé OSM. Les deux unités ne s’additionnent pas comme nombre de places physiques. Un parking OSM et une fiche officielle peuvent représenter le même lieu lorsqu’une correspondance reste ambiguë.

| Secteur | Parkings, dont officiels | Objets de voirie, dont officiels | Accès conservés | Fiches en conflit, dont parkings | Gratuités confirmées |
|---|---:|---:|---:|---:|---:|
| Paris | 5 021, dont 84 | 36 551, dont 24 026 | 269 | 823, dont 1 | 3 |
| Lyon | 5 978, dont 982 | 3 753, dont 0 | 146 | 47, dont 47 | 0 |
| Nantes | 2 522, dont 87 | 2 517, dont 0 | 33 | 2, dont 2 | 0 |

Les **872 fiches en conflit** sont des signalements calculés. Ce total compte des fiches, éventuellement plusieurs pour un même lieu. Les **3 gratuités confirmées** sont des fiches de voirie à Paris. Le filtre strict laisse de côté les gratuités OSM et celles dont le jeu officiel fournit un statut sans date ou conditions vérifiables. La complétude par rapport aux places physiques n’a pas de référence exhaustive sur ces périmètres.

- **Collecte des fichiers d’entrée** — 1 251 456 420 octets de PBF, soit environ 1,25 Go, plus les fichiers officiels. Les extraits ont été récupérés par plages contrôlées dans l’environnement de test. Le temps de transfert total dépend du réseau. La lecture, l’extraction et la préparation à partir de ces fichiers locaux ont duré **4 min 03 s**. La construction des lots a duré **15,7 s** sur le même environnement.
- **Stockage** — **21 860 850 octets** pour le manifeste, les registres et **2 518 fichiers de lot uniques**. La plus grosse cellule fait **232 665 octets** en JSON brut. Le ZIP redistribuable de la base fait **3 605 881 octets**. Les PBF ne sont pas inclus dans le site.
- **Coût** — Aucun jeu payant ni service de calcul facturé n’a été utilisé pour cette livraison. À raison d’une collecte par semaine et d’extraits de même taille, le trafic de collecte PBF projeté est d’environ **5,4 Go par mois**. Le coût d’exploitation GitHub n’a pas été mesuré. Il dépend des règles du dépôt, de la conservation des artefacts, des minutes utilisées et du trafic Pages. GitHub documente notamment une limite de site publié de 1 Go et une limite indicative de bande passante de 100 Go par mois. [Limites Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) · [Facturation Actions](https://docs.github.com/en/billing/concepts/product-billing/github-actions)

### Mesures dans Chromium

Un lancement initial à Paris puis des déplacements vers Lyon et Nantes, sur un serveur HTTP local sous un sous-chemin de type Pages. Latence de l’action jusqu’à l’affichage des données. Les tailles gzip correspondent aux réponses JSON du serveur de test. Le manifeste est déjà en cache pour Lyon et Nantes. Les fonds de carte et services externes étaient interceptés. Ces chiffres ne mesurent pas la latence de GitHub Pages ou d’un réseau mobile.

| Centre | Données visibles | Requêtes de données | JSON brut | Transfert gzip | Temps |
|---|---:|---:|---:|---:|---:|
| Paris | 162 parkings / 132 objets de voirie | 44 | 1 310 485 o | 192 310 o | 1 526 ms |
| Lyon | 322 parkings / 85 objets de voirie | 46 | 613 498 o | 125 076 o | 1 266 ms |
| Nantes | 346 parkings / 240 objets de voirie | 44 | 805 541 o | 152 302 o | 1 239 ms |

## Vérifications et exploitation

- Les six tests unitaires couvrent la priorité officielle, la contradiction résolue ou ambiguë, la conservation de deux accès, la persistance d’un conflit, l’expiration, les prix officiels divergents et la géométrie.
- La validation intégrale vérifie l’empreinte de chaque lot, l’identité des objets dupliqués entre cellules, leurs coordonnées et l’absence de gratuité dans les fiches en conflit.
- Un export Naolib volontairement tronqué dans un test a fait échouer la construction avant la création d’un nouveau lot. L’empreinte du manifeste en service est restée identique.
- Chromium a validé le déplacement sur les trois centres, le filtrage, la recherche d’adresse avec réponse simulée, l’ouverture des itinéraires, les favoris, la migration d’une référence réelle de voirie Paris, la vue des proches, le comparateur et la largeur mobile. Une panne du manifeste, simulée avec puis sans cache, a conservé le mode pilote. Les consultations testées des pilotes ont émis **zéro requête Overpass**. Un déplacement à Toulouse a déclenché le mode historique et une requête Overpass interceptée.
- GitHub Actions est livré avec un calendrier hebdomadaire, un lot précédent restauré depuis les artefacts et un déploiement soumis à une action ou configuration explicite. Le workflow GitHub hébergé et son déploiement n’ont pas été exécutés pendant cette livraison. La collecte et la construction ont été validées localement. Voir [les instructions d’installation](README.md).

Les attributions, les licences et le téléchargement redistribuable sont disponibles depuis la [page Sources](sources.html) et [DATA-LICENSE.md](DATA-LICENSE.md).
