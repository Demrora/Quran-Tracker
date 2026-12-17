import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { AuthContext } from '../lib/auth'

// Fournit { session, user, chargement, recuperation, finRecuperation } à toute l'app
export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [chargement, setChargement] = useState(true)
  // true quand l'utilisateur arrive par le lien « mot de passe oublié »
  const [recuperation, setRecuperation] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setChargement(false)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((evenement, nouvelle) => {
      setSession(nouvelle)
      if (evenement === 'PASSWORD_RECOVERY') setRecuperation(true)
      if (evenement === 'SIGNED_OUT') setRecuperation(false)
    })
    return () => subscription.unsubscribe()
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
