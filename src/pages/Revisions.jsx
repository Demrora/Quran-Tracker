import { useState, useEffect, useMemo } from 'react'
import {
  chargerUtilisateur, enregistrerUtilisateur, chargerCorpus,
  chargerRevisions, mettreAJourRevision
} from '../lib/db'
import {
  calculerProchainIntervalle, nouveauScore, getRevisionsDuJour,
  getChevauchement, tempsRevision, pagesRevision
} from '../lib/revision'
import { aujourdhui, dansNJours, formatJour } from '../lib/dates'
import { labelPages, souratesDesPages } from '../lib/mapping'
import { corpusEnPages } from '../lib/chunks'
import CarteCoran from '../components/CarteCoran'
import ParametrageRevision from '../components/ParametrageRevision'
import { planifierRappels } from '../lib/rappels'
import { BadgePartiel } from '../components/CalendrierPlanning'
import { SectionTag, SectionTitle, SectionSub, Chargement, MessageErreur } from '../components/ui'

const NIVEAUX = [
  { niveau: 'fluide', label: 'Fluide', desc: 'Parfait, sans hésitation', bg: 'linear-gradient(135deg, rgba(61,184,106,0.25), rgba(26,92,46,0.15))', border: 'rgba(61,184,106,0.35)', color: '#a8f0c0' },
  { niveau: 'hesitant', label: 'Hésitant', desc: 'Quelques hésitations', bg: 'linear-gradient(135deg, rgba(100,180,80,0.25), rgba(40,110,50,0.15))', border: 'rgba(100,180,80,0.35)', color: '#c8f0a0' },
  { niveau: 'erreurs', label: "Beaucoup d'erreurs", desc: 'Erreurs fréquentes', bg: 'linear-gradient(135deg, rgba(200,150,40,0.25), rgba(160,100,20,0.15))', border: 'rgba(200,150,40,0.35)', color: '#f0d080' },
  { niveau: 'bloque', label: 'Bloqué', desc: 'Impossible de réciter', bg: 'linear-gradient(135deg, rgba(201,120,40,0.25), rgba(160,80,20,0.15))', border: 'rgba(201,120,40,0.35)', color: '#f0b060' },
]

const boutonOr = {
  padding: '13px 32px', background: 'linear-gradient(135deg, #c9a84c, #a07830)',
  color: '#071a0e', border: 'none', borderRadius: '50px',
  fontSize: '14px', fontWeight: 700, cursor: 'pointer', boxShadow: '0 4px 20px rgba(201,168,76,0.25)'
}

function formatTemps(s) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

// Chronomètre basé sur l'heure de fin (reste juste même si l'onglet passe en arrière-plan)
function useChrono() {
  const [etat, setEtat] = useState('attente') // attente | actif | termine
  const [fin, setFin] = useState(0)
  const [restant, setRestant] = useState(0)

  useEffect(() => {
    if (etat !== 'actif') return
    const id = setInterval(() => {
      const r = Math.max(0, Math.round((fin - Date.now()) / 1000))
      setRestant(r)
      if (r === 0) setEtat('termine')
    }, 250)
    return () => clearInterval(id)
  }, [etat, fin])

  return {
    etat, restant,
    demarrer(minutes) {
      const secondes = Math.round(minutes * 60)
      setFin(Date.now() + secondes * 1000)
      setRestant(secondes)
      setEtat('actif')
    },
    passer: () => setEtat('termine'),
    reinitialiser: () => setEtat('attente'),
  }
}

