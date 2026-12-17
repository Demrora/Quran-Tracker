import { createContext, useContext } from 'react'
import { supabase } from './supabase'
import { estNatif, URL_RETOUR_APPLI } from './plateforme'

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
  if (m.includes('link is invalid or has expired')) return 'Ce lien a expiré ou a déjà servi : demandes-en un nouveau.'
  if (m.includes('code verifier') || m.includes('code_verifier')) return 'Lien ouvert sur un autre appareil. Confirmation d’inscription : ton adresse est confirmée, connecte-toi. Mot de passe oublié : ouvre le lien sur l’appareil où tu l’as demandé.'
  if (m.includes('invalid flow state') || m.includes('flow state')) return 'Ce lien a expiré ou a déjà servi : demandes-en un nouveau.'
  return message || 'Une erreur est survenue.'
}

async function appel(promesse) {
  const { data, error } = await promesse
  if (error) throw new Error(traduire(error.message))
  return data
}

// Dans l'appli iOS, les liens des e-mails rouvrent l'appli (voir AuthProvider)
const urlRetour = () => (estNatif ? URL_RETOUR_APPLI : window.location.origin)

export const connexion = (email, password) =>
  appel(supabase.auth.signInWithPassword({ email, password }))

export const inscription = (email, password) =>
  appel(supabase.auth.signUp({ email, password, options: { emailRedirectTo: urlRetour() } }))

export const envoyerLienReinitialisation = email =>
  appel(supabase.auth.resetPasswordForEmail(email, { redirectTo: urlRetour() }))

export const changerMotDePasse = password =>
  appel(supabase.auth.updateUser({ password }))

export const deconnexion = () => appel(supabase.auth.signOut())

// Supprime le compte et, en cascade, toutes ses données (voir supabase/migrations/004_suppression_compte.sql)
export async function supprimerCompte() {
  await appel(supabase.rpc('supprimer_mon_compte'))
  // le compte n'existe plus côté serveur : on efface seulement la session locale
  await supabase.auth.signOut({ scope: 'local' })
}

// Traite le retour d'un lien d'e-mail (site : https://…/?code=… ; appli iOS : com.demrora.qurantracker://auth?code=…).
// Seul un code PKCE est accepté : il n'ouvre une session que si cet appareil a lui-même demandé le lien.
// Un lien qui contient directement des jetons (#access_token=…) est refusé : il pourrait venir d'un tiers.
// Renvoie 'recovery' (mot de passe oublié), 'connexion', ou null si l'URL n'est pas un lien de connexion.
export async function ouvrirLienAuth(url) {
  const u = new URL(url)
  const params = new URLSearchParams(u.hash.slice(1))
  for (const [k, v] of new URLSearchParams(u.search)) params.set(k, v)
  if (params.get('error_description')) throw new Error(traduire(params.get('error_description')))
  if (params.has('access_token')) throw new Error('Lien refusé : demande un nouveau lien depuis l’appli.')
  const code = params.get('code')
  if (!code) return null
  const data = await appel(supabase.auth.exchangeCodeForSession(code))
  return data.redirectType === 'PASSWORD_RECOVERY' ? 'recovery' : 'connexion'
}

// Le paramètre ?code=… est retiré de l'adresse une fois utilisé (il ne sert qu'une fois)
export function lienAuthDansAdresse() {
  const u = new URL(window.location.href)
  const lien = u.searchParams.has('code') || u.searchParams.has('error_description') || u.hash.includes('access_token')
  if (!lien) return null
  const complet = u.toString()
  for (const k of ['code', 'error', 'error_code', 'error_description']) u.searchParams.delete(k)
  u.hash = ''
  window.history.replaceState(window.history.state, '', u.toString())
  return complet
}
