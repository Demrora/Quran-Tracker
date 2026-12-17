# Quran Tracker

Application de suivi de mémorisation et de révision du Coran (lecture **Warsh**, 604 pages) :
saisie du corpus mémorisé, planning de révision sur 30 jours avec répétition espacée, statistiques.

Stack : React 19 + Vite, Supabase (Postgres), React Router.

## Démarrer

```bash
npm install
cp .env.example .env   # puis renseigner l'URL et la clé anon de ton projet Supabase
npm run dev
```

## Structure

```
src/
  lib/            logique pure, testable sans React
    mapping.js      index du mapping page ↔ sourate ↔ hizb ↔ quart
    chunks.js       découpage du corpus en blocs de révision + libellés
    planning.js     planning 30 jours (jours de session, répartition en cycles)
    revision.js     répétition espacée, durées, chevauchement
    dates.js        dates locales YYYY-MM-DD
    db.js           toutes les requêtes Supabase
  components/     Carte du Coran, calendrier, paramétrage des révisions, UI partagée
  pages/          Paramétrage, Révisions, Statistiques (chargées à la demande)
  data/           mapping_warsh.json
supabase/migrations/  SQL à appliquer (RLS + user_id pour la V2)
```

## Données coraniques (QUL / Tarteel)

Le mapping page ↔ sourate ↔ hizb ↔ quart est généré depuis le
[Quranic Universal Library](https://qul.tarteel.ai) de Tarteel :

1. Télécharger « Quran Script (Warsh) – Ayah by Ayah » au format JSON
   (https://qul.tarteel.ai/resources/quran-script/qpc-warsh-script-ayah, compte gratuit).
2. `node scripts/import-qul.mjs chemin/vers/fichier.json warsh`
   → réécrit `src/data/mapping_warsh.json` après contrôles (114 sourates, 60 hizbs, pages contiguës).

## Sécurité

- Ne jamais commiter `.env` (il est dans `.gitignore`).
- La clé `anon` est publique par nature : la protection des données repose sur la
  Row Level Security de Supabase → voir `supabase/migrations/001_auth_rls.sql`
  (à appliquer avec l'authentification, roadmap V2).

Roadmap : [`quran-tracker-roadmap.md`](./quran-tracker-roadmap.md)