function Revisions() {
  const version = 'warsh'
  const [etape, setEtape] = useState('chargement') // chargement | parametrage | session | termine
  const [erreur, setErreur] = useState(null)
  const [parametres, setParametres] = useState(null)
  const [corpus, setCorpus] = useState([]) // [{ page, sourate_num }]
  const [revisions, setRevisions] = useState([]) // toutes les révisions
  const [file, setFile] = useState([]) // révisions de la session en cours
  const [index, setIndex] = useState(0)
  const [dateBonus, setDateBonus] = useState(null) // session avancée (« prendre de l'avance »)
  const chrono = useChrono()

  async function chargerTout() {
    try {
      const [user, corpusRows, revs] = await Promise.all([chargerUtilisateur(), chargerCorpus(), chargerRevisions()])
      setParametres(user)
      setCorpus(corpusRows.map(d => ({ page: d.valeur, sourate_num: d.sourate_num })))
      setRevisions(revs)
      if (!user?.frequence || !user.temps_session || !user.unite_revision || revs.length === 0) {
        setEtape('parametrage')
        return
      }
      const duJour = getRevisionsDuJour(revs)
      setFile(duJour)
      setIndex(0)
      setEtape(duJour.length > 0 ? 'session' : 'termine')
    } catch (e) {
      setErreur(`Impossible de charger tes révisions : ${e.message}`)
      setEtape('parametrage')
    }
  }

  useEffect(() => {
    (async () => { await chargerTout() })()
  }, [])

  const pagesCorpus = useMemo(
    () => corpusEnPages(corpus.map(c => ({ valeur: c.page, sourate_num: c.sourate_num })), version),
    [corpus]
  )

  async function sauvegarderParametres(params) {
    try {
      await enregistrerUtilisateur(params)
      planifierRappels(params) // les rappels suivent la nouvelle fréquence
      await chargerTout()
    } catch (e) {
      setErreur(`Échec de l'enregistrement : ${e.message}`)
    }
  }

  async function validerRevision(niveau) {
    const rev = file[index]
    const nbRevisions = rev.nb_revisions + 1
    const intervalle = calculerProchainIntervalle(rev.intervalle, niveau, nbRevisions)
    const patch = {
      intervalle,
      nb_revisions: nbRevisions,
      derniere_revision: aujourdhui(),
      prochaine_revision: dansNJours(intervalle),
      score: nouveauScore(rev.score, niveau),
    }
    try {
      await mettreAJourRevision(rev.id, patch)
    } catch (e) {
      setErreur(`Révision non enregistrée : ${e.message}`)
      return
    }
    setErreur(null)
    setRevisions(rs => rs.map(r => (r.id === rev.id ? { ...r, ...patch } : r))) // garde la « prochaine session » à jour
    chrono.reinitialiser()
    if (index + 1 >= file.length) setEtape('termine')
    else setIndex(index + 1)
  }

  function lancerSessionBonus(date) {
    setFile(revisions.filter(r => r.prochaine_revision === date))
    setDateBonus(date)
    setIndex(0)
    chrono.reinitialiser()
    setEtape('session')
  }

  if (etape === 'chargement') return <Chargement />

  const carte = <CarteCoran corpus={corpus} version={version} />

  if (etape === 'parametrage') return (
    <div>
      {carte}
      <MessageErreur>{erreur}</MessageErreur>
      <SectionTag>Rythme</SectionTag>
      <SectionTitle>Configure tes révisions</SectionTitle>
      <SectionSub>Ces paramètres déterminent ton planning quotidien</SectionSub>
      <ParametrageRevision parametres={parametres} onSave={sauvegarderParametres} version={version} />
    </div>
  )

  if (etape === 'session' && file.length > 0) {
    const rev = file[index]
    const unite = parametres.unite_revision || parametres.unite
    const tempsUnite = tempsRevision(rev, unite, version)
    const tempsTotal = Math.round(file.reduce((acc, r) => acc + tempsRevision(r, unite, version), 0))
    const progression = Math.round((index / file.length) * 100)
    const pages = pagesRevision(rev)
    const sousInfos = [souratesDesPages(pages, version).join(' · '), labelPages(pages)].filter(Boolean).join(' · ')
    // Chevauchement calculé sur les pages réellement révisées (et non l'unité entière)
    const chevauchements = getChevauchement(pages, parametres.mode_chevauchement, pagesCorpus)

    return (
      <div>
        {carte}
        <SectionTag>{dateBonus ? `Session du ${formatJour(dateBonus, { day: 'numeric', month: 'long' })}` : 'Révisions du jour'}</SectionTag>
        <SectionTitle>Bismillah</SectionTitle>
        <SectionSub>{file.length} unités · environ {tempsTotal} min</SectionSub>
        <MessageErreur>{erreur}</MessageErreur>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px' }}>
          <div style={{ flex: 1, height: '3px', background: 'rgba(255,255,255,0.07)', borderRadius: '2px', overflow: 'hidden' }}
            role="progressbar" aria-valuenow={progression} aria-valuemin={0} aria-valuemax={100}>
            <div style={{ height: '100%', borderRadius: '2px', background: 'linear-gradient(90deg, var(--green-light), var(--gold))', width: `${progression}%`, transition: 'width 0.5s' }} />
          </div>
          <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-dim)', whiteSpace: 'nowrap' }}>{index + 1} / {file.length}</div>
        </div>

        <div style={{ display: 'flex', gap: '10px', marginBottom: '20px', flexWrap: 'wrap' }}>
          {[`${file.length} unités`, `${tempsTotal} min estimées`, `${unite} · Warsh`].map(t => (
            <div key={t} style={{
              padding: '6px 14px', borderRadius: '50px', background: 'rgba(255,255,255,0.04)',
              border: '1px solid rgba(255,255,255,0.07)', fontSize: '12px', fontWeight: 500, color: 'var(--text-dim)'
            }}>{t}</div>
          ))}
        </div>

        <div style={{
          background: 'linear-gradient(145deg, rgba(26,92,46,0.12), rgba(7,26,14,0.6))',
          border: '1px solid rgba(201,168,76,0.22)', borderRadius: '24px', padding: '40px 24px',
          textAlign: 'center', position: 'relative', overflow: 'hidden', marginBottom: '16px'
        }}>
          <div aria-hidden style={{
            position: 'absolute', fontFamily: 'Amiri, serif', fontSize: '240px', color: 'rgba(201,168,76,0.03)',
            right: '-20px', bottom: '-50px', lineHeight: 1, pointerEvents: 'none', userSelect: 'none'
          }}>ب</div>

          <div className="section-tag" style={{ marginBottom: '14px' }}>À réciter</div>

          <div style={{ fontSize: rev.partiel ? '32px' : '40px', fontWeight: 800, color: rev.partiel ? '#e8c97a' : 'var(--text)', letterSpacing: '-1.5px', lineHeight: 1.1, marginBottom: '10px' }}>
            {rev.chunk_label || `${unite} ${rev.valeur}`}
            {rev.partiel && <BadgePartiel style={{ marginLeft: '10px', fontSize: '11px', letterSpacing: '1px', padding: '3px 8px', borderRadius: '6px', verticalAlign: 'middle' }} />}
          </div>

          {sousInfos && <div style={{ fontSize: '13px', color: 'var(--text-dim)', marginBottom: '20px', fontStyle: 'italic' }}>{sousInfos}</div>}

          {rev.nb_revisions > 0 && (
            <div style={{ fontSize: '13px', color: 'var(--text-dim)', marginBottom: '16px' }}>
              {rev.nb_revisions} révision{rev.nb_revisions > 1 ? 's' : ''} · dernière le {formatJour(rev.derniere_revision, { day: 'numeric', month: 'long' })}
            </div>
          )}

          {chevauchements.length > 0 && (
            <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', marginBottom: '24px', flexWrap: 'wrap' }}>
              {chevauchements.map(({ page, position }) => (
                <div key={page} style={{
                  padding: '5px 14px', borderRadius: '50px', fontSize: '12px', fontWeight: 600,
                  background: position === 'avant' ? 'rgba(230,81,0,0.12)' : 'rgba(45,138,78,0.12)',
                  border: `1px solid ${position === 'avant' ? 'rgba(230,81,0,0.25)' : 'rgba(45,138,78,0.25)'}`,
                  color: position === 'avant' ? '#ffb74d' : '#81c784'
                }}>
                  {position === 'avant' ? '← ' : ''}p.{page}{position === 'apres' ? ' →' : ''}
                </div>
              ))}
            </div>
          )}

          {chrono.etat === 'attente' && (
            <button type="button" onClick={() => chrono.demarrer(tempsUnite)} style={boutonOr}>
              Commencer · {tempsUnite < 1 ? `${Math.round(tempsUnite * 60)}s` : `${tempsUnite} min`}
            </button>
          )}
          {chrono.etat === 'actif' && (
            <div>
              <div style={{
                width: '120px', height: '120px', borderRadius: '50%', border: '2px solid rgba(201,168,76,0.12)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px', position: 'relative'
              }}>
                <div style={{
                  position: 'absolute', inset: '-2px', borderRadius: '50%', border: '2px solid transparent',
                  borderTopColor: 'var(--gold)', borderRightColor: 'rgba(201,168,76,0.4)', animation: 'spin 3s linear infinite'
                }} />
                <div role="timer" style={{ fontSize: '28px', fontWeight: 700, color: 'var(--gold)', letterSpacing: '-1px' }}>
                  {formatTemps(chrono.restant)}
                </div>
              </div>
              <button type="button" onClick={chrono.passer} style={{
                padding: '10px 24px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '50px', color: 'var(--text-dim)', fontSize: '13px', fontWeight: 500, cursor: 'pointer'
              }}>Passer</button>
            </div>
          )}
          {chrono.etat === 'termine' && <div style={{ color: '#7ac49a', fontWeight: 600, fontSize: '14px' }}>Temps écoulé</div>}
        </div>

        {chrono.etat === 'termine' && (
          <>
            <div className="section-tag" style={{ textAlign: 'center', fontSize: '11px', letterSpacing: '2.5px', marginBottom: '14px' }}>
              Comment s'est passée la récitation ?
            </div>
            <div className="grille-2" style={{ gap: '10px' }}>
              {NIVEAUX.map(({ niveau, label, desc, bg, border, color }) => (
                <button key={niveau} type="button" onClick={() => validerRevision(niveau)} style={{
                  padding: '18px 16px', borderRadius: '16px', border: `1px solid ${border}`,
                  background: bg, color, textAlign: 'left', cursor: 'pointer', transition: 'all 0.2s'
                }}>
                  <div style={{ fontSize: '14px', fontWeight: 700, marginBottom: '4px' }}>{label}</div>
                  <div style={{ fontSize: '12px', opacity: 0.65 }}>{desc}</div>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    )
  }

  // ── Écran TERMINÉ ──
  const today = aujourdhui()
  const prochaineSession = revisions.map(r => r.prochaine_revision).filter(d => d > today).sort()[0] ?? null

  return (
    <div>
      {carte}
      <MessageErreur>{erreur}</MessageErreur>
      <div style={{ textAlign: 'center', padding: '40px 20px 24px' }}>
        <div className="section-tag" style={{ marginBottom: '16px' }}>{dateBonus ? 'Session bonus terminée' : 'Session terminée'}</div>
        <div style={{ fontSize: '32px', fontWeight: 800, color: 'var(--text)', letterSpacing: '-1px', marginBottom: '10px' }}>Barakallahu fik</div>
        {file.length > 0 && (
          <div style={{ fontSize: '14px', color: 'var(--text-dim)', marginBottom: '8px' }}>
            Tu as révisé <span style={{ color: 'var(--text)', fontWeight: 600 }}>{file.length} unité{file.length > 1 ? 's' : ''}</span> aujourd'hui
          </div>
        )}
      </div>

      {prochaineSession ? (
        <div style={{ margin: '0 0 20px', padding: '20px 24px', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(201,168,76,0.2)', borderRadius: '18px', textAlign: 'center' }}>
          <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '2px', textTransform: 'uppercase', color: 'var(--text-dim)', marginBottom: '8px' }}>
            Prendre de l'avance
          </div>
          <div style={{ fontSize: '14px', color: 'var(--text)', marginBottom: '16px', lineHeight: 1.5 }}>
            La prochaine session est prévue <span style={{ color: 'var(--gold)', fontWeight: 700 }}>{formatJour(prochaineSession)}</span>.
            <br />
            <span style={{ fontSize: '13px', color: 'var(--text-dim)' }}>Tu peux la faire maintenant si tu as encore de l'énergie.</span>
          </div>
          <button type="button" onClick={() => lancerSessionBonus(prochaineSession)} style={{
            padding: '13px 28px', background: 'rgba(201,168,76,0.12)', border: '1px solid rgba(201,168,76,0.35)',
            borderRadius: '50px', color: 'var(--gold)', fontSize: '14px', fontWeight: 700, cursor: 'pointer', transition: 'all 0.2s'
          }}>
            Commencer la session du {formatJour(prochaineSession, { day: 'numeric', month: 'long' })}
          </button>
        </div>
      ) : (
        <div style={{ textAlign: 'center', fontSize: '13px', color: 'var(--text-dim)', marginBottom: '24px' }}>Reviens demain pour continuer</div>
      )}
    </div>
  )
}

export default Revisions
