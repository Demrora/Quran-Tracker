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
    auth.js         connexion, inscription, mot de passe oublié
    db.js           toutes les requêtes Supabase
  components/     Carte du Coran, calendrier, paramétrage des révisions, UI partagée
  pages/          Connexion, Paramétrage, Révisions, Statistiques
  data/           mapping_warsh.json
supabase/migrations/  SQL à appliquer (RLS, rattachement des données)
```

## Données coraniques (QUL / Tarteel)

Le mapping page ↔ sourate ↔ hizb ↔ quart est généré depuis le
[Quranic Universal Library](https://qul.tarteel.ai) de Tarteel :

1. Télécharger « Quran Script (Warsh) – Ayah by Ayah » au format JSON
   (https://qul.tarteel.ai/resources/quran-script/qpc-warsh-script-ayah, compte gratuit).
2. `node scripts/import-qul.mjs chemin/vers/fichier.json warsh`
   → réécrit `src/data/mapping_warsh.json` après contrôles (114 sourates, 60 hizbs, pages contiguës).

## Comptes et sécurité

Chaque personne se connecte (e-mail + mot de passe, Supabase Auth) et ne voit que ses données :
la Row Level Security filtre chaque requête sur `auth.uid()`.

Mise en place (Supabase → SQL Editor) :
1. `supabase/migrations/001_auth_rls.sql` : colonne `user_id`, RLS, accès anonyme retiré.
2. Créer son compte dans l'app, puis `supabase/migrations/002_rattacher_donnees.sql`
   (en y mettant son e-mail) pour récupérer les données créées avant la connexion.

Dans Supabase → Authentication → URL Configuration, mettre l'adresse de l'app (Vercel)
en Site URL et dans Redirect URLs, pour les liens de confirmation et de mot de passe oublié.

Ne jamais commiter `.env` (il est dans `.gitignore`).

Roadmap : [`quran-tracker-roadmap.md`](./quran-tracker-roadmap.md)
