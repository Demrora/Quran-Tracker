import { lazy, Suspense } from 'react'
import { Routes, Route, Link, useLocation } from 'react-router-dom'
import { toutSupprimer } from './lib/db'
import { Chargement } from './components/ui'

// Chaque page est chargée à la demande (bundle initial plus léger)
const Parametrage = lazy(() => import('./pages/Parametrage'))
const Revisions = lazy(() => import('./pages/Revisions'))
const Statistiques = lazy(() => import('./pages/Statistiques'))

const LIENS = [
  { path: '/', label: 'Paramétrage' },
  { path: '/revisions', label: 'Révisions' },
  { path: '/statistiques', label: 'Statistiques' },
]

async function resetTotal() {
  const saisie = prompt('Cette action efface définitivement ton corpus, tes révisions et tes paramètres.\nTape RESET pour confirmer.')
  if (saisie !== 'RESET') return
  try {
    await toutSupprimer()
    window.location.reload()
  } catch (e) {
    alert(`Échec de la réinitialisation : ${e.message}`)
  }
}

function App() {
  const location = useLocation()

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

        <button type="button" onClick={resetTotal} title="Tout effacer" className="bouton-reset" style={{
          padding: '6px 12px',
          background: 'rgba(183,28,28,0.15)',
          border: '1px solid rgba(183,28,28,0.25)',
          borderRadius: '8px', fontSize: '11px',
          fontWeight: 600, color: '#ef9a9a',
          cursor: 'pointer', letterSpacing: '0.5px',
          textTransform: 'uppercase'
        }}>
          Reset
        </button>
      </nav>

      <main style={{ maxWidth: '860px', margin: '0 auto', padding: '0 16px 80px', position: 'relative', zIndex: 1 }}>
        <Suspense fallback={<Chargement />}>
          <Routes>
            <Route path="/" element={<Parametrage />} />
            <Route path="/revisions" element={<Revisions />} />
            <Route path="/statistiques" element={<Statistiques />} />
          </Routes>
        </Suspense>
      </main>
    </div>
  )
}

export default App
