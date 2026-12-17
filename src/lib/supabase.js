import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const cle = import.meta.env.VITE_SUPABASE_ANON_KEY

// false si le build a été fait sans les variables Supabase (ex. oubliées sur Vercel) :
// main.jsx affiche alors un message au lieu d'une page vide.
export const configurationOk = Boolean(url && cle)

export const supabase = configurationOk ? createClient(url, cle) : null
