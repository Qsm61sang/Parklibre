# ParkLibre V0.7.4 DATA

Cette version reprend ParkLibre V0.7.3 et ajoute des lots statiques pour Paris, Lyon et Nantes. Le reste de la couverture conserve les consultations Overpass, signalées sur la carte. Les données incluses proviennent des publications ouvertes listées dans le manifeste. Le [rapport](RAPPORT.md) décrit les mesures, le rapprochement et les limites observées.

## Lancer localement

Décompresser l’archive, ouvrir un terminal dans le dossier contenant `index.html`, puis exécuter `python3 -m http.server 8000`. Ouvrir `http://localhost:8000/`. Le serveur local est nécessaire pour les requêtes vers les lots. Les lots sont inclus, donc la carte pilote peut consulter les données sans exécuter le collecteur. Le fond de carte, la recherche d’adresse et les zones historiques utilisent les services distants déjà présents dans la V0.7.3.

## Installer sur GitHub Pages

1. Vérifier le [rapport](RAPPORT.md), puis créer une branche de travail dans le dépôt ParkLibre. Copier le contenu du dossier de l’archive à la racine du dépôt en conservant `.github/`, `.nojekyll`, `vendor/` et `data/`. Préserver l’historique Git existant. Examiner les changements puis intégrer cette branche à la branche par défaut quand tu choisis de le faire.
2. Pour une première vérification du collecteur, ouvrir **Actions → ParkLibre DATA → Run workflow** avec l’option **publish** décochée, sur la branche par défaut. Le résultat apparaît comme artefact `parklibre-data`. Ce mode n’a aucun droit de publication.
3. Quand tu choisis de mettre le site en ligne, ouvrir **Settings → Pages → Build and deployment**, sélectionner **GitHub Actions**, puis lancer **ParkLibre DATA** avec **publish** coché. Le job ne déploie qu’après collecte et validations réussies. Si le dépôt sert déjà via **Deploy from a branch**, modifier ce réglage avant d’intégrer l’archive pour maîtriser le moment du premier déploiement.
4. Le traitement est planifié le mardi à 04 h 37 UTC sur la branche par défaut. Par défaut, il conserve un artefact validé. Pour autoriser ensuite les déploiements planifiés, définir volontairement la variable de dépôt `PARKLIBRE_PAGES_AUTO` à `true` dans **Settings → Secrets and variables → Actions → Variables**. Le job GitHub Pages utilise l’environnement `github-pages`. Les horaires et délais effectifs dépendent de GitHub.
5. Conserver une copie du dernier artefact validé pour pouvoir restaurer les données et le registre de conflits après expiration des artefacts. Un échec de collecte laisse le dernier déploiement en service. Si le dernier artefact est explicitement expiré, le workflow s’arrête avec une instruction de restauration. En cas de suspension prolongée ou de suppression des artefacts, restaurer d’abord le dernier état validé dans `data/` sur la branche par défaut.

Le ZIP redistribuable de la base est accessible depuis **Sources, couverture et licences** dans l’application. Les dossiers d’extraits et de collecte intermédiaires ne vont pas sur Pages.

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

Après une modification volontaire du script intégré à `index.html`, exécuter `python scripts/check-csp.py --write` pour remettre à jour l’empreinte de la politique de sécurité du contenu.

## Sources et licences

Voir [la page Sources](sources.html), [les attributions de la base](DATA-LICENSE.md) et [le manifeste](data/manifest.json). Les bibliothèques conservées dans `vendor/` ont leurs propres [notices](vendor/LICENSES.txt).
