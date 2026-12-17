import { lazy, Suspense, useEffect } from 'react'
import { Routes, Route, Link, useLocation } from 'react-router-dom'
import { chargerUtilisateur } from './lib/db'
import { useAuth } from './lib/auth'
import { planifierRappels } from './lib/rappels'
import Connexion from './pages/Connexion'
import { Chargement } from './components/ui'

// Chaque page est chargée à la demande (bundle initial plus léger)
const Parametrage = lazy(() => import('./pages/Parametrage'))
const Revisions = lazy(() => import('./pages/Revisions'))
const Statistiques = lazy(() => import('./pages/Statistiques'))
const Compte = lazy(() => import('./pages/Compte'))

const LIENS = [
  { path: '/', label: 'Paramétrage' },
  { path: '/revisions', label: 'Révisions' },
  { path: '/statistiques', label: 'Statistiques' },
  { path: '/compte', label: 'Compte' },
]

function App() {
  const location = useLocation()
  const { session, user, chargement, recuperation } = useAuth()
  const userId = user?.id

  // Appli iOS : à chaque ouverture, les rappels sont reprogrammés sur les 30 jours suivants
  useEffect(() => {
    if (!userId) return
    (async () => {
      try { await planifierRappels(await chargerUtilisateur()) } catch { /* hors ligne : on garde les rappels existants */ }
    })()
  }, [userId])

  if (chargement) return <Chargement />
  if (!session || recuperation) return <Connexion />

  return (
    <div style={{ position: 'relative', zIndex: 1 }}>
      <nav className="nav" style={{
        background: 'rgba(7,26,14,0.85)',
        backdropFilter: 'blur(24px)',
        borderBottom: '1px solid rgba(201,168,76,0.18)',
        position: 'sticky', top: 0, zIndex: 100,
        marginBottom: '48px'
      }}>
        <div style={{ marginRight: 'auto' }}>
          <div style={{ fontFamily: 'Amiri, serif', fontSize: '18px', color: 'var(--gold)', lineHeight: 1 }}>مصحف</div>
          <div className="nav-sous-titre" style={{
            fontSize: '10px', fontWeight: 600, letterSpacing: '3px',
            textTransform: 'uppercase', color: 'var(--text-dim)', marginTop: '2px'
          }}>Quran Tracker</div>
        </div>

        <div className="nav-liens">
          {LIENS.map(({ path, label }) => {
            const active = location.pathname === path
            return (
              <Link key={path} to={path} aria-current={active ? 'page' : undefined} style={{
                padding: '7px 14px', borderRadius: '8px',
                fontSize: '13px', fontWeight: 500,
                color: active ? 'var(--gold)' : 'var(--text-dim)',
                background: active ? 'rgba(201,168,76,0.12)' : 'transparent',
                border: active ? '1px solid rgba(201,168,76,0.18)' : '1px solid transparent',
                transition: 'all 0.2s', letterSpacing: '0.2px'
              }}>
                {label}
              </Link>
            )
          })}
        </div>

      </nav>

      <main style={{ maxWidth: '860px', margin: '0 auto', paddingLeft: '16px', paddingRight: '16px', position: 'relative', zIndex: 1 }}>
        {/* key : les pages repartent de zéro si un autre compte se connecte */}
        <Suspense key={user.id} fallback={<Chargement />}>
          <Routes>
            <Route path="/" element={<Parametrage />} />
            <Route path="/revisions" element={<Revisions />} />
            <Route path="/statistiques" element={<Statistiques />} />
            <Route path="/compte" element={<Compte />} />
          </Routes>
        </Suspense>
      </main>
    </div>
  )
}

export default App
