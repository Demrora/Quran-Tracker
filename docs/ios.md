# Appli iPhone (iOS)

L'appli iOS est le même code React que le site, emballé avec [Capacitor](https://capacitorjs.com).
Le projet Xcode est dans `ios/` ; il utilise Swift Package Manager (pas de CocoaPods).

Ce que l'appli iOS ajoute au site :

- **Rappels de révision** : une notification locale les jours de session, à l'heure choisie (onglet Compte).
- **Liens d'e-mail** : la confirmation d'inscription et le mot de passe oublié rouvrent l'appli.
- **Suppression du compte** depuis l'onglet Compte (exigée par Apple).
- Icône, écran de lancement, encoche et barre d'accueil gérées, portrait uniquement sur iPhone.

## 1. Préparer le Mac (une seule fois)

1. Installe **Xcode** depuis l'App Store, ouvre-le une fois et accepte d'installer les composants iOS.
2. Installe **Node.js 24** ou plus récent depuis [nodejs.org](https://nodejs.org) (Capacitor 9 l'exige).
3. Dans le Terminal :

   ```bash
   git clone https://github.com/Demrora/Quran-Tracker.git
   cd Quran-Tracker
   npm install
   cp .env.example .env
   ```

4. Ouvre `.env` et mets les deux mêmes valeurs que sur Vercel (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`).
   Elles sont intégrées dans l'appli au moment du build.

## 2. Préparer Supabase (une seule fois)

1. **SQL Editor** : exécute `004_suppression_compte.sql` puis `005_controles_et_quotas.sql` (après 001 à 003).
2. **Authentication → URL Configuration → Redirect URLs** : ajoute `com.demrora.qurantracker://auth`.
   Sans cette ligne, les liens d'e-mail ouverts depuis l'iPhone renvoient vers le site au lieu de l'appli.

## 3. Lancer l'appli sur ton iPhone

```bash
npm run ios
```

La commande compile le site, le copie dans le projet iOS et ouvre Xcode. Ensuite, dans Xcode :

1. À gauche, clique sur **App**, puis l'onglet **Signing & Capabilities**.
2. **Team** : choisis ton compte Apple (bouton *Add an Account…* la première fois).
   Un identifiant Apple gratuit suffit pour installer sur ton propre iPhone ; l'appli expire alors au bout de 7 jours
   (il suffit de relancer depuis Xcode). Avec le programme développeur payant, plus d'expiration.
3. Si Xcode dit que l'identifiant `com.demrora.qurantracker` est déjà pris, remplace-le par un autre
   (ex. `com.tonnom.qurantracker`) dans Xcode **et** dans `capacitor.config.json` (`appId`).
4. Branche ton iPhone en USB, choisis-le en haut de la fenêtre, puis clique sur ▶ (Run).
5. Sur l'iPhone, la première fois :
   - **Réglages → Confidentialité et sécurité → Mode développeur** : active-le (l'iPhone redémarre) ;
   - **Réglages → Général → VPN et gestion de l'appareil** : fais confiance à ton certificat développeur.

Après chaque modification du code :

```bash
npm run ios:sync
```

puis ▶ dans Xcode.

## 4. Publier sur l'App Store

1. Inscris-toi au [programme développeur Apple](https://developer.apple.com/programs/) (99 $ par an).
2. Sur [App Store Connect](https://appstoreconnect.apple.com), crée l'appli avec le même identifiant (bundle ID).
3. Remplis la fiche :
   - **Politique de confidentialité** : `https://quran-tracker-nine.vercel.app/confidentialite.html` ;
   - **URL d'assistance** : la page GitHub du projet ;
   - **Confidentialité des données** : adresse e-mail et contenu utilisateur, liés à l'identité, sans pistage ;
   - **Compte de démonstration** : crée un compte de test pour l'équipe de vérification d'Apple ;
   - captures d'écran iPhone 6,9 pouces (simulateur iPhone 17 Pro Max dans Xcode : ⌘S pour capturer).
4. Dans Xcode, choisis **Any iOS Device**, puis **Product → Archive**, puis **Distribute App → App Store Connect**.
5. La version apparaît dans **TestFlight** après quelques minutes : teste-la sur ton iPhone, puis soumets-la à la vérification.

À chaque nouvelle version, augmente **Version** (ex. 1.1) ou **Build** (ex. 2) dans l'onglet *General* d'Xcode.

## Limites actuelles

- Pas de mode hors ligne : l'appli a besoin d'internet pour lire et enregistrer les données.
- Les rappels sont programmés sur l'iPhone pour les 30 jours suivants et reprogrammés à chaque ouverture
  de l'appli : sans ouvrir l'appli pendant plus d'un mois, ils s'arrêtent.
