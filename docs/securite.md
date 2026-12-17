# Sécurité

## Comment l'app protège les données

| Protection | Où | Contre quoi |
|---|---|---|
| **Row Level Security** sur `utilisateur`, `corpus`, `revisions` | `001_auth_rls.sql` | lire ou modifier les données d'un autre compte avec la clé `anon` (publique) |
| Aucun droit pour les visiteurs non connectés | `001_auth_rls.sql` | lecture ou écriture anonyme |
| Filtre `user_id` explicite sur chaque suppression ou modification | `src/lib/db.js` | une RLS désactivée par erreur |
| Contrôles de valeurs, corpus sans doublon, quotas de 1 000 lignes par compte | `005_controles_et_quotas.sql` | données absurdes ou remplissage massif de la base via l'API |
| Suppression du compte limitée à soi-même | `004_suppression_compte.sql` | supprimer le compte d'un autre |
| **Flux PKCE** pour les liens d'e-mail ; liens contenant des jetons refusés | `src/lib/supabase.js`, `src/lib/auth.js` | lien piégé qui connecte la victime au compte de l'attaquant |
| **CSP** : seuls les scripts de l'app s'exécutent, données envoyées uniquement au projet Supabase | `vite.config.js` (site et appli iOS) | injection de script, fuite de données vers un autre serveur |
| En-têtes HTTP : `frame-ancestors 'none'`, `X-Frame-Options`, `nosniff`, HSTS, `Permissions-Policy` | `vercel.json` | clickjacking, détournement de type MIME, connexion non chiffrée |
| Polices intégrées, aucun service tiers | `src/polices.js` | adresse IP transmise à Google (RGPD) |
| `.env` hors du dépôt | `.gitignore` | fuite de configuration |

La clé `anon` est publique par nature (elle est dans le JavaScript envoyé au navigateur) :
toute la sécurité des données repose sur la RLS. **Ne mets jamais la clé `service_role` dans l'app ni dans le dépôt.**

## À faire dans Supabase

### Scripts SQL (SQL Editor), dans l'ordre

1. `001_auth_rls.sql` — **le plus urgent** : sans lui, n'importe qui peut lire et effacer toutes les données
   avec la clé `anon`, qui a été publique dans l'historique du dépôt.
2. `002_rattacher_donnees.sql` (avec ton e-mail), `003_mapping_warsh_qul.sql`
3. `004_suppression_compte.sql`
4. `005_controles_et_quotas.sql`

Vérifie ensuite **Advisors → Security Advisor** : il ne doit signaler aucune table sans RLS.

### Authentication

- **URL Configuration → Redirect URLs** : `https://quran-tracker-nine.vercel.app/**` et `com.demrora.qurantracker://auth`.
  Aucune autre adresse : un lien d'e-mail ne peut renvoyer que vers ces adresses.
- **Providers → Email** :
  - *Confirm email* activé ;
  - *Secure password change* activé (le mot de passe actuel, ou une connexion récente, est exigé pour le changer) ;
  - *Minimum password length* : 8, avec lettres et chiffres exigés.
- **Attack Protection** :
  - *Leaked password protection* (offre Pro) : refuse les mots de passe déjà publiés dans des fuites ;
  - *CAPTCHA* (Cloudflare Turnstile ou hCaptcha) si des inscriptions automatiques apparaissent.
- **Rate Limits** : garde les valeurs par défaut (limite les e-mails envoyés et les tentatives de connexion).
- Si l'app est pour toi seul : désactive *Allow new users to sign up*.

### Projet

- **Sauvegardes** : l'offre gratuite n'a pas de sauvegarde restaurable ; l'offre Pro en fait une par jour.
- **Clé `service_role`** : si elle a pu fuiter, régénère-la (Project Settings → API).

## Signaler une faille

Ouvre un [signalement privé](https://github.com/Demrora/Quran-Tracker/security/advisories/new) sur GitHub
plutôt qu'un ticket public.
