import { useMemo, useState } from 'react'
import { getEntrees, getHizbs, calculerPourcentage, cleEntree, NB_PAGES } from '../lib/mapping'

const CX = 150, CY = 150, R_EXT = 130, R_INT = 85
const ECART = 1.5
const ANGLE = 360 / 60

function arcPath(r, debut, fin) {
  const rad = deg => (deg * Math.PI) / 180
  const x1 = CX + r * Math.cos(rad(debut)), y1 = CY + r * Math.sin(rad(debut))
  const x2 = CX + r * Math.cos(rad(fin)), y2 = CY + r * Math.sin(rad(fin))
  return `M ${x1} ${y1} A ${r} ${r} 0 ${fin - debut > 180 ? 1 : 0} 1 ${x2} ${y2}`
}

function couleurArc(pct) {
  if (pct === 0) return 'rgba(255,255,255,0.06)'
  if (pct < 34) return 'rgba(26,92,46,0.4)'
  if (pct < 67) return 'rgba(45,138,78,0.6)'
  if (pct < 100) return 'rgba(61,184,106,0.75)'
  return '#3db86a'
}

const LEGENDE = [
  { color: 'rgba(255,255,255,0.06)', label: 'Non mémorisé' },
  { color: 'rgba(45,138,78,0.6)', label: 'Partiel' },
  { color: '#3db86a', label: 'Mémorisé' },
]

const texte = { fontFamily: 'Plus Jakarta Sans, sans-serif', textAnchor: 'middle' }

// corpus = [{ page, sourate_num }]
export default function CarteCoran({ corpus, version = 'warsh' }) {
  const [survole, setSurvole] = useState(null)

  // Recalculé uniquement quand le corpus change (pas à chaque survol)
  const { pctHizbs, pctGlobal } = useMemo(() => {
    const set = new Set(corpus.map(c => cleEntree(c.page, c.sourate_num)))
    return {
      pctHizbs: getHizbs().map(h => calculerPourcentage(getEntrees('hizb', h, version), set)),
      pctGlobal: Math.round((new Set(corpus.map(c => c.page)).size / NB_PAGES) * 100),
    }
  }, [corpus, version])

  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '24px', marginBottom: '24px' }}>
      <div className="section-tag" style={{ marginBottom: '16px', alignSelf: 'flex-start' }}>Carte du Coran</div>

      <svg width="300" height="300" viewBox="0 0 300 300" role="img"
        aria-label={`Carte des 60 hizbs : ${pctGlobal} % mémorisé`} style={{ maxWidth: '100%', height: 'auto' }}>
        {pctHizbs.map((pct, i) => {
          const hizb = i + 1
          const actif = survole === hizb
          return (
            <path key={hizb}
              d={arcPath(actif ? R_EXT + 4 : R_EXT, i * ANGLE - 90 + ECART / 2, (i + 1) * ANGLE - 90 - ECART / 2)}
              fill="none" stroke={couleurArc(pct)}
              strokeWidth={R_EXT - R_INT + (actif ? 6 : 0)}
              style={{ transition: 'all 0.2s', cursor: 'pointer' }}
              onMouseEnter={() => setSurvole(hizb)}
              onMouseLeave={() => setSurvole(null)}>
              <title>{`Hizb ${hizb} : ${pct} %`}</title>
            </path>
          )
        })}

        <circle cx={CX} cy={CY} r={R_INT - 4} fill="rgba(7,26,14,0.9)" />

        {survole ? (
          <g style={texte}>
            <text x={CX} y={CY - 20} fill="rgba(240,235,224,0.5)" fontSize="11">Hizb</text>
            <text x={CX} y={CY + 20} fill="var(--gold)" fontSize="32" fontWeight="800">{survole}</text>
            <text x={CX} y={CY + 38} fill="#3db86a" fontSize="12" fontWeight="600">{pctHizbs[survole - 1]}%</text>
          </g>
        ) : (
          <g style={texte}>
            <text x={CX} y={CY - 22} fill="rgba(240,235,224,0.45)" fontSize="11">mémorisé</text>
            <text x={CX} y={CY + 18} fill="var(--gold)" fontSize="32" fontWeight="800">{pctGlobal}%</text>
          </g>
        )}
      </svg>

      <div style={{ display: 'flex', gap: '16px', marginTop: '4px', flexWrap: 'wrap', justifyContent: 'center' }}>
        {LEGENDE.map(({ color, label }) => (
          <div key={label} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <div style={{ width: '10px', height: '10px', borderRadius: '3px', background: color }} />
            <span style={{ fontSize: '11px', color: 'var(--text-dim)' }}>{label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
