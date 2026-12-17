import { useEffect, useState } from 'react'
import { App as AppNative } from '@capacitor/app'
import { supabase } from '../lib/supabase'
import { AuthContext, ouvrirLienAuth, lienAuthDansAdresse } from '../lib/auth'
import { estNatif } from '../lib/plateforme'

// Fournit { session, user, chargement, recuperation, finRecuperation } à toute l'app
export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [chargement, setChargement] = useState(true)
  // true quand l'utilisateur arrive par le lien « mot de passe oublié »
  const [recuperation, setRecuperation] = useState(false)

  useEffect(() => {
    (async () => {
      // Site : retour d'un lien d'e-mail (?code=…), traité avant de lire la session
      const lien = estNatif ? null : lienAuthDansAdresse()
      if (lien) {
        try {
          if (await ouvrirLienAuth(lien) === 'recovery') setRecuperation(true)
        } catch (e) {
          alert(e.message)
        }
      }
      const { data } = await supabase.auth.getSession()
      setSession(data.session)
      setChargement(false)
    })()
    const { data: { subscription } } = supabase.auth.onAuthStateChange((evenement, nouvelle) => {
      setSession(nouvelle)
      if (evenement === 'PASSWORD_RECOVERY') setRecuperation(true)
      if (evenement === 'SIGNED_OUT') setRecuperation(false)
    })
    return () => subscription.unsubscribe()
  }, [])

  // Appli iOS : les liens des e-mails (confirmation, mot de passe oublié) rouvrent l'appli
  useEffect(() => {
    if (!estNatif) return
    const ecouteur = AppNative.addListener('appUrlOpen', async ({ url }) => {
      try {
        if (await ouvrirLienAuth(url) === 'recovery') setRecuperation(true)
      } catch (e) {
        alert(e.message)
      }
    })
    return () => { ecouteur.then(e => e.remove()) }
  }, [])

  const valeur = {
    session,
    user: session?.user ?? null,
    chargement,
    recuperation,
    finRecuperation: () => setRecuperation(false),
  }
  return <AuthContext.Provider value={valeur}>{children}</AuthContext.Provider>
}
