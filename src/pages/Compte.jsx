import { useEffect, useState } from 'react'
import { useAuth, deconnexion, supprimerCompte } from '../lib/auth'
import { chargerUtilisateur, toutSupprimer } from '../lib/db'
import { estNatif } from '../lib/plateforme'
import {
  lireReglageRappel, enregistrerReglageRappel, autoriserNotifications, planifierRappels
} from '../lib/rappels'
import { SectionTag, SectionTitle, SectionSub, Card, FieldLabel, MessageErreur } from '../components/ui'

const FREQUENCES = { quotidien: 'tous les jours', '2x_semaine': '2 fois par semaine', '1x_semaine': '1 fois par semaine' }

function Rappels() {
  const [reglage, setReglage] = useState(lireReglageRappel)
  const [parametres, setParametres] = useState(null)
  const [message, setMessage] = useState(null)

  useEffect(() => {
    (async () => {
      try { setParametres(await chargerUtilisateur()) } catch { /* sans paramètres : pas de rappel */ }
    })()
  }, [])

  async function appliquer(nouveau) {
    setMessage(null)
    if (nouveau.actif && !(await autoriserNotifications())) {
      setMessage('Les notifications sont bloquées. Autorise-les dans Réglages → Notifications → Quran Tracker.')
      nouveau = { ...nouveau, actif: false }
    }
    enregistrerReglageRappel(nouveau)
    setReglage(nouveau)
    await planifierRappels(parametres)
  }

  if (!estNatif) {
    return (
      <Card>
        <FieldLabel>Rappels de révision</FieldLabel>
        <p className="texte-compte">Les rappels par notification sont disponibles dans l'appli iPhone.</p>
      </Card>
    )
  }

  return (
    <Card>
      <FieldLabel>Rappels de révision</FieldLabel>
      <label className="ligne-reglage">
        <span>Me rappeler les jours de session</span>
        <input type="checkbox" className="interrupteur" checked={reglage.actif}
          onChange={e => appliquer({ ...reglage, actif: e.target.checked })} />
      </label>
      {reglage.actif && (
        <label className="ligne-reglage">
          <span>Heure du rappel</span>
          <input type="time" className="champ-heure" value={reglage.heure}
            onChange={e => e.target.value && appliquer({ ...reglage, heure: e.target.value })} />
        </label>
      )}
      <p className="texte-compte">
        {parametres?.frequence
          ? `Tes sessions : ${FREQUENCES[parametres.frequence] ?? parametres.frequence}. Les rappels suivent ce rythme sur les 30 prochains jours.`
          : 'Choisis d’abord ta fréquence de révision dans l’onglet Révisions.'}
      </p>
      <MessageErreur>{message}</MessageErreur>
    </Card>
  )
}

export default function Compte() {
  const { user } = useAuth()
  const [erreur, setErreur] = useState(null)
  const [enCours, setEnCours] = useState(false)

  async function action(fn) {
    setErreur(null)
    setEnCours(true)
    try {
      await fn()
    } catch (e) {
      setErreur(e.message)
    } finally {
      setEnCours(false)
    }
  }

  const seDeconnecter = () => action(deconnexion)

  const reinitialiser = () => action(async () => {
    const saisie = prompt('Cette action efface définitivement ton corpus, tes révisions et tes paramètres.\nTape RESET pour confirmer.')
    if (saisie?.trim().toUpperCase() !== 'RESET') return
    await toutSupprimer()
    window.location.reload()
  })

  const supprimer = () => action(async () => {
    const saisie = prompt('Ton compte et toutes tes données seront supprimés définitivement.\nTape SUPPRIMER pour confirmer.')
    if (saisie?.trim().toUpperCase() !== 'SUPPRIMER') return
    await supprimerCompte()
  })

  return (
    <div>
      <SectionTag>Compte</SectionTag>
      <SectionTitle>Ton compte</SectionTitle>
      <SectionSub>{user.email}</SectionSub>

      <MessageErreur>{erreur}</MessageErreur>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <Rappels />

        <Card>
          <FieldLabel>Session</FieldLabel>
          <button type="button" className="bouton-compte" onClick={seDeconnecter} disabled={enCours}>
            Se déconnecter
          </button>
        </Card>

        <Card>
          <FieldLabel>Zone sensible</FieldLabel>
          <p className="texte-compte">Réinitialiser efface tes données mais garde ton compte.</p>
          <button type="button" className="bouton-compte danger" onClick={reinitialiser} disabled={enCours}>
            Réinitialiser mes données
          </button>
          <p className="texte-compte" style={{ marginTop: '18px' }}>Supprimer le compte efface aussi ton adresse et ton mot de passe.</p>
          <button type="button" className="bouton-compte danger" onClick={supprimer} disabled={enCours}>
            Supprimer mon compte
          </button>
        </Card>
      </div>
    </div>
  )
}
