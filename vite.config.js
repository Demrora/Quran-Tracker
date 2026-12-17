import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// Politique de sécurité du contenu (CSP), injectée dans index.html au build uniquement
// (le serveur de dev de Vite a besoin de scripts en ligne). Elle s'applique au site ET à l'appli iOS :
// seuls les scripts de l'app s'exécutent, et les données ne partent que vers ton projet Supabase.
function csp(supabaseUrl) {
  let connect = "https://*.supabase.co wss://*.supabase.co"
  try {
    const u = new URL(supabaseUrl)
    connect = `${u.origin} wss://${u.host}`
  } catch { /* URL absente : build de démonstration, on garde *.supabase.co */ }
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'", // styles en ligne de React (attribut style)
    "font-src 'self'",
    "img-src 'self' data:",
    `connect-src 'self' ${connect}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ')
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, 'VITE_')
  return {
    plugins: [
      react(),
      {
        name: 'csp',
        apply: 'build',
        transformIndexHtml: html => html.replace(
          '<meta charset="UTF-8" />',
          `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${csp(env.VITE_SUPABASE_URL)}" />`,
        ),
      },
    ],
  }
})
