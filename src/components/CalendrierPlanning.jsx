import { useState } from 'react'
import { aujourdhui, formatJour, isoDate } from '../lib/dates'
import { tempsRevision, pagesRevision } from '../lib/revision'
import { labelPages, souratesDesPages } from '../lib/mapping'

const JOURS_SEMAINE = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']
const MOIS_NOMS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre']

const styleNav = {
  width: '36px', height: '36px', borderRadius: '50%',
  border: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.03)',
  color: 'var(--text-dim)', fontSize: '16px', cursor: 'pointer',
  display: 'flex', alignItems: 'center', justifyContent: 'center'
}

// Label court affiché dans une case du calendrier
function labelCourt(rev) {
  if (rev.chunk_label_court) return rev.chunk_label_court
  const pages = pagesRevision(rev)
  return pages.length ? labelPages(pages).split(',')[0] : '?'
}

// Ligne de détail d'une révision du jour sélectionné
function PastilleDetail({ rev, version }) {
  const partiel = rev.partiel
  const pages = pagesRevision(rev)
  const secondeLigne = [souratesDesPages(pages, version).join(' · '), labelPages(pages)].filter(Boolean).join(' · ')
  return (
    <div style={{
      padding: '10px 14px', borderRadius: '10px',
      background: partiel ? 'rgba(201,168,76,0.08)' : 'rgba(45,138,78,0.1)',
      border: `1px solid ${partiel ? 'rgba(201,168,76,0.25)' : 'rgba(45,138,78,0.25)'}`,
      display: 'flex', flexDirection: 'column', gap: '3px'
    }}>
      <div style={{ fontSize: '13px', fontWeight: 700, color: partiel ? '#e8c97a' : '#81c784', display: 'flex', alignItems: 'center', gap: '6px' }}>
        {rev.chunk_label || `${rev.unite} ${rev.valeur}`}
        {partiel && <BadgePartiel />}
      </div>
      <div style={{ fontSize: '11px', color: 'var(--text-dim)' }}>{secondeLigne}</div>
    </div>
  )
}

export function BadgePartiel({ style }) {
  return (
    <span style={{
      fontSize: '9px', fontWeight: 600, background: 'rgba(201,168,76,0.2)', color: '#e8c97a',
      padding: '1px 6px', borderRadius: '4px', ...style
    }}>partiel</span>
  )
}

