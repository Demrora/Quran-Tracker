import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const cle = import.meta.env.VITE_SUPABASE_ANON_KEY

// false si le build a été fait sans les variables Supabase (ex. oubliées sur Vercel) :
// main.jsx affiche alors un message au lieu d'une page vide.
export const configurationOk = Boolean(url && cle)

// Flux PKCE : un lien d'e-mail (confirmation, mot de passe oublié) ne fonctionne que sur l'appareil
// qui l'a demandé, et un lien contenant directement des jetons est refusé. Sans PKCE, un lien piégé
// pourrait connecter la victime au compte de l'attaquant (« login CSRF »).
// Les liens sont traités par l'app elle-même (ouvrirLienAuth), pas par detectSessionInUrl.
export const supabase = configurationOk
  ? createClient(url, cle, { auth: { flowType: 'pkce', detectSessionInUrl: false } })
  : null
