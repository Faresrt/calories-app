# Calories

App mobile de suivi des calories et des macronutriments (protéines, glucides, lipides).

- Photo d'un repas → estimation des aliments, portions, kcal et macros par IA
- Description en texte ou saisie manuelle
- Plats enregistrés, ajout en un geste
- Journal par jour, historique sur 14 jours, objectifs personnalisables

## Fonctionnement

Tout tient dans un seul fichier, `index.html` (HTML, CSS et JavaScript, sans build).

L'analyse par IA et la synchronisation entre appareils utilisent l'environnement des artifacts Claude (`claude.use("sample")` et `claude.use("db")`). Ouverte ailleurs (GitHub Pages, fichier local), l'app fonctionne en mode hors ligne : la saisie manuelle, les plats et l'historique sont enregistrés dans le navigateur (localStorage), et les options photo et description sont masquées.
