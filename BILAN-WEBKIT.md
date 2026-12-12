# ParkLibre V0.7.6 — Ouverture hors connexion

Validation locale du 12 décembre 2026 à partir de `accd297`. Playwright sous Linux, WebKit 2336 et Chromium. Le test utilise un profil neuf par répétition, un écran de 390 × 844 et un serveur local sous /Parklibre/. Les fonds externes sont bloqués. Aucun test sur un iPhone physique.

## Essais et échecs

- Référence courte sur accd297, 6/6 sous WebKit.
- Première variante avec requête HEAD préalable, 40/50. Échecs de navigation aux essais 4, 20, 24, 26, 27, 28, 36, 43, 45 et 47. Série de diagnostic sous trace système, 7/8 avec un SIGSEGV observé pendant un échec.
- Copie locale prioritaire, 10/10 en exploration. Variante avec protection dès l’activation, 50/50 mais délai dépassé à la ligne 183 du test navigateur. Cette variante a été abandonnée. Pendant la transition entre variantes et des exécutions concurrentes, le scénario RST a aussi échoué deux fois sur trois sous WebKit (variable loadedFromOfflineShell absente, puis délai dépassé). La cause exacte de ces deux échecs reste indéterminée.
- Version retenue avec protection après les requêtes de cellules et sans déclenchement à l’activation. Les 50 essais WebKit consécutifs de la commande ci-dessous ont réussi, sans relance individuelle. La première ouverture Chromium a également réussi.

```sh
RESET_SOCKETS=fin WEBKIT_OUTAGES=50 node tests/offline-tabs.cjs
```

Le test recharge Lyon hors connexion, ouvre un nouvel onglet (racine, lien paramétré ou index.html paramétré), contrôle le secteur, les résultats et l’absence de GPS actif, puis attend la reconnexion des deux onglets. Les fichiers de test existants sont inchangés.

## Non-régression après les 50 essais

- CSP et paquet validés. Paris 41 572, Lyon 9 736, Nantes 5 039, soit 56 347 objets.
- 9/9 tests de règles tarifaires. Parcours Chromium réussis, dont GPS simulé, favoris, cellules partielles, cache et reconnexion.
- 24/24 configurations mobiles Chromium et 24/24 WebKit.
- Serveur arrêté, TCP RST et fermeture sans réponse, chacun 1/1 Chromium et 3/3 WebKit. Exécutions séquentielles.
- La navigation locale peut afficher brièvement le statut hors connexion avant la vérification réseau. Cette validation ne garantit ni la conservation des données après éviction du cache par iOS ni la disparition de tout incident natif.
