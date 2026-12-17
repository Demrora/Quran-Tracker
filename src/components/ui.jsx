// Petits composants de mise en page partagés par toutes les pages

export function SectionTag({ children, style }) {
  return <div className="section-tag" style={style}>{children}</div>
}

export function SectionTitle({ children }) {
  return <h1 className="section-title">{children}</h1>
}

export function SectionSub({ children }) {
  return <p className="section-sub">{children}</p>
}

export function Card({ children, style }) {
  return <div className="card" style={style}>{children}</div>
}

export function FieldLabel({ children }) {
  return <div className="section-tag field-label">{children}</div>
}

export function Chargement() {
  return <div className="chargement">Chargement…</div>
}

export function MessageErreur({ children }) {
  if (!children) return null
  return <div className="message-erreur" role="alert">{children}</div>
}

// Boutons « pilule » à choix unique
export function ParamBtns({ options, value, onChange }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
      {options.map(({ val, label, desc }) => {
        const active = value === val
        return (
          <button key={val} type="button" onClick={() => onChange(val)} aria-pressed={active}
            className={`pilule${active ? ' active' : ''}`}
            style={{ padding: desc ? '10px 16px' : '9px 18px', textAlign: desc ? 'left' : 'center' }}>
            {desc ? (
              <>
                <div style={{ fontWeight: 600 }}>{label}</div>
                <div style={{ fontSize: '11px', opacity: 0.65, marginTop: '2px' }}>{desc}</div>
              </>
            ) : label}
          </button>
        )
      })}
    </div>
  )
}