export default function CalendrierPlanning({ planning, uniteRevision, version = 'warsh' }) {
  const today = aujourdhui()
  const [annee, setAnnee] = useState(() => Number(today.slice(0, 4)))
  const [mois, setMois] = useState(() => Number(today.slice(5, 7)))
  const [jourSelectionne, setJourSelectionne] = useState(today)

  const premierJour = new Date(annee, mois - 1, 1).getDay()
  const decalage = premierJour === 0 ? 6 : premierJour - 1 // semaine lun → dim
  const nbJours = new Date(annee, mois, 0).getDate()

  function changerMois(delta) {
    const d = new Date(annee, mois - 1 + delta, 1)
    setAnnee(d.getFullYear())
    setMois(d.getMonth() + 1)
  }

  const revsSelection = planning[jourSelectionne] || []
  const dureeSelection = Math.round(revsSelection.reduce((acc, r) => acc + tempsRevision(r, uniteRevision, version), 0))

  const cases = [...Array(decalage).fill(null), ...Array.from({ length: nbJours }, (_, i) => i + 1)]

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
        <button type="button" onClick={() => changerMois(-1)} style={styleNav} aria-label="Mois précédent">‹</button>
        <div style={{ fontWeight: 700, fontSize: '15px', color: 'var(--text)', letterSpacing: '0.5px' }}>
          {MOIS_NOMS[mois - 1]} {annee}
        </div>
        <button type="button" onClick={() => changerMois(1)} style={styleNav} aria-label="Mois suivant">›</button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '4px', marginBottom: '6px' }}>
        {JOURS_SEMAINE.map(j => (
          <div key={j} style={{ textAlign: 'center', fontSize: '10px', fontWeight: 700, letterSpacing: '1px', color: 'var(--text-dim)', padding: '4px 0' }}>{j}</div>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gridAutoRows: '64px', gap: '4px' }}>
        {cases.map((jour, i) => {
          if (!jour) return <div key={`vide-${i}`} />
          const key = isoDate(new Date(annee, mois - 1, jour))
          const revs = planning[key] || []
          const aSession = !!planning[key]
          const isToday = key === today
          const isSelected = key === jourSelectionne
          return (
            <button key={key} type="button" onClick={() => setJourSelectionne(key)} aria-pressed={isSelected}
              aria-label={`${formatJour(key)} : ${revs.length} révision(s)`}
              style={{
                borderRadius: '8px',
                border: `1px solid ${isSelected ? 'rgba(201,168,76,0.6)' : isToday ? 'rgba(201,168,76,0.3)' : aSession ? 'rgba(45,138,78,0.25)' : 'rgba(255,255,255,0.04)'}`,
                background: isSelected ? 'rgba(201,168,76,0.15)' : isToday ? 'rgba(201,168,76,0.06)' : aSession ? 'rgba(45,138,78,0.06)' : 'rgba(255,255,255,0.02)',
                cursor: aSession ? 'pointer' : 'default',
                display: 'flex', flexDirection: 'column', alignItems: 'stretch',
                padding: '4px 3px 3px 4px', transition: 'all 0.15s',
                height: '64px', overflow: 'hidden', minWidth: 0
              }}>
              <span style={{
                fontSize: '10px', fontWeight: isToday ? 800 : 500,
                color: isSelected || isToday ? 'var(--gold)' : aSession ? 'var(--text)' : 'rgba(240,235,224,0.3)',
                lineHeight: 1, textAlign: 'right', flexShrink: 0, marginBottom: '3px'
              }}>{jour}</span>

              {aSession && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', overflow: 'hidden', flex: 1 }}>
                  {revs.slice(0, 2).map((rev, ri) => {
                    const partiel = rev.partiel && rev.pages_corpus
                    return (
                      <div key={ri} style={{
                        fontSize: '9px', fontWeight: 700, padding: '1px 4px', borderRadius: '3px',
                        background: partiel ? 'rgba(201,168,76,0.2)' : isSelected ? 'rgba(201,168,76,0.22)' : 'rgba(45,138,78,0.25)',
                        color: partiel ? '#e8c97a' : isSelected ? 'var(--gold)' : '#81c784',
                        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                        lineHeight: '1.5', flexShrink: 0, minWidth: 0
                      }}>{labelCourt(rev)}</div>
                    )
                  })}
                  {revs.length > 2 && (
                    <div style={{ fontSize: '8px', color: 'var(--text-dim)', lineHeight: 1, flexShrink: 0, paddingLeft: '2px' }}>+{revs.length - 2}</div>
                  )}
                </div>
              )}
            </button>
          )
        })}
      </div>

      <div style={{
        marginTop: '20px', padding: '16px 18px',
        background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(201,168,76,0.15)', borderRadius: '14px'
      }}>
        <div style={{ marginBottom: revsSelection.length > 0 ? '12px' : 0 }}>
          <div style={{ fontSize: '13px', fontWeight: 700, color: jourSelectionne === today ? 'var(--gold)' : 'var(--text)' }}>
            {formatJour(jourSelectionne)}
            {jourSelectionne === today && (
              <span style={{ marginLeft: '8px', fontSize: '10px', background: 'rgba(201,168,76,0.2)', color: 'var(--gold)', padding: '2px 8px', borderRadius: '50px', letterSpacing: '1px', textTransform: 'uppercase', fontWeight: 700 }}>
                Aujourd'hui
              </span>
            )}
          </div>
          {revsSelection.length > 0 && (
            <div style={{ fontSize: '12px', color: 'var(--text-dim)', marginTop: '2px' }}>
              {revsSelection.length} unité{revsSelection.length > 1 ? 's' : ''} · {dureeSelection} min estimées
            </div>
          )}
        </div>
        {revsSelection.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {revsSelection.map((rev, i) => <PastilleDetail key={i} rev={rev} version={version} />)}
          </div>
        ) : (
          <div style={{ fontSize: '13px', color: 'var(--text-dim)', fontStyle: 'italic' }}>Pas de session ce jour</div>
        )}
      </div>
    </div>
  )
}
