// Affiché quand le build a été fait sans les variables Supabase (au lieu d'une page vide)
export default function ConfigurationManquante() {
  return (
    <div className="connexion">
      <div className="card">
        <h1 className="section-title">Configuration manquante</h1>
        <p className="section-sub">
          L'application a été construite sans <code>VITE_SUPABASE_URL</code> et <code>VITE_SUPABASE_ANON_KEY</code>.
          Ajoute-les dans les variables d'environnement de l'hébergeur (Vercel → Settings → Environment Variables)
          ou dans <code>.env</code>, puis relance le build.
        </p>
      </div>
    </div>
  )
}
