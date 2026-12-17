import { createContext, useContext } from 'react'
import { supabase } from './supabase'

// ─────────────────────────────────────────────
// Authentification Supabase : session partagée (voir components/AuthProvider.jsx)
// et actions de compte. La RLS côté base garantit que chaque compte ne voit que ses lignes.
// ─────────────────────────────────────────────

export const AuthContext = createContext(null)

export function useAuth() {
  return useContext(AuthContext)
}

// Messages Supabase les plus courants, en français
function traduire(message = '') {
  const m = message.toLowerCase()
  if (m.includes('invalid login credentials')) return 'E-mail ou mot de passe incorrect.'
  if (m.includes('email not confirmed')) return "Confirme d'abord ton adresse : ouvre le lien reçu par e-mail."
  if (m.includes('already registered') || m.includes('already been registered')) return 'Un compte existe déjà avec cet e-mail.'
  if (m.includes('password should be at least')) return 'Le mot de passe doit faire au moins 8 caractères.'
  if (m.includes('rate limit') || m.includes('only request this after')) return 'Trop de tentatives : réessaie dans une minute.'
  if (m.includes('signups not allowed')) return 'Les inscriptions sont fermées sur cette application.'
  if (m.includes('unable to validate email')) return 'Adresse e-mail invalide.'
  return message || 'Une erreur est survenue.'
}

async function appel(promesse) {
  const { data, error } = await promesse
  if (error) throw new Error(traduire(error.message))
  return data
}

const urlRetour = () => window.location.origin

export const connexion = (email, password) =>
  appel(supabase.auth.signInWithPassword({ email, password }))

export const inscription = (email, password) =>
  appel(supabase.auth.signUp({ email, password, options: { emailRedirectTo: urlRetour() } }))

export const envoyerLienReinitialisation = email =>
  appel(supabase.auth.resetPasswordForEmail(email, { redirectTo: urlRetour() }))

export const changerMotDePasse = password =>
  appel(supabase.auth.updateUser({ password }))

export const deconnexion = () => appel(supabase.auth.signOut())
