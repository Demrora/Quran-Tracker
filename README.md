<div align="center">

# مصحف · Quran Tracker

**Suivi de mémorisation et de révision du Coran (lecture Warsh)**

Note ce que tu as mémorisé, laisse l'app répartir tes révisions sur 30 jours,
récite avec un minuteur et suis ta régularité.

[![Démo](https://img.shields.io/badge/démo-quran--tracker--nine.vercel.app-c9a84c?style=flat-square)](https://quran-tracker-nine.vercel.app)
![React 19](https://img.shields.io/badge/React-19-2d8a4e?style=flat-square&logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-7-2d8a4e?style=flat-square&logo=vite&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Auth%20%2B%20Postgres-2d8a4e?style=flat-square&logo=supabase&logoColor=white)
[![Licence MIT](https://img.shields.io/badge/licence-MIT-c9a84c?style=flat-square)](./LICENSE)

<img src="docs/captures/session.png" alt="Session de révision : Hizb 1 à réciter avec le minuteur" width="820">

</div>

## Fonctionnalités

- **Corpus mémorisé** : coche ce que tu connais par page, sourate, hizb ou quart. Les pages
  partagées entre deux sourates sont gérées et les unités partielles sont colorées selon leur avancement.
  Les pourcentages sont calculés à la ligne : sur une page partagée, chaque sourate compte pour sa part.
- **Carte du Coran** : un anneau des 60 hizbs montre d'un coup d'œil ce qui est mémorisé, avec le pourcentage global.
- **Planning 30 jours** : selon ta fréquence (tous les jours, 2 ou 1 fois par semaine, jours au choix) et la durée
  de tes sessions, l'app découpe ton corpus en blocs dans l'ordre du Coran et les répartit en cycles.
  La durée de chaque bloc est estimée à la ligne (6 s par ligne, 1 min 30 par page pleine).
  Si le temps ne suffit pas pour tout réviser une fois, elle te le dit.
- **Session de révision** : le bloc à réciter, ses sourates et ses pages, les pages de chevauchement avant/après,
  un minuteur, puis ton ressenti (fluide, hésitant, erreurs, bloqué).
- **Répétition espacée** : ton ressenti fixe la prochaine date de chaque bloc (de 1 à 30 jours).
  Tu peux aussi prendre de l'avance sur la session suivante.
- **Statistiques** : série de jours consécutifs, temps total, activité sur 12 mois, état des révisions, qualité sur 30 jours.
- **Compte personnel** : connexion par e-mail. Chaque compte ne voit que ses propres données.
  L'onglet Compte permet de réinitialiser ses données ou de supprimer son compte.
- **Appli iPhone** : la même appli emballée avec Capacitor, avec rappels de révision par notification.
  Voir [`docs/ios.md`](./docs/ios.md).
- **Mobile** : utilisable sur téléphone, et installable depuis Safari (« Ajouter à l'écran d'accueil »).

## Captures

| Corpus mémorisé | Planning 30 jours |
|---|---|
| <img src="docs/captures/parametrage.png" alt="Choix de l'unité et grille des 60 hizbs" width="420"> | <img src="docs/captures/planning.png" alt="Calendrier du planning de révision" width="420"> |
| **Statistiques** | **Sur mobile** |
| <img src="docs/captures/statistiques.png" alt="Tableau de bord des statistiques" width="420"> | <img src="docs/captures/mobile.png" alt="Carte du Coran sur téléphone" width="260"> |

<p align="center"><img src="docs/captures/connexion.png" alt="Écran de connexion" width="300"></p>

<sub>Captures réalisées avec des données d'exemple.</sub>

## Démarrer

Prérequis : Node.js 20+ et un projet [Supabase](https://supabase.com) (l'offre gratuite suffit).

```bash
git clone https://github.com/Demrora/Quran-Tracker.git
```

```bash
cd Quran-Tracker && npm install
```

```bash
cp .env.example .env
```

Renseigne dans `.env` l'URL et la clé `anon` de ton projet (Supabase → Project Settings → API), puis :

```bash
npm run dev
```

### Déploiement (Vercel)

Le fichier `.env` n'est pas dans le dépôt : ajoute `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` dans
Vercel → ton projet → Settings → Environment Variables (Production, Preview et Development), puis redéploie.
Sans elles, l'app affiche « Configuration manquante ».

### Base de données

Les tables `utilisateur`, `corpus` et `revisions` doivent exister. Ensuite, dans Supabase → SQL Editor :

1. Exécute `supabase/migrations/001_auth_rls.sql` : ajoute `user_id`, active la Row Level Security
   et retire l'accès aux visiteurs non connectés.
2. Si tu avais des données créées avant la connexion : crée ton compte dans l'app, puis exécute
   `supabase/migrations/002_rattacher_donnees.sql` en y mettant ton e-mail.
   Exécute ensuite `003_mapping_warsh_qul.sql` pour compléter les pages cochées avant le passage au mapping Warsh.
3. Exécute `004_suppression_compte.sql` : permet à chacun de supprimer son compte depuis l'app.
4. Exécute `005_controles_et_quotas.sql` : contrôles de valeurs et quotas par compte côté serveur.
5. Dans Authentication → URL Configuration, mets l'adresse de ton app en *Site URL* et
   `https://ton-app/**` dans *Redirect URLs* (liens de confirmation et de mot de passe oublié).
   Pour l'appli iPhone, ajoute aussi `com.demrora.qurantracker://auth` dans *Redirect URLs*.

Les autres réglages Supabase recommandés sont dans [`docs/securite.md`](./docs/securite.md).

### Commandes

| Commande | Rôle |
|---|---|
| `npm run dev` | serveur de développement |
| `npm run build` | build de production dans `dist/` |
| `npm run lint` | vérification ESLint |
| `npm run ios` | build, copie dans le projet iOS et ouverture d'Xcode (Mac, Node 24+) |
| `npm run ios:sync` | build et copie dans le projet iOS, sans ouvrir Xcode |
| `node scripts/import-qul.mjs qul.json kfgqpc.json` | régénère le mapping Warsh |

## Données coraniques

`src/data/mapping_warsh.json` relie chaque page du mushaf de Médine en lecture **Warsh**
(604 pages) à ses sourates (avec le premier et le dernier verset), son hizb et son quart.
Il est généré à partir de deux sources issues du Complexe du Roi Fahd (KFGQPC) :

| Source | Apporte |
|---|---|
| [QUL de Tarteel](https://qul.tarteel.ai/resources/quran-script/qpc-warsh-script-ayah) — Quran Script (Warsh), JSON | les 6 214 versets et les marques ۞ des huitièmes de hizb |
| [KFGQPC Warsh v10](https://raw.githubusercontent.com/thetruetruth/quran-data-kfgqpc/main/warsh/data/warshData_v10.json), JSON | la page, les lignes (15 par page) et le juz de chaque verset |

```bash
node scripts/import-qul.mjs qpc-warsh-script-ayah.json warshData_v10.json
```

Le script vérifie que les deux sources concordent verset par verset, reconstruit les 480 huitièmes
(16 par juz), en déduit les 240 quarts et les 60 hizbs, puis réécrit le mapping. Une page appartient
au hizb et au quart qui ont commencé au plus tard sur elle.

> Quand une division tombe au début d'une sourate, le texte ne porte pas de marque ۞ : le script la place
> sur un début de sourate en équilibrant la longueur des huitièmes, et liste ces cas (36 sur 480,
> surtout dans les juz 28 à 30).

## Structure

```
src/
  lib/            logique pure, sans React
    mapping.js      index page ↔ sourate ↔ hizb ↔ quart
    chunks.js       découpage du corpus en blocs de révision et libellés
    planning.js     planning 30 jours
    revision.js     répétition espacée, durées, chevauchement
    auth.js         connexion, inscription, mot de passe oublié, suppression du compte
    rappels.js      rappels de révision (notifications locales iOS)
    db.js           toutes les requêtes Supabase
    dates.js        dates locales
  components/     Carte du Coran, calendrier, paramétrage des révisions, UI partagée
  pages/          Connexion, Paramétrage, Révisions, Statistiques, Compte
  data/           mapping Warsh (QUL + KFGQPC) et noms des sourates
scripts/          import des données QUL
supabase/         migrations SQL (RLS, rattachement des données, suppression du compte)
ios/              projet Xcode de l'appli iPhone (Capacitor)
public/           icônes et politique de confidentialité
docs/             guide iOS et captures d'écran du README
```

## Sécurité

- La clé `anon` de Supabase est publique par nature : la protection repose sur la **Row Level Security**,
  qui filtre chaque requête sur le compte connecté, complétée par des contrôles et des quotas côté serveur.
- Liens d'e-mail en flux PKCE, politique CSP, en-têtes HTTP de sécurité, aucun service tiers en dehors de Supabase.
- Ne commite jamais `.env` (il est dans `.gitignore`).
- Détail et réglages Supabase recommandés : [`docs/securite.md`](./docs/securite.md).
  Pour signaler une faille : [`SECURITY.md`](./SECURITY.md).

## Feuille de route

Prochaines étapes : report d'une unité au lendemain,
historique des révisions, version Hafs, gamification. Détail dans
[`quran-tracker-roadmap.md`](./quran-tracker-roadmap.md).

## Licence

[MIT](./LICENSE) © 2026 Demrora. Le Coran et toutes les fonctionnalités de mémorisation restent gratuits.
