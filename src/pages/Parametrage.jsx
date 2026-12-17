import { useState, useEffect, useMemo } from 'react'
import {
  chargerUtilisateur, enregistrerUtilisateur, chargerCorpus,
  ajouterAuCorpus, retirerDuCorpus, chargerRevisions, supprimerRevisions
} from '../lib/db'
import {
  getSourates, getHizbs, getEntrees, nomSourate,
  calculerPourcentage, cleEntree, NB_PAGES
} from '../lib/mapping'
import { SectionTag, SectionTitle, SectionSub, Card, Chargement, MessageErreur } from '../components/ui'

const PAGES = Array.from({ length: NB_PAGES }, (_, i) => i + 1)
const LABELS_QUART = ['¼', '½', '¾', '1']

const UNITES = [
  { val: 'page', label: 'Page', count: `${NB_PAGES} pages`, letter: 'P' },
  { val: 'sourate', label: 'Sourate', count: '114 sourates', letter: 'S' },
  { val: 'hizb', label: 'Hizb', count: '60 hizbs', letter: 'H' },
  { val: 'quart', label: 'Quart', count: '240 quarts', letter: 'Q' },
]

// Couleurs gradation corpus
function corpusCouleur(pct) {
  if (pct === 0) return { bg: 'rgba(255,255,255,0.025)', border: 'rgba(255,255,255,0.06)', color: 'var(--text-dim)' }
  if (pct < 34) return { bg: 'rgba(26,92,46,0.2)', border: 'rgba(45,138,78,0.25)', color: '#7ac49a' }
  if (pct < 67) return { bg: 'rgba(26,92,46,0.4)', border: 'rgba(45,138,78,0.45)', color: '#9ee6b8' }
  if (pct < 100) return { bg: 'rgba(26,92,46,0.6)', border: 'rgba(61,184,106,0.5)', color: '#b8f0cc' }
  return { bg: 'linear-gradient(145deg, rgba(26,92,46,0.8), rgba(13,51,25,0.8))', border: 'rgba(61,184,106,0.6)', color: '#d4f7e0' }
}

// Bouton coloré selon le % de l'unité présent dans le corpus
function BoutonUnite({ entrees, corpusSet, onToggle, style, title, children }) {
  const pct = calculerPourcentage(entrees, corpusSet)
  const c = corpusCouleur(pct)
  return (
    <button type="button" onClick={() => onToggle(entrees)} aria-pressed={pct === 100} title={title}
      style={{ border: `1px solid ${c.border}`, background: c.bg, color: c.color, cursor: 'pointer', transition: 'all 0.15s', ...style }}>
      {typeof children === 'function' ? children(pct) : children}
    </button>
  )
}

