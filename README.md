# ParkLibre V0.8 BÊTA — France Data Premium

Branche de travail issue de `138270f`. Aucune publication automatique. La documentation
V0.7.7 ci-dessous décrit la référence historique. Ne pas utiliser ses instructions de
publication pour cette bêta.

## Vérification de la bêta

Depuis la racine, avec Node 22 ou supérieur et Python 3.

```sh
python scripts/check-csp.py
node tests/policy.test.js
node scripts/verify-data.js data 2026-12-12T00:00:00Z --json
bash scripts/stage-site.sh data /tmp/parklibre-beta
```

Le répertoire de destination doit être nouveau. Pour contrôler le lot à la date courante,
utiliser `node scripts/verify-data.js data --json`. La sortie standard est le rapport JSON.
Les alertes de validité à 7 et 30 jours sont écrites sur la sortie d’erreur. Une fiche
avec plusieurs offres conditionnelles pour une durée compte une seule fois dans cette
colonne. Les compteurs portent sur les identifiants du lot avant filtrage géographique.
Ils ne mesurent ni les places physiques ni la couverture réelle de la France.

Au 12 décembre 2026, sur les 56 347 objets des trois pilotes, la règle de classement à
une heure retient 56 fiches à Paris, aucune à Lyon et Nantes. À Nantes, 42 fiches
présentent une offre conditionnelle pour une heure. Les échéances de 46 fiches à Paris
et 43 à Nantes interviennent dans les 30 jours. Les échéances calculées par ParkLibre
ne constituent pas des dates contractuelles de fin de validité des exploitants.

## Inventaires locaux complémentaires

