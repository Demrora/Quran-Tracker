import { useState } from 'react'
import {
  connexion, inscription, envoyerLienReinitialisation, changerMotDePasse, useAuth
} from '../lib/auth'
import { MessageErreur } from '../components/ui'

const MIN_MDP = 8

const TEXTES = {
  connexion: { titre: 'Connexion', bouton: 'Se connecter', sous: 'Retrouve ton corpus et tes révisions.' },
  inscription: { titre: 'Créer un compte', bouton: 'Créer mon compte', sous: 'Tes données restent privées : toi seul peux les voir.' },
  oubli: { titre: 'Mot de passe oublié', bouton: 'Recevoir le lien', sous: 'Un lien pour choisir un nouveau mot de passe te sera envoyé.' },
  nouveau: { titre: 'Nouveau mot de passe', bouton: 'Enregistrer', sous: 'Choisis ton nouveau mot de passe.' },
}

export default function Connexion() {
  const { recuperation, finRecuperation } = useAuth()
  const [mode, setMode] = useState(recuperation ? 'nouveau' : 'connexion')
  const [email, setEmail] = useState('')
  const [mdp, setMdp] = useState('')
  const [erreur, setErreur] = useState(null)
  const [info, setInfo] = useState(null)
  const [envoi, setEnvoi] = useState(false)

  const modeActif = recuperation ? 'nouveau' : mode
  const t = TEXTES[modeActif]

  function changerMode(m) {
    setMode(m)
    setErreur(null)
    setInfo(null)
  }

  async function soumettre(e) {
    e.preventDefault()
    setErreur(null)
    setInfo(null)
    if ((modeActif === 'inscription' || modeActif === 'nouveau') && mdp.length < MIN_MDP) {
      setErreur(`Le mot de passe doit faire au moins ${MIN_MDP} caractères.`)
      return
    }
    setEnvoi(true)
    try {
      if (modeActif === 'connexion') {
        await connexion(email.trim(), mdp)
      } else if (modeActif === 'inscription') {
        const data = await inscription(email.trim(), mdp)
        if (!data.session) {
          setInfo(`Compte créé. Ouvre le lien de confirmation envoyé à ${email.trim()}, puis connecte-toi.`)
          setMode('connexion')
        }
      } else if (modeActif === 'oubli') {
        await envoyerLienReinitialisation(email.trim())
        setInfo(`Si un compte existe pour ${email.trim()}, un lien vient d'être envoyé.`)
      } else {
        await changerMotDePasse(mdp)
        finRecuperation()
      }
    } catch (err) {
      setErreur(err.message)
    } finally {
      setEnvoi(false)
    }
  }

  return (
    <div className="connexion">
      <div className="connexion-logo">
        <div style={{ fontFamily: 'Amiri, serif', fontSize: '40px', color: 'var(--gold)', lineHeight: 1 }}>مصحف</div>
        <div className="section-tag" style={{ marginTop: '8px' }}>Quran Tracker</div>
      </div>

      <form className="card" onSubmit={soumettre} noValidate>
        <h1 className="section-title">{t.titre}</h1>
        <p className="section-sub" style={{ marginBottom: '20px' }}>{t.sous}</p>

        <MessageErreur>{erreur}</MessageErreur>
        {info && <div className="message-info" role="status">{info}</div>}

        {modeActif !== 'nouveau' && (
          <label className="champ">
            <span>E-mail</span>
            <input id="email" type="email" autoComplete="email" required value={email}
              onChange={e => setEmail(e.target.value)} />
          </label>
        )}

        {modeActif !== 'oubli' && (
          <label className="champ">
            <span>Mot de passe</span>
            <input id="password" type="password" required minLength={MIN_MDP} value={mdp}
              autoComplete={modeActif === 'connexion' ? 'current-password' : 'new-password'}
              onChange={e => setMdp(e.target.value)} />
          </label>
        )}

        <button type="submit" className="bouton-principal" disabled={envoi}>
          {envoi ? 'Patiente…' : t.bouton}
        </button>

        {modeActif !== 'nouveau' && (
          <div className="connexion-liens">
            {modeActif !== 'connexion' && <button type="button" onClick={() => changerMode('connexion')}>J'ai déjà un compte</button>}
            {modeActif !== 'inscription' && <button type="button" onClick={() => changerMode('inscription')}>Créer un compte</button>}
            {modeActif !== 'oubli' && <button type="button" onClick={() => changerMode('oubli')}>Mot de passe oublié ?</button>}
          </div>
        )}
      </form>
    </div>
  )
}
