# ParkLibre V0.8 PREMIUM

## Retrouver ma voiture

À l’arrêt, ouvre **Voiture** et choisis le GPS. Vérifie la précision annoncée et confirme. Sans GPS, zoome sur ta place, centre la carte dessus, puis choisis **Voiture → Utiliser le centre de la carte**. Un seul repère est conservé. Son remplacement et sa suppression demandent confirmation.

Pour revenir à la place, touche **Voiture → Retrouver ma voiture**. Pour connaître la distance à vol d’oiseau, actualise d’abord ta position avec le bouton GPS sur la carte. Pour un trajet à pied, sélectionne **Apple Plans** ou **Google Maps**. Le service choisi reçoit les coordonnées de la place à l’ouverture. Aucun suivi continu. Hors connexion, le repère reste accessible après mise en cache de l’application. Pour voir les rues, télécharge le plan IGN du secteur à l’avance.

Dans **Voiture**, ajoute un mémo de 160 caractères maximum et indique la durée totale en minutes depuis l’enregistrement de la place. Enregistre ces réglages. Le décompte est recalculé à la réouverture. Une alerte visuelle apparaît dans la fiche pendant les dix dernières minutes puis à expiration. Aucune notification sur écran verrouillé. Efface la durée puis enregistre pour désactiver le minuteur. Remplacer ou supprimer la place efface aussi son mémo et son minuteur.

Le mémo, la durée, le point précis, l’heure et la précision GPS éventuelle restent dans le stockage local de ce navigateur, accessible aux autres utilisateurs du même profil. Efface le point dans **Voiture** après usage. Effacer les données du navigateur ou quitter une session privée peut supprimer la place. Le bouton **Oublier ma position GPS** efface le relevé de session indépendamment du repère enregistré.

## Couverture et tarifs

Cette version conserve le design MOBILE PREMIUM de la V0.7.6 et les lots statiques pour Paris, Lyon et Nantes. Le reste de la couverture conserve les consultations Overpass, signalées sur la carte. Les données incluses proviennent des publications ouvertes listées dans le manifeste. Le [rapport](RAPPORT.md) décrit les mesures, le rapprochement et les limites observées.

Le filtre **Gratuits** regroupe les gratuités officielles confirmées et les déclarations OSM à vérifier. Les filtres dédiés permettent de distinguer les deux. Les tarifs inconnus et les conflits restent identifiés. Le comparateur affiche les montants officiels sous conditions dans une section distincte du classement.

Une cellule indisponible laisse les autres cellules consultables. Le navigateur peut réutiliser une cellule déjà téléchargée qui porte exactement la même empreinte. Les secteurs complets enregistrés restent utilisables pendant 24 heures. La couverture partielle est signalée dans la carte et les vues de résultats.

## Lancer localement

Décompresser l’archive, ouvrir un terminal dans le dossier contenant `index.html`, puis exécuter `python3 -m http.server 8000`. Ouvrir `http://localhost:8000/`. Le serveur local est nécessaire pour les requêtes vers les lots. Les lots sont inclus, donc la carte pilote peut consulter les données sans exécuter le collecteur. Le fond de carte, la recherche d’adresse et les zones historiques utilisent des services distants. Après une première visite en HTTPS ou sur localhost, le navigateur peut rouvrir l’interface hors connexion et afficher les secteurs déjà sauvegardés.

## Emporter un secteur

Depuis une page HTTPS ou localhost, attendre la fin du chargement. Dans Réglages, choisir **Télécharger le plan IGN du secteur**. Une requête WFS autour du centre arrondi enregistre les tronçons BD TOPO pour 24 h dans ce navigateur. Un seul extrait est conservé, plafonné à 2 400 voies sur un rectangle de 0,024° × 0,016°. La couverture peut être partielle et le téléchargement dépend du service IGN et du quota du navigateur. Les tuiles des fournisseurs du plan et du satellite ne sont pas collectées. Le bouton **Effacer le plan IGN** supprime cet extrait.

Recharger hors connexion dans le même onglet pour retrouver le zoom et les résultats du dernier secteur complet. L’onglet retient les identifiants publics, l’heure, le zoom et la clé de secteur arrondie. Ces informations peuvent révéler le quartier consulté. Cette restauration ne conserve pas le GPS précis. Le repère Voiture est enregistré séparément sur confirmation. Les distances sont recalculées depuis le centre arrondi. Sans état d’onglet compatible, la carte revient au dernier secteur disponible et recalcule la sélection. Les tarifs des copies restent à vérifier.

Hors pilote, le zoom 14 peut réutiliser une réponse détaillée de moins de cinq minutes du même secteur. L’actualisation manuelle renouvelle les données sans prolonger la durée de vie de l’ancienne réponse.

## Valider, publier ou revenir à la V0.7.7

La branche `v08` produit un artefact de validation. Les workflows de cette branche ne disposent d'aucun droit Pages. Le dépôt a été observé en mode **Deploy from a branch → main / (root)**. Tant que ce réglage est actif, une mise à jour de `main` est une mise en ligne.

1. Garder `main` sur la V0.7.7 pendant la revue. Vérifier la réussite de **ParkLibre validation** pour le SHA exact de la branche `v08` et télécharger l'artefact `parklibre-site` de ce run. En local, produire le même paquet depuis la racine avec `bash scripts/stage-site.sh data /tmp/parklibre-site-v08`.
2. Servir ce répertoire en HTTP local sous un sous-chemin de type Pages. Vérifier un parcours Paris, Nantes, Lyon, puis une commune hors pilote, le rechargement hors connexion après installation du cache, et le comportement avec plusieurs cellules bloquées. Vérifier le manifeste, la version affichée et le ZIP avant d'approuver le SHA.
3. Avant toute écriture de production, obtenir une autorisation explicite. Pour conserver le mode depuis la branche, traiter la mise à jour autorisée de `main` comme la publication elle-même. Pour séparer fusion et publication, configurer au préalable un processus Pages distinct, avec approbation de l'environnement `github-pages` et publication de l'artefact du SHA approuvé. Vérifier la page et la version du manifeste après publication.
4. Si un retour est nécessaire, identifier le dernier SHA public V0.7.7. La référence validée est `7a96d8cbdd10b222a258eb428f901ceb1c6cda2f`. En mode depuis la branche, préparer un nouveau commit de restauration à partir de cet arbre dans une branche de retour et le soumettre à approbation. Vérifier que le diff de contenu face à cet arbre est vide, puis utiliser le même processus de publication autorisé. En mode artefact, soumettre une archive de cet arbre au circuit d'approbation. Dans les deux cas, vérifier le titre et l'empreinte du HTML public. Conserver l'historique Git.
5. Les clients qui ont installé la V0.8 consultent le serveur en priorité et récupèrent la V0.7.7 au prochain chargement connecté. Si le retrait des caches hors connexion de la V0.8 est nécessaire, distribuer au même chemin `sw.js` un worker de retrait séparément approuvé, qui supprime uniquement les caches ParkLibre puis se désenregistre. Vérifier cette étape avec un profil ayant visité la V0.8.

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
