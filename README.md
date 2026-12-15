# Le labo techno

44 activités de technologie pour les 5e, 4e et 3e, liées aux fiches de cours 2026–2027.

- Illustrations originales de type manuel scolaire : objets et outils reconnaissables, sans échelle.
- Une adresse directe par séquence : `/5/01/`, `/4/01/`, `/3/01/`, etc.
- 46 ateliers supplémentaires dans 36 séquences : multimètre, luxmètre, règle, pied à coulisse, balance, chronomètre, récipient gradué, thermomètre, comparateur, assemblage et banc d’étanchéité.
- Simulations toujours disponibles ; matériel réel en complément selon les équipements.
- Manipulations et observations à l’écran ; raisonnements, réponses et conclusions sur papier.
- Aucun menu entre activités, aucune zone de réponse rédigée, aucun corrigé ou contrôle publié.
- Programmation dans Scratch ; les pages proposent des expériences et des comportements à observer.
- Sans compte, sans bibliothèque externe, sans collecte des réponses par le site.

## Liaison Classe calme

Dans Classe calme, le professeur se connecte puis choisit **Outils → Activité du cours**. Seules les pages de cette activité reçoivent ses alertes, consignes, minuteur et correction. Sans activité choisie, aucune diffusion vers les élèves. Aucun code de salle, compte élève ou micro côté élève. Si Classe calme est fermé ou le relais indisponible, les activités restent autonomes. Sans réseau, l’alerte expire au plus tard après 35 secondes.

Une personne ouvrant cette même activité hors de la salle peut également recevoir les informations ; les autres activités restent indépendantes. La liaison et l’affichage sont maintenus pour Firefox et Chromium. Le module ne transmet ni réponses, ni son, ni identifiant d’élève. Les appels du script portent une version pour que les navigateurs chargent les corrections de compatibilité.

Le pont d’alerte évite les opérateurs JavaScript non reconnus par Firefox ESR78. Une connexion sans premier état reçu est relancée après 15 secondes ; une alerte devenue périmée est cachée et sa liaison reprise. Aucun contrôle périodique ni requête supplémentaire lorsque la liaison fonctionne normalement ou que la classe est inactive.

Pour vérifier un poste élève : **Liaison Classe calme** en bas de l’activité, **Ctrl+Alt+C**, ou `?diagnostic=1`. **Tester l’écran** affiche un test local de 5 secondes ; **Copier le diagnostic** fournit le rapport, sans paramètres d’URL, fragment ni données d’élève. Le diagnostic ne transmet rien automatiquement ; **Reconnecter** relance seulement la liaison de ce poste.

Contrôle développeur, avec Playwright et ses navigateurs installés : `node --test tests/classe-calme-browser.cjs tests/classe-calme-diagnostic.cjs`. Les tests Firefox et Chromium restent locaux et ne contactent pas le relais.

Les données et modèles sont pédagogiques. Les expériences simulées ne prouvent pas la réalisation d’une fabrication ou d’une mesure réelle.

## Publication

Le workflow GitHub Actions publie uniquement `public/`. Il se lance manuellement depuis Actions → Publier le labo techno. GitHub Pages doit être configuré sur GitHub Actions.

Ce dépôt contient exclusivement les fichiers destinés à la publication. Les cours Word/PDF, contrôles, corrigés, sauvegardes et catalogue professeur restent dans le dossier de travail local.

Documentation : [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) et [publication par workflow](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).

## Guides de travail en groupe

`projets/5`, `projets/4`, `projets/3` : sept séances alignées sur les projets annuels. `exposes/5`, `exposes/4`, `exposes/3` : préparation et passages sur quatre séances. Navigation par `#seance-1`, aides et outils existants intégrés. Aucun champ de réponse ni sauvegarde élève. Sources locales : `src/group-guides.json`, `src/build_group_guides.py`, `src/group-guide.js` et `.css`. Les accès professeur dans les dossiers ouvrent Classe calme avec `?activity=projets/5&seance=1`.