function Parametrage() {
  const version = 'warsh'
  const [chargement, setChargement] = useState(true)
  const [erreur, setErreur] = useState(null)
  const [unite, setUnite] = useState('')
  const [corpus, setCorpus] = useState([]) // [{ page, sourate_num }]
  const [sauvegarde, setSauvegarde] = useState(false)

  const corpusSet = useMemo(() => new Set(corpus.map(c => cleEntree(c.page, c.sourate_num))), [corpus])

  async function rechargerCorpus() {
    const rows = await chargerCorpus()
    setCorpus(rows.map(d => ({ page: d.valeur, sourate_num: d.sourate_num })))
  }

  useEffect(() => {
    (async () => {
      try {
        const user = await chargerUtilisateur()
        if (user?.unite) setUnite(user.unite)
        await rechargerCorpus()
      } catch (e) {
        setErreur(`Impossible de charger tes données : ${e.message}`)
      } finally {
        setChargement(false)
      }
    })()
  }, [])

  async function choisirUnite(nouvelle) {
    if (nouvelle === unite) return
    setErreur(null)
    try {
      // Roadmap V0.9 : un planning construit dans une autre unité devient incohérent → on le supprime
      const revisions = unite ? await chargerRevisions() : []
      if (revisions.length > 0) {
        if (!confirm(`Changer d'unité supprime ton planning de révisions actuel (${revisions.length} révisions). Continuer ?`)) return
        await supprimerRevisions()
      }
      await enregistrerUtilisateur({ unite: nouvelle, version, unite_revision: nouvelle })
      setUnite(nouvelle)
      setSauvegarde(true)
      setTimeout(() => setSauvegarde(false), 2000)
    } catch (e) {
      setErreur(`Échec de l'enregistrement : ${e.message}`)
    }
  }

  async function toggleEntrees(entrees) {
    setErreur(null)
    const toutesValidees = entrees.every(e => corpusSet.has(cleEntree(e.page, e.sourate_num)))
    const precedent = corpus
    try {
      if (toutesValidees) {
        const aRetirer = new Set(entrees.map(e => cleEntree(e.page, e.sourate_num)))
        setCorpus(corpus.filter(c => !aRetirer.has(cleEntree(c.page, c.sourate_num))))
        await retirerDuCorpus(entrees)
      } else {
        const aAjouter = entrees.filter(e => !corpusSet.has(cleEntree(e.page, e.sourate_num)))
        setCorpus([...corpus, ...aAjouter.map(e => ({ page: e.page, sourate_num: e.sourate_num }))])
        await ajouterAuCorpus(aAjouter)
      }
    } catch (e) {
      setCorpus(precedent) // annule la mise à jour optimiste
      setErreur(`Échec de la mise à jour du corpus : ${e.message}`)
    }
  }

  const nbPages = useMemo(() => new Set(corpus.map(c => c.page)).size, [corpus])

  if (chargement) return <Chargement />

  const props = { corpusSet, onToggle: toggleEntrees }

  return (
    <div>
      <SectionTag>Configuration</SectionTag>
      <SectionTitle>Unité d'étude</SectionTitle>
      <SectionSub>Choisis comment tu organises ta mémorisation</SectionSub>
      <MessageErreur>{erreur}</MessageErreur>

      <div className="grille-unites">
        {UNITES.map(({ val, label, count, letter }) => {
          const active = unite === val
          return (
            <button key={val} type="button" onClick={() => choisirUnite(val)} aria-pressed={active} style={{
              padding: '22px 12px', borderRadius: '16px',
              border: `1px solid ${active ? 'rgba(201,168,76,0.45)' : 'rgba(255,255,255,0.07)'}`,
              background: active ? 'linear-gradient(145deg, rgba(201,168,76,0.18), rgba(201,168,76,0.04))' : 'rgba(255,255,255,0.03)',
              color: active ? 'var(--gold)' : 'var(--text-dim)',
              cursor: 'pointer', textAlign: 'center',
              boxShadow: active ? '0 0 24px rgba(201,168,76,0.1)' : 'none',
              transition: 'all 0.25s'
            }}>
              <div style={{
                width: '36px', height: '36px', borderRadius: '10px',
                margin: '0 auto 10px', display: 'flex',
                alignItems: 'center', justifyContent: 'center',
                background: active ? 'rgba(201,168,76,0.15)' : 'rgba(255,255,255,0.06)',
                fontSize: '14px', fontWeight: 700,
                color: active ? 'var(--gold)' : 'var(--text-dim)'
              }}>{letter}</div>
              <div style={{ fontSize: '13px', fontWeight: 600 }}>{label}</div>
              <div style={{ fontSize: '11px', color: active ? 'rgba(201,168,76,0.6)' : 'var(--text-dim)', marginTop: '3px' }}>{count}</div>
            </button>
          )
        })}
      </div>

      {sauvegarde && (
        <div role="status" style={{ color: '#7ac49a', fontSize: '13px', fontWeight: 600, marginBottom: '16px', letterSpacing: '0.3px' }}>
          Sauvegardé
        </div>
      )}

      {unite && (
        <Card>
          <SectionTag>Corpus mémorisé</SectionTag>
          <p style={{ fontSize: '13px', color: 'var(--text-dim)', marginBottom: '20px' }}>
            Sélectionne les {unite}s déjà mémorisés
          </p>

          {unite === 'page' && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
              {PAGES.map(p => (
                <BoutonUnite key={p} {...props} entrees={getEntrees('page', p, version)} title={`Page ${p}`}
                  style={{ width: '38px', height: '38px', borderRadius: '8px', fontSize: '11px', fontWeight: 600 }}>
                  {p}
                </BoutonUnite>
              ))}
            </div>
          )}

          {unite === 'sourate' && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {getSourates(version).map(({ num, nom }) => (
                <BoutonUnite key={num} {...props} entrees={getEntrees('sourate', num, version)}
                  style={{ padding: '8px 14px', borderRadius: '50px', fontSize: '13px', fontWeight: 600 }}>
                  {pct => `${num}. ${nom}${pct > 0 && pct < 100 ? ` · ${pct}%` : ''}`}
                </BoutonUnite>
              ))}
            </div>
          )}

          {unite === 'hizb' && (
            <div className="grille-hizbs">
              {getHizbs().map(num => {
                const entrees = getEntrees('hizb', num, version)
                return (
                  <BoutonUnite key={num} {...props} entrees={entrees}
                    style={{ padding: '10px 6px', borderRadius: '12px', textAlign: 'center' }}>
                    <div style={{ fontWeight: 700, fontSize: '14px' }}>{num}</div>
                    <div style={{ fontSize: '9px', opacity: 0.65, marginTop: '3px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {entrees[0]?.sourate_nom}
                    </div>
                  </BoutonUnite>
                )
              })}
            </div>
          )}

          {unite === 'quart' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {getHizbs().map(hizb => (
                <div key={hizb} style={{
                  display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap',
                  padding: '10px 14px', borderRadius: '12px',
                  background: 'rgba(255,255,255,0.02)',
                  border: '1px solid rgba(255,255,255,0.05)'
                }}>
                  <div style={{ minWidth: '140px' }}>
                    <span style={{ fontWeight: 700, fontSize: '13px', color: 'var(--text)' }}>Hizb {hizb}</span>
                    <span style={{ color: 'var(--text-dim)', fontSize: '12px' }}> — {nomSourate(getEntrees('hizb', hizb, version)[0]?.sourate_num, version)}</span>
                  </div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    {LABELS_QUART.map((label, i) => {
                      const q = (hizb - 1) * 4 + i + 1
                      return (
                        <BoutonUnite key={q} {...props} entrees={getEntrees('quart', q, version)} title={`Quart ${q}`}
                          style={{ width: '40px', height: '40px', borderRadius: '10px', fontSize: '13px', fontWeight: 700 }}>
                          {label}
                        </BoutonUnite>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div style={{ marginTop: '20px', fontSize: '13px', color: '#7ac49a', fontWeight: 600, letterSpacing: '0.3px' }}>
            {corpus.length} entrées · {nbPages} pages couvertes sur {NB_PAGES}
          </div>
        </Card>
      )}
    </div>
  )
}

export default Parametrage
