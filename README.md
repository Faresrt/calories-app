# Calories

App mobile de suivi des calories et des macronutriments (protéines, glucides, lipides).

- Photo d'un repas → estimation des aliments, portions, kcal et macros par IA
- Description en texte ou saisie manuelle
- Plats enregistrés, ajout en un geste
- Journal par jour, historique sur 14 jours, objectifs personnalisables

## Fonctionnement

- `public/index.html` : toute l'app (HTML, CSS, JavaScript, sans build).
- `netlify/functions/analyze.mts` : fonction Netlify qui envoie la photo ou la description à l'API Claude et renvoie l'estimation.

Dans Claude (artifact), l'app utilise directement Claude et synchronise les données avec le compte. Sur Netlify, chaque personne garde ses repas et ses plats dans son propre navigateur, et l'analyse passe par la fonction `/api/analyze`.

## Réglages Netlify (Project configuration → Environment variables)

| Variable | Obligatoire | Rôle |
|---|---|---|
| `ANTHROPIC_API_KEY` | oui (secrète) | Clé API Anthropic, créée sur console.anthropic.com |
| `APP_CODE` | conseillée | Code d'accès demandé une fois par appareil, à partager avec votre entourage |
| `ANTHROPIC_MODEL` | non | Modèle utilisé, `claude-sonnet-5-5` par défaut |

Après un changement de variable, relancez un déploiement. La fonction limite à 20 analyses par minute et par adresse IP ; pensez aussi à fixer une limite de dépense dans la console Anthropic.