La [BNLS](https://www.data.gouv.fr/api/1/datasets/5ea1add4a5a7dac3af82310a/)
est déclarée obsolète par son éditeur et reste exclue. Les deux inventaires partiels
du 12 décembre 2026 complètent Overpass sans remplacer la voirie. Leurs 26 fiches
ne fournissent aucun prix ni aucune confirmation de gratuité. Les identifiants de
source sont conservés avec un préfixe territorial. Des doublons OSM restent possibles.

Le renouvellement de ces deux extraits est manuel. Télécharger les deux URL indiquées
dans `data/municipal.json` sous les noms `rennes.geojson` et `toulouse.geojson` dans
un dossier de travail. Exécuter `python scripts/municipal.py DOSSIER > candidat.json`.
Contrôler les licences, la date, les retraits, les capacités et les changements
d’identifiant avant de remplacer le fichier du dépôt. Actualiser les attributions.
Le paquet du site et son archive ODbL incluent ce complément. Le lot hebdomadaire
des trois pilotes reste indépendant.

## Limites de validation

Les tests navigateur locaux interceptent les services externes. Leurs durées de chargement
ne mesurent pas la production. Tester sur appareils physiques avant publication.
La branche distante `v08` suit un autre développement et reste indépendante.

---

# ParkLibre V0.7.7 FINAL STABLE

Cette version conserve le design MOBILE PREMIUM de la V0.7.6 et les lots statiques pour Paris, Lyon et Nantes. Le reste de la couverture conserve les consultations Overpass, signalées sur la carte. Les données incluses proviennent des publications ouvertes listées dans le manifeste. Le [rapport](RAPPORT.md) décrit les mesures, le rapprochement et les limites observées.

Le filtre **Gratuits** regroupe les gratuités officielles confirmées et les déclarations OSM à vérifier. Les filtres dédiés permettent de distinguer les deux. Les tarifs inconnus et les conflits restent identifiés. Le comparateur affiche les montants officiels sous conditions dans une section distincte du classement.

Une cellule indisponible laisse les autres cellules consultables. Le navigateur peut réutiliser une cellule déjà téléchargée qui porte exactement la même empreinte. Les secteurs complets enregistrés restent utilisables pendant 24 heures. La couverture partielle est signalée dans la carte et les vues de résultats.

## Lancer localement

Décompresser l’archive, ouvrir un terminal dans le dossier contenant `index.html`, puis exécuter `python3 -m http.server 8000`. Ouvrir `http://localhost:8000/`. Le serveur local est nécessaire pour les requêtes vers les lots. Les lots sont inclus, donc la carte pilote peut consulter les données sans exécuter le collecteur. Le fond de carte, la recherche d’adresse et les zones historiques utilisent des services distants. Après une première visite en HTTPS ou sur localhost, le navigateur peut rouvrir l’interface hors connexion et afficher les secteurs déjà sauvegardés.

## Emporter un secteur

Depuis une page HTTPS ou localhost, attendre la fin du chargement. Dans Réglages, choisir **Télécharger le plan IGN du secteur**. Une requête WFS autour du centre arrondi enregistre les tronçons BD TOPO pour 24 h dans ce navigateur. Un seul extrait est conservé, plafonné à 2 400 voies sur un rectangle de 0,024° × 0,016°. La couverture peut être partielle et le téléchargement dépend du service IGN et du quota du navigateur. Les tuiles des fournisseurs du plan et du satellite ne sont pas collectées. Le bouton **Effacer le plan IGN** supprime cet extrait.

Recharger hors connexion dans le même onglet pour retrouver le zoom et les résultats du dernier secteur complet. L’onglet retient les identifiants publics, l’heure, le zoom et la clé de secteur arrondie. Ces informations peuvent révéler le quartier consulté. Le point GPS précis n’est pas enregistré. Les distances sont recalculées depuis le centre arrondi. Sans état d’onglet compatible, la carte revient au dernier secteur disponible et recalcule la sélection. Les tarifs des copies restent à vérifier.

Hors pilote, le zoom 14 peut réutiliser une réponse détaillée de moins de cinq minutes du même secteur. L’actualisation manuelle renouvelle les données sans prolonger la durée de vie de l’ancienne réponse.

## Valider, publier ou revenir à la V0.7.6

La branche `v077` produit un artefact de validation. Les workflows de cette branche ne disposent d'aucun droit Pages. Le dépôt a été observé en mode **Deploy from a branch → main / (root)**. Tant que ce réglage est actif, une mise à jour de `main` est une mise en ligne.

1. Garder `main` sur la V0.7.6 pendant la revue. Vérifier la réussite de **ParkLibre validation** pour le SHA exact de la branche `v077` et télécharger l'artefact `parklibre-site` de ce run. En local, produire le même paquet depuis la racine avec `bash scripts/stage-site.sh data /tmp/parklibre-site-v077`.
2. Servir ce répertoire en HTTP local sous un sous-chemin de type Pages. Vérifier un parcours Paris, Nantes, Lyon, puis une commune hors pilote, le rechargement hors connexion après installation du cache, et le comportement avec plusieurs cellules bloquées. Vérifier le manifeste, la version affichée et le ZIP avant d'approuver le SHA.
3. Avant toute écriture de production, obtenir une autorisation explicite. Pour conserver le mode depuis la branche, traiter la mise à jour autorisée de `main` comme la publication elle-même. Pour séparer fusion et publication, configurer au préalable un processus Pages distinct, avec approbation de l'environnement `github-pages` et publication de l'artefact du SHA approuvé. Vérifier la page et la version du manifeste après publication.
4. Si un retour est nécessaire, identifier le dernier SHA public V0.7.6. La référence validée est `dbd9696569ec55083af3dfb9ebae20997a421426`. En mode depuis la branche, préparer un nouveau commit de restauration à partir de cet arbre dans une branche de retour et le soumettre à approbation. Vérifier que le diff de contenu face à cet arbre est vide, puis utiliser le même processus de publication autorisé. En mode artefact, soumettre une archive de cet arbre au circuit d'approbation. Dans les deux cas, vérifier le titre et l'empreinte du HTML public. Conserver l'historique Git.
5. Les clients qui ont installé la V0.7.7 consultent le serveur en priorité et récupèrent la V0.7.6 au prochain chargement connecté. Si le retrait des caches hors connexion de la V0.7.7 est nécessaire, distribuer au même chemin `sw.js` un worker de retrait séparément approuvé, qui supprime uniquement les caches ParkLibre puis se désenregistre. Vérifier cette étape avec un profil ayant visité la V0.7.7.

**ParkLibre DATA** continue à préparer un lot chaque mardi à 04 h 37 UTC sur la branche par défaut. Il produit les artefacts `parklibre-data` et `parklibre-site`. Conserver une copie du dernier lot validé pour restaurer le registre de conflits après expiration des artefacts.

## Reproduire une collecte

Depuis la racine, avec Python 3.12 et Node.js 22 ou supérieur. Sous Linux, exécuter les commandes suivantes.

```sh
python3 -m venv .venv
. .venv/bin/activate
pip install -r scripts/requirements.txt
python scripts/check-csp.py
node tests/policy.test.js
python scripts/collect.py .collecte
node scripts/build-data.js .collecte data-candidate data
node scripts/verify-data.js data-candidate
python scripts/export-data.py data-candidate
```

Le constructeur exige que la destination soit nouvelle. Il construit dans un répertoire temporaire puis le renomme après validation. Pour une installation locale, conserver une sauvegarde de `data/` et remplacer le dossier par `data-candidate/` une fois les vérifications terminées. Pour un test navigateur, installer Playwright et Chromium dans l’environnement de test, puis exécuter `CHROMIUM=/chemin/vers/chromium node tests/browser.test.cjs`. L’exécutable par défaut est `/usr/bin/chromium`.

Après une modification volontaire du script ou du style intégré à `index.html`, exécuter `python scripts/check-csp.py --write` pour remettre à jour l’empreinte de la politique de sécurité du contenu.

## Sources et licences

Voir [la page Sources](sources.html), [les attributions de la base](DATA-LICENSE.md) et [le manifeste](data/manifest.json). Les bibliothèques conservées dans `vendor/` ont leurs propres [notices](vendor/LICENSES.txt).

Pour tester les formats mobiles avec le serveur local en marche, lancer `node tests/mobile.cjs` puis `WEBKIT=1 node tests/mobile.cjs` avec les navigateurs Playwright installés.
### Nouvel onglet hors connexion

Avec Playwright, Chromium et WebKit installés, exécuter `node tests/offline-tabs.cjs` depuis la racine. Le test démarre un serveur local sous `/Parklibre/`, charge Lyon, attend la fin des écritures des cellules, arrête le serveur, recharge la page et ouvre un nouvel onglet. Il vérifie le secteur, les résultats, l’absence de coordonnées GPS actives, puis la reconnexion des deux onglets. Il couvre aussi les paramètres d’URL et une réponse HTTP 503.

Pour interrompre les connexions acceptées, utiliser `RESET_SOCKETS=1` (TCP RST) ou `RESET_SOCKETS=fin` (fermeture sans réponse). `WEBKIT_OUTAGES=30` répète le parcours dans 30 profils WebKit indépendants. Chaque échec compte dans le résultat.

Une première visite en ligne doit avoir installé le service worker. La copie de secours contient le code et les styles de l’application. Les secteurs restent soumis aux règles de conservation existantes. Les fonds de carte externes ne sont pas téléchargés pour un usage hors connexion.

Pour reproduire la coupure sans réponse avec 50 profils WebKit, exécuter `RESET_SOCKETS=fin WEBKIT_OUTAGES=50 node tests/offline-tabs.cjs`. Un parcours Chromium précède les 50 essais WebKit. Les validations GitHub exécutent une série courte de trois essais WebKit par scénario.

Après chargement de cellules, le service worker privilégie pendant dix secondes la copie autonome pour les navigations vers la carte. Cela évite de rouvrir des connexions pendant le démarrage du nouvel onglet. La première vérification de connexion arrive deux secondes après le démarrage local. Une reconnexion confirmée redonne immédiatement la priorité au réseau et empêche le chargement des cellules de redéclencher le démarrage local pendant dix secondes. Un rechargement rapide avec réseau peut donc afficher brièvement la mention « Hors connexion ».
