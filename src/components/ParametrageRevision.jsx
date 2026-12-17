import { useState } from 'react'
import { chargerCorpus, remplacerRevisions } from '../lib/db'
import { construirePlanning, NB_JOURS_PLANNING } from '../lib/planning'
import { Card, FieldLabel, ParamBtns, MessageErreur } from './ui'
import CalendrierPlanning from './CalendrierPlanning'

const JOURS_SEMAINE = [
  { num: 1, label: 'Lundi' }, { num: 2, label: 'Mardi' }, { num: 3, label: 'Mercredi' },
  { num: 4, label: 'Jeudi' }, { num: 5, label: 'Vendredi' }, { num: 6, label: 'Samedi' },
  { num: 0, label: 'Dimanche' },
]

const ETAPES_ANIMATION = [
  'Analyse du corpus…',
  'Calcul des intervalles…',
  'Optimisation de la fréquence…',
  'Génération du planning…',
  'Finalisation…',
]
const DUREE_ETAPE_MS = 400

const TEMPS_MIN = 5, TEMPS_MAX = 180
const borner = v => Math.min(TEMPS_MAX, Math.max(TEMPS_MIN, Number.isFinite(v) ? v : 30))
const pause = ms => new Promise(r => setTimeout(r, ms))

// Sélecteur des jours de session (1 ou 2 jours selon la fréquence)
function DayPicker({ frequence, jours2x, onToggle2x, jour1x, onChoisir1x }) {
  if (frequence === 'quotidien') return null
  const is2x = frequence === '2x_semaine'
  return (
    <div style={{ marginTop: '14px' }}>
      <div style={{ fontSize: '11px', color: 'var(--text-dim)', marginBottom: '10px', letterSpacing: '0.5px' }}>
        {is2x ? `Choisis 2 jours (${jours2x.length}/2 sélectionné${jours2x.length > 1 ? 's' : ''})` : 'Choisis le jour'}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
        {JOURS_SEMAINE.map(({ num, label }) => {
          const active = is2x ? jours2x.includes(num) : jour1x === num
          return (
            <button key={num} type="button" aria-pressed={active}
              onClick={() => (is2x ? onToggle2x(num) : onChoisir1x(num))}
              className={`pilule${active ? ' active' : ''}`}
              style={{ padding: '7px 14px', fontSize: '12px', fontWeight: active ? 700 : 500 }}>
              {label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export default function ParametrageRevision({ parametres, onSave, version = 'warsh' }) {
  const unite = parametres?.unite || 'hizb' // choisie dans la page Paramétrage
  const joursInit = parametres?.jours_choisis
  const [frequence, setFrequence] = useState(parametres?.frequence || 'quotidien')
  const [tempsSession, setTempsSession] = useState(parametres?.temps_session || 30)
  const [modeChevauchement, setModeChevauchement] = useState(parametres?.mode_chevauchement || 'leger')
  const [jours2x, setJours2x] = useState(joursInit?.length === 2 ? joursInit : [1, 4])
  const [jour1x, setJour1x] = useState(joursInit?.length === 1 ? joursInit[0] : 1)
  const [planification, setPlanification] = useState(null)
  const [etapeAnimation, setEtapeAnimation] = useState(0)
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState(null)

  function toggleJour2x(num) {
    if (jours2x.includes(num)) {
      if (jours2x.length > 1) setJours2x(jours2x.filter(d => d !== num))
    } else {
      setJours2x(jours2x.length < 2 ? [...jours2x, num] : [jours2x[1], num]) // remplace le plus ancien
    }
  }

  const params = () => ({
    frequence,
    temps_session: borner(tempsSession),
    unite_revision: unite,
    mode_chevauchement: modeChevauchement,
    jours_choisis: frequence === '2x_semaine' ? jours2x : frequence === '1x_semaine' ? [jour1x] : null,
  })

  const reinitialiser = setter => v => { setter(v); setPlanification(null) }

  async function animer() {
    for (let i = 0; i < ETAPES_ANIMATION.length; i++) {
      setEtapeAnimation(i)
      await pause(DUREE_ETAPE_MS)
    }
  }

  async function genererPlanning() {
    setEnCours(true)
    setErreur(null)
    setPlanification(null)
    setTempsSession(borner(tempsSession))
    try {
      const [, result] = await Promise.all([animer(), (async () => {
        const corpus = await chargerCorpus()
        const res = construirePlanning(corpus, params(), version)
        // On n'écrase le planning en base que s'il est valide
        if (!res.erreur) await remplacerRevisions(res.lignes)
        return res
      })()])
      setPlanification(result)
    } catch (e) {
      setErreur(`Échec de la génération : ${e.message}`)
    } finally {
      setEnCours(false)
    }
  }

  return (
    <Card>
      <FieldLabel>Fréquence</FieldLabel>
      <ParamBtns value={frequence} onChange={reinitialiser(setFrequence)} options={[
        { val: 'quotidien', label: 'Tous les jours' },
        { val: '2x_semaine', label: '2x par semaine' },
        { val: '1x_semaine', label: '1x par semaine' },
      ]} />
      <DayPicker frequence={frequence} jours2x={jours2x} onToggle2x={toggleJour2x} jour1x={jour1x} onChoisir1x={setJour1x} />

      <FieldLabel>Durée par session</FieldLabel>
      <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
        {[15, 30, 45, 60].map(t => (
          <button key={t} type="button" onClick={() => setTempsSession(t)} aria-pressed={tempsSession === t}
            className={`pilule${tempsSession === t ? ' active' : ''}`} style={{ padding: '9px 18px' }}>
            {t} min
          </button>
        ))}
        <input type="number" min={TEMPS_MIN} max={TEMPS_MAX} value={tempsSession} aria-label="Durée personnalisée en minutes"
          onChange={e => setTempsSession(parseInt(e.target.value, 10) || '')}
          onBlur={() => setTempsSession(borner(tempsSession))}
          style={{
            width: '70px', padding: '9px 12px', borderRadius: '50px',
            border: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.03)',
            color: 'var(--text)', fontSize: '13px', textAlign: 'center'
          }} />
      </div>

      <FieldLabel>Chevauchement</FieldLabel>
      <ParamBtns value={modeChevauchement} onChange={setModeChevauchement} options={[
        { val: 'aucun', label: 'Aucun', desc: "Révise uniquement l'unité" },
        { val: 'leger', label: 'Léger', desc: '2 pages avant / après' },
        { val: 'renforce', label: 'Renforcé', desc: '5 pages avant / après' },
      ]} />

      <button type="button" onClick={genererPlanning} disabled={enCours} style={{
        marginTop: '32px', width: '100%', padding: '16px',
        background: enCours ? 'rgba(201,168,76,0.06)' : 'rgba(201,168,76,0.12)',
        border: '1px solid rgba(201,168,76,0.4)', borderRadius: '14px', color: 'var(--gold)',
        fontSize: '14px', fontWeight: 700, cursor: enCours ? 'default' : 'pointer',
        letterSpacing: '0.5px', transition: 'all 0.3s'
      }}>
        {enCours ? ETAPES_ANIMATION[etapeAnimation] : `Générer le planning ${NB_JOURS_PLANNING} jours`}
      </button>

      {enCours && (
        <div style={{ marginTop: '16px', height: '2px', background: 'rgba(255,255,255,0.05)', borderRadius: '1px', overflow: 'hidden' }}>
          <div style={{
            height: '100%', borderRadius: '1px',
            background: 'linear-gradient(90deg, var(--gold), var(--green-light))',
            width: `${((etapeAnimation + 1) / ETAPES_ANIMATION.length) * 100}%`,
            transition: `width ${DUREE_ETAPE_MS}ms ease`
          }} />
        </div>
      )}

      <MessageErreur>{erreur || (planification?.erreur && planification.message)}</MessageErreur>

      {planification && !planification.erreur && (
        <div style={{ marginTop: '28px' }}>
          <div className="section-tag" style={{ marginBottom: '16px' }}>Planning {NB_JOURS_PLANNING} jours</div>
          <CalendrierPlanning planning={planification.planning} uniteRevision={unite} version={version} />
          <button type="button" onClick={() => onSave(params())} style={{
            marginTop: '24px', width: '100%', padding: '16px',
            background: 'linear-gradient(135deg, #1a5c2e, #2d8a4e)',
            border: '1px solid rgba(45,138,78,0.4)', borderRadius: '14px', color: 'white',
            fontSize: '14px', fontWeight: 700, cursor: 'pointer',
            letterSpacing: '0.5px', boxShadow: '0 4px 24px rgba(26,92,46,0.25)'
          }}>
            Démarrer les révisions
          </button>
        </div>
      )}
    </Card>
  )
}
